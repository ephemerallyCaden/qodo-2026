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

/** Links, which name no local file: kept as they are. A file URL is a local path, so it isn't one. */
const LINK = /\b(?!file:)[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>()|[\]]*/gi;
const FILE_URL = /\bfile:\/\/[^\s"'`<>()|[\]]*/gi;
/**
 * Where a path can start: not inside a word or another path, so `src/a.ts`, `and/or`, `./x`, `~/x`,
 * `<tmp>/x` or a glob's `*\/` never count. A letter after a backslash is a JSON escape's (the `n` of
 * `\n/opt/x` in a log line), so a path may start right after it.
 */
const START = String.raw`(?<![.~/<>*$})\]]|(?<!\\)[\w\\])`;
/** A path's characters: it ends at whitespace, a quote, a bracket, `|`, `,`, `;` or `:` (a PATH list is its dirs). */
const BODY = String.raw`[^\s"'\x60|()<>[\]{},;:\\]*`;
const ANY_PATH = new RegExp([
  String.raw`${START}\/(?=[\w.$~-])${BODY}`, // POSIX: /opt/x, /.ssh, /$HOME/x; not a regex literal (/^…/) or a lone /
  String.raw`(?<![\w~])~[A-Za-z0-9._-]+\/${BODY}`, // a named home: ~alice/x (~/ alone is the home placeholder)
  String.raw`(?<!(?<!\\)[A-Za-z0-9])[A-Za-z]:[\\/][^\s"'\x60|()<>[\]{},;]*`, // a drive: C:\Users\x, C:/x
  String.raw`\\\\[\w.$-]+\\[^\s"'\x60|()<>[\]{},;:]*`, // a UNC share: \\host\share
].join('|'), 'g');
/** Placeholders `redact` leaves (`<tmp>`, `<path>`): what follows one is the rest of that path, and goes too. */
const PLACEHOLDER_TAIL = new RegExp(String.raw`(<tmp>|<path>)\/${BODY}`, 'g');
/**
 * Paths that name no one and read the same on every machine (#111): devices (`/dev/null`), the app's
 * own HTTP routes (`/api/chart`), the system tool dirs the runner names (`/bin/sh`, `/usr/bin/lockf`,
 * `/opt/homebrew/bin/gh`), and the runner's machine-wide full-suite lock and self-test dirs under a
 * shared temp root (Qodo 53aa8e91).
 */
const KEEP = [
  /^\/dev\/[\w.-]+$/,
  /^\/api(?:\/[\w.-]+)*\/?(?:\?[\w.=&%-]*)?$/,
  /^\/(?:usr\/)?s?bin(?:\/[\w.+-]+)?$/,
  /^\/opt\/homebrew\/bin(?:\/[\w.+-]+)?$/,
  /^\/(?:private\/)?(?:var\/)?tmp\/(?:commet-fullsuite\.lock|factory-selftest-[A-Za-z0-9]{6}(?:\/[\w.-]+)*)$/,
];

/**
 * Every absolute path left after `redact` becomes `<path>` (#111): an agent's, Qodo's or a ticket's
 * text can quote any path (`/opt/alice/x`, `C:\Users\alice`, `~alice/x`, `file:///x`), not only this
 * machine's, and posts are public. Kept: links, `KEEP`, and `redact`'s own `.`/`~` forms; a `<tmp>` or
 * `<path>` keeps only its placeholder. Trailing sentence punctuation stays outside the path, and so
 * does a backslash escaping the next character, so a JSON log line stays valid. Idempotent.
 */
export function scrubPaths(text: string): string {
  const links: string[] = [];
  // Links are set aside under private-use markers while the paths go, then put back as they were.
  let out = text.replace(FILE_URL, '<path>').replace(LINK, (m) => `\uE000${links.push(m) - 1}\uE001`);
  out = out.replace(ANY_PATH, (tok: string) => {
    const tail = /(?:[.!?]+|(?<!\\)(?:\\\\)*\\)$/.exec(tok)?.[0] ?? '';
    const core = tok.slice(0, tok.length - tail.length);
    return core.startsWith('/') && KEEP.some((re) => re.test(core)) ? tok : `<path>${tail}`;
  });
  out = out.replace(PLACEHOLDER_TAIL, (_, ph: string) => ph);
  return out.replace(/\uE000(\d+)\uE001/g, (_, i: string) => links[Number(i)]!);
}

/**
 * Timestamped JSONL log (R9, task AC6). `file` is null for dry runs, which only print.
 * Every line goes through `redact` and `scrubPaths`, so a stray token or absolute path never lands on disk.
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
    const line = scrubPaths(redact(JSON.stringify({ ts, event: name, ...data }), this.paths));
    this.lines?.push(line);
    if (this.file) appendFileSync(this.file, line + '\n', PRIVATE_FILE);
    // Each value is redacted and scrubbed before it is cut short, so a cut never leaves half a path behind (#121, #111).
    const clean = (t: string) => scrubPaths(redact(t, this.paths));
    const detail = clean(Object.entries(data).map(([k, v]) => `${k}=${short(clean(text(v)))}`).join(' '));
    this.print(`${ts} ${name}${detail ? ' ' + detail : ''}\n`);
  }
}

const text = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v) ?? 'undefined');

const short = (s: string): string => (s.length > 300 ? s.slice(0, 300) + '…' : s);
