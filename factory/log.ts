import { appendFileSync, chmodSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export const iso = (ms: number) => new Date(ms).toISOString();

/**
 * The runner's records (ticket snapshots, comments, logs, session ids) are its user's alone, whatever
 * the umask (Qodo PR #93 6a6d5a45): dirs 0700, files 0600.
 */
export const PRIVATE_DIR = { recursive: true, mode: 0o700 } as const;
export const PRIVATE_FILE = { mode: 0o600 } as const;

/** `20261109T203000Z`: sortable and safe in a file name. */
export const stamp = (ms: number) => iso(ms).replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

// Token shapes that must never reach a log or a GitHub comment: GitHub tokens, AWS key ids,
// bearer headers and secret-looking assignments. An assignment's name ends in a secret word, with
// any prefix (`GITHUB_TOKEN`, `authToken`, `x-api-key`; Qodo PR #93 278622a8), and the word must end
// the name: `tokenizer`, `maxTokens` or `primaryKey` are no secrets. Values under 8 characters stay.
// A quote may come escaped (`\"`), as it does in a JSON-encoded log line. The value takes a backslash
// with the character after it, so `abc\def` goes whole (Qodo PR #239 8b587a36), but stops at an
// escaped quote, so the redacted line is still valid JSON.
const SECRETS: [RegExp, string][] = [
  [/\bgh[opsur]_[A-Za-z0-9]{20,}/g, 'gh*_<redacted>'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, 'github_pat_<redacted>'],
  [/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, '<aws-key-id>'],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/g, 'Bearer <redacted>'],
  [/\b([A-Za-z0-9_-]*?(?:api[_-]?key|access[_-]?key|private[_-]?key|secret[_-]?key|client[_-]?secret|token|secret|password|cookie))(\\?["']?\s*[:=]\s*\\?["']?)(?:\\[^\s"']|[^\s"'\\,}]){8,}/gi, '$1$2<redacted>'],
];

/**
 * Removes secrets and replaces machine paths, so text is safe to log or post. A path starts where no
 * word character runs into it (#121), so `/tmp` stays in `fix/tmp-cleanup`; a JSON escape's letter
 * (the `n` of `\n/Users/…` in a log line) doesn't count. One that runs on into a longer name is another
 * path that only starts the same (`/Users/meg` for HOME `/Users/me`), so that name goes whole, as
 * `<path>` (Qodo b0c66405).
 */
export function redact(text: string, paths: readonly [string, string][] = []): string {
  let out = text;
  for (const [re, sub] of SECRETS) out = out.replace(re, sub);
  // Longest path first, so the repo path wins over the HOME that contains it.
  const sorted = [...paths].filter(([p]) => p.length > 1).sort((a, b) => b[0].length - a[0].length);
  for (const [path, sub] of sorted) {
    const at = String.raw`(?<!(?<!\\)\w)` + path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + String.raw`((?:[\w-]|\.(?=[\w-]))*)`;
    // A longer name inside a shorter machine path (`~/repo2` beside the repo) is left to that path's turn.
    out = out.replace(new RegExp(at, 'g'), (m: string, longer: string) =>
      !longer ? sub : sorted.some(([p]) => p.length < path.length && m.startsWith(`${p}/`)) ? m : '<path>');
  }
  return out;
}

/**
 * Timestamped JSONL log (R9, task AC6). `file` is null for dry runs, which only print.
 * Every line goes through `redact`, so a stray token or absolute path never lands on disk.
 */
export class RunLog {
  /** This tick's lines so far, for `to`; a run log doesn't keep them. */
  private lines: string[] | null = [];

  constructor(
    private file: string | null,
    private clock: Clock,
    private print: (line: string) => void,
    private paths: readonly [string, string][] = [],
  ) {
    if (file) {
      mkdirSync(dirname(file), PRIVATE_DIR);
      // A log made before records were private (ticks.jsonl lives across ticks) is made so now.
      if (existsSync(file)) chmodSync(file, PRIVATE_FILE.mode);
    }
  }

  /** Continues in a new file that starts with every line logged so far (a run's own log). */
  to(file: string): RunLog {
    const next = new RunLog(file, this.clock, this.print, this.paths);
    next.lines = null;
    appendFileSync(file, (this.lines ?? []).map((l) => l + '\n').join(''), PRIVATE_FILE);
    return next;
  }

  event(name: string, data: Record<string, unknown> = {}): void {
    const ts = iso(this.clock.now());
    const line = redact(JSON.stringify({ ts, event: name, ...data }), this.paths);
    this.lines?.push(line);
    if (this.file) appendFileSync(this.file, line + '\n', PRIVATE_FILE);
    // Each value is redacted before it is cut short, so a cut never leaves half a machine path behind (#121).
    const detail = redact(Object.entries(data).map(([k, v]) => `${k}=${short(redact(text(v), this.paths))}`).join(' '), this.paths);
    this.print(`${ts} ${name}${detail ? ' ' + detail : ''}\n`);
  }
}

const text = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v) ?? 'undefined');

const short = (s: string): string => (s.length > 300 ? s.slice(0, 300) + '…' : s);
