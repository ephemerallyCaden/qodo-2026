// Claude Code transcript reader (format probed on v2.1.31x; no tool documents its log format).
// Privacy (design §6): explicit field allowlist, denylisted records dropped before JSON.parse,
// edit lines hashed immediately. No absolute path, cwd, prompt or code leaves this module.
import { createReadStream, existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { open, readFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, posix, win32 } from 'node:path';
import { createInterface } from 'node:readline';
import { byCodepoint } from '../../core/canonical-json.js';
import { sessionKey, sha256Hex } from '../../core/hash.js';
import { hashLines } from '../../core/lines.js';
import type { Session, SessionKey } from '../../core/snapshot/types.js';
import { gitRunner, tryGit } from '../../scan/git.js';

const TOOL = 'claude-code';
const MAX_LINE = 4 << 20;
const MAX_FILE = 200 << 20;
/** First-pass head and tail read budget. A head with no cwd in it is re-read up to the file cap. */
const HEAD_CAP = 4 << 20;
const TAIL_CHUNK = 64 << 10;
/** A transcript covers [first record, last record], widened by this much on each side. */
export const COVERAGE_SLACK_MS = 5 * 60_000;
const READ_CONCURRENCY = 32;
/** Files Commet must never open (history.jsonl, file-history/, api-request*). */
export const DENIED_PATH = /(^|[\\/])(history\.jsonl$|file-history([\\/]|$)|api-request)/;
/** Records dropped by a raw scan before JSON.parse; deliberately over-broad. */
const DENIED_TYPE = /"type"\s*:\s*"(last-prompt|attachment|api-request[^"]*|file-history[^"]*)"/;
/** Cheap pre-parse filters (over-broad is safe): results holding fields we read, and edit-capable calls. */
const RESULT_KEYS = /"(structuredPatch|bashEditDiff|gitOperation|stdout)"/;
const EDIT_CALL = /"name"\s*:\s*"(Edit|Write|MultiEdit|NotebookEdit|Bash)"/;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'Bash']);
/** The tools whose every successful result edits a file (Bash only sometimes does). */
const FILE_EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
/** Global git options that take their value as the next word (`-C <dir>`, `--git-dir <path>`). */
const GIT_VALUE_OPT = '(?:C|c|-git-dir|-work-tree|-namespace|-config-env|-super-prefix)';
/** One character of a shell word, or a whole quoted run: each input has exactly one parse. */
const WORD_UNIT = `(?:[^\\s"']|"[^"]*"|'[^']*')`;
/**
 * A shell command that can create commits: `git commit`, `merge`, `cherry-pick`, `revert`, `am`,
 * `pull` or `rebase`, after any global options, anywhere in a `&&`/`;`/pipe chain or a `bash -c`
 * string. Options take their value as the next word (`-C <dir>`, `--git-dir <path>`), attached
 * (`-C/path`, `-ckey=val`) or after `=` (`--git-dir=…`). The value-taking and plain alternatives
 * exclude each other, so every token has one parse and matching stays linear (Qodo PR6 #6).
 * Over-broad is safe: it only rules out human. The command text is tested against this and
 * never stored, hashed or logged (design §6).
 */
const GIT_COMMIT_CMD = new RegExp(`(?:^|[\\s;&|()"'\`/])git(?:\\s+-(?:${GIT_VALUE_OPT}\\s+${WORD_UNIT}+|(?!${GIT_VALUE_OPT}\\s)${WORD_UNIT}*))*`
  + '\\s+(?:commit|merge|cherry-pick|revert|am|pull|rebase)(?![\\w-])');
/** True when `command` may create a commit (see GIT_COMMIT_CMD). Exported for tests. */
export const runsGitCommit = (command: string): boolean => GIT_COMMIT_CMD.test(command);
/** A git command's window is widened by this on each side: commit dates have 1 s resolution. */
const COMMAND_SLACK_MS = 1000;
const SAFE_TOKEN = /^[\w.:@+/-]{1,128}$/;
const VERSION_TOKEN = /^[\w.+-]{1,32}$/;
/**
 * Home and temp dirs as path segments, split on `/` and `\\`. A Windows-shaped dir drops its drive
 * and compares case-insensitively (Qodo PR10 #2). `/tmp` is always listed, so `tmp/…` is refused
 * on every platform.
 */
const PRIVATE_DIRS = [...new Set([homedir(), tmpdir(), realpathSync(tmpdir()), '/tmp'])].map((d) => {
  const win = /^([A-Za-z]:[\\/]|[\\/]{2})/.test(d);
  const segs = d.split(/[\\/]/).filter(Boolean);
  const bare = win && /^[A-Za-z]:$/.test(segs[0] ?? '') ? segs.slice(1) : segs;
  return { segs: win ? bare.map((x) => x.toLowerCase()) : bare, fold: win };
}).filter((d) => d.segs.length > 0);
// Not isSha (#270): a commit's id in a tool result may be abbreviated (`git commit` prints `[main 1a2b3c4]`).
const HEX = /^[0-9a-f]{7,64}$/;

export interface EditEvent {
  eventId: string;
  sessionKey: SessionKey;
  ts: number;
  path: string;
  hashes: string[];
  /** Lines this edit added and removed, as counted into its session's linesAdded/linesRemoved (#148: a re-read edit counts once). */
  added: number;
  removed: number;
}

export type SessionMeta = Pick<Session, 'key' | 'kind' | 'parentKey' | 'agentType' | 'branch' | 'model'
  | 'toolVersion' | 'linesAdded' | 'linesRemoved'> & { firstTs: number; lastTs: number; files: Set<string> };

export interface ClaudeIngest {
  events: EditEvent[];
  sessions: Map<SessionKey, SessionMeta>;
  /** Commit SHAs (possibly abbreviated) seen in a session's `git commit` results. */
  ranCommits: { sessionKey: SessionKey; sha: string }[];
  /** [call − 1 s, result + 1 s] of each commit-creating git command a session ran (Qodo PR6 #2). */
  ranWindows: { sessionKey: SessionKey; from: number; to: number }[];
  /** Spans of transcripts that vanished or became unreadable after discovery. */
  unreadable: Interval[];
  /** Spans of transcripts that dropped a record which could have held an edit: never human. */
  partial: Interval[];
  /** How many such records were dropped (over the line cap, malformed, missing ids, unplaceable path). */
  dropped: number;
}

export interface Interval { from: number; to: number }

export interface Discovery {
  /**
   * This repo's transcripts; `cwd` stays in memory and is never output. `foreign`: started
   * outside the repo but edits it by absolute path, so only the repo roots place its edits.
   */
  transcripts: { file: string; subagent: boolean; cwd: string; span: Interval; foreign?: boolean }[];
  liveRoots: string[];
  /** Merged spans of the transcripts that were read: when edits would have been logged. */
  coverage: Interval[];
  /**
   * Spans no commit in may be human: this repo's transcripts that couldn't be read, and
   * transcripts with no usable cwd, which could belong to any repo (unattributed).
   */
  blind: Interval[];
  /** Transcripts started outside the repo and not yet searched for edits to it (searchOutside). */
  outside: { t: { file: string; subagent: boolean }; head: { cwd: string | null; ts: number }; start: number; end: number }[];
  stats: { tooLarge: number; unavailable: number; unattributed: number };
}

/** Sorted union of intervals. */
export function mergeIntervals(spans: Interval[]): Interval[] {
  const out: Interval[] = [];
  for (const s of [...spans].sort((a, b) => a.from - b.from || a.to - b.to)) {
    const last = out[out.length - 1];
    if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
    else out.push({ ...s });
  }
  return out;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const token = (v: unknown): string | undefined => (typeof v === 'string' && SAFE_TOKEN.test(v) ? v : undefined);

/**
 * Whether path segments name a private dir: a multi-segment dir as a contiguous run anywhere, a
 * single-segment one (`/tmp`, `/root`) only as the first of several.
 */
function namesPrivateDir(parts: string[]): boolean {
  return PRIVATE_DIRS.some(({ segs, fold }) => {
    const p = fold ? parts.map((x) => x.toLowerCase()) : parts;
    return segs.length > 1 ? hasRun(p, segs) : p.length > 1 && p[0] === segs[0];
  });
}

/** True when `dir`'s segments appear in `parts` as a contiguous run of whole segments. */
function hasRun(parts: string[], dir: string[]): boolean {
  for (let i = 0; i + dir.length <= parts.length; i++) if (dir.every((s, j) => parts[i + j] === s)) return true;
  return false;
}

/**
 * Output metadata (model, branch, agentType): a short token that cannot carry a path. Rejects
 * absolute, home and drive-letter forms, `..` segments, and anything naming the home or temp dir.
 * Dirs match by whole segments only, so `fix/tmp-cleanup` passes on every platform (Issue #5
 * case 6). A multi-segment dir (`/Users/dev`, `/var/folders/…/T`) is refused anywhere in the
 * value; a single-segment one (`/tmp`, `/root`) only as the first segment of a de-rooted path
 * (`tmp/x/y`), since on its own it names nothing private. Branch names such as `feature/x` pass.
 */
export function metaToken(v: unknown): string | undefined {
  if (typeof v !== 'string' || !SAFE_TOKEN.test(v)) return undefined;
  const parts = v.split('/');
  if (/^(\/|~|[A-Za-z]:)/.test(v) || parts.includes('..')) return undefined;
  return namesPrivateDir(parts) ? undefined : v;
}
/** A home path: `~`, `~/…`, or a named user's `~alice`, `~alice/…` (Qodo local r2 #2). */
const HOME_AT = /~[A-Za-z0-9._-]*(?:\/|$)/y;

/** Whether an absolute, home (`~`), drive-letter or UNC path starts at `word[i]`. */
function pathAt(word: string, i: number): boolean {
  const c = word[i];
  if (c === '/') return i + 1 < word.length;
  if (c === '~') {
    HOME_AT.lastIndex = i;
    return HOME_AT.test(word);
  }
  if (c === '\\') return word[i + 1] === '\\';
  return /^[A-Za-z]:[\\/]/.test(word.slice(i, i + 3));
}

/**
 * Where a path to redact starts in a word: at its start, or right after a non-alphanumeric
 * character (`fix-/Users/x`, `--prefix=/home/x`), but not after the dots of a relative `./`,
 * `../` or `a/../` prefix. −1 when there is none (`src/x.ts`, `and/or`, `a/b` stay).
 */
function pathStart(word: string): number {
  for (let i = 0; i < word.length; i++) {
    if (!pathAt(word, i)) continue;
    if (i === 0) return 0;
    if (/[A-Za-z0-9]/.test(word[i - 1]!)) continue;
    if (word[i - 1] === '.') {
      let j = i - 1;
      while (j >= 0 && word[j] === '.') j--;
      if (j < 0 || word[j] === '/') continue;
    }
    return i;
  }
  return -1;
}

/**
 * Free text for output (commit subjects, author names): private paths in each whitespace-separated
 * word become `<path>`. An absolute, `~`, drive-letter or UNC path is redacted wherever it starts
 * in a word, whoever's it is, from its start to the word's end, keeping trailing punctuation
 * (Qodo PR10 #7, local #2). A de-rooted home or temp dir is matched by whole segments as in
 * metaToken. Plain relative paths (`src/x.ts`, `../lib`) are kept (Qodo PR8 #4).
 */
export function redactPaths(text: string): string {
  return text.replace(/\S+/g, (word) => {
    const i = pathStart(word);
    if (i >= 0) return `${word.slice(0, i)}<path>${/[)"'`\]>},.;:!?]*$/.exec(word.slice(i))![0]}`;
    const [, pre, core, post] = /^([("'`[<{]*)(.*?)([)"'`\]>},.;:!?]*)$/.exec(word)!;
    if (!core) return word;
    return namesPrivateDir(core.split(/[\\/]/)) ? `${pre}<path>${post}` : word;
  });
}
const version = (v: unknown): string | undefined => (typeof v === 'string' && VERSION_TOKEN.test(v) ? v : undefined);
/** Windows-shaped: a drive-letter (`C:\\`, `C:/`) or UNC (`\\\\host\\share`) path. */
const WIN_PATH = /^([A-Za-z]:[\\/]|[\\/]{2}[^\\/])/;
/**
 * Transcript and git paths are judged by their own shape, not the host OS, so Windows logs read
 * the same on any platform (Qodo PR8 #3): a Windows-shaped path gets forward slashes, is absolute
 * by win32 rules, and compares case-insensitively.
 */
const slash = (p: string) => (WIN_PATH.test(p) ? p.replace(/\\/g, '/') : p);
const isAbs = (p: string) => (WIN_PATH.test(p) ? win32.isAbsolute(p) : posix.isAbsolute(p));
const under = (p: string, root: string) => {
  const [a, b] = WIN_PATH.test(root) ? [p.toLowerCase(), root.toLowerCase()] : [p, root];
  return a === b || a.startsWith(b + '/');
};

function sortedDir(dir: string): string[] {
  try {
    return readdirSync(dir).sort(byCodepoint);
  } catch {
    return [];
  }
}

/**
 * Re-checked right before every read: no symlinked file, and the real path (which resolves any
 * symlinked directory) must still pass the deny policy.
 */
function readable(file: string): boolean {
  try {
    return !lstatSync(file).isSymbolicLink() && !DENIED_PATH.test(realpathSync(file));
  } catch {
    return false;
  }
}

/** Runs `fn` over `items` with at most READ_CONCURRENCY in flight, keeping results in order. */
async function pool<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: READ_CONCURRENCY }, async () => {
    for (let i = next++; i < items.length; i = next++) out[i] = await fn(items[i]!);
  }));
  return out;
}

function fileSize(file: string): number | null {
  try {
    return statSync(file).size;
  } catch {
    return null;
  }
}

/**
 * Logical → real path pairs for a session cwd, most specific first: the cwd onto
 * `realpath.native(cwd)`, and the repo root it implies onto the real root. The root alias is the
 * logical cwd minus the cwd's real repo-relative subpath, when the cwd ends in that subpath
 * (compared case-insensitively, for case-variant paths).
 */
function aliasesOf(cwd: string, roots: string[]): [string, string][] {
  const real = existsSync(cwd) ? realNative(cwd) : null;
  if (real === null) return [];
  const out: [string, string][] = [[cwd, real]];
  const root = roots.find((r) => under(real, r)); // roots are sorted longest first
  if (root === undefined) return out;
  const sub = real.slice(root.length);
  const tail = cwd.slice(cwd.length - sub.length);
  if (sub !== '' && cwd.length > sub.length && tail.toLowerCase() === sub.toLowerCase()) out.push([cwd.slice(0, cwd.length - sub.length), root]);
  return out;
}

/** An assistant record's `tool_use` blocks (`message.content[]`). Callers read `name` and, for Bash, test `input.command`. */
function toolUses(r: Obj): Obj[] {
  const content = isObj(r['message']) ? r['message']['content'] : undefined;
  return Array.isArray(content) ? content.filter((c): c is Obj => isObj(c) && c['type'] === 'tool_use') : [];
}

/** Shell words that can move git: a quoted string holding a separator and one of these can't be split safely. */
const MOVES_GIT = /\b(?:cd|pushd|git)\b|-C|--(?:git-dir|work-tree)|GIT_(?:DIR|WORK_TREE)=/;

/**
 * Splits a command into segments at newlines, `;`, `&&`, `||` and `|` outside quotes and
 * backslash escapes (Qodo local r2 #1). `opaque` when that can't be trusted: an unterminated
 * quote, or a quoted string (`bash -c '…'`) that itself holds a separator and a cd or git.
 */
function segmentsOf(command: string): { segs: string[]; opaque: boolean } {
  const segs: string[] = [];
  let cur = '';
  let quote: string | null = null;
  let quoted = '';
  let opaque = false;
  for (let i = 0; i < command.length; i++) {
    const c = command[i]!;
    if (c === '\\' && quote !== "'" && i + 1 < command.length) {
      cur += c + command[++i];
      if (quote) quoted += c + command[i];
      continue;
    }
    if (quote) {
      cur += c;
      if (c !== quote) quoted += c;
      else {
        quote = null;
        if (/[\n;|]|&&/.test(quoted) && MOVES_GIT.test(quoted)) opaque = true;
      }
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      quoted = '';
      cur += c;
      continue;
    }
    const two = command.slice(i, i + 2);
    if (two === '&&' || two === '||' || c === ';' || c === '|' || c === '\n') {
      segs.push(cur);
      cur = '';
      if (two === '&&' || two === '||') i++;
      continue;
    }
    cur += c;
  }
  segs.push(cur);
  return { segs, opaque: opaque || quote !== null };
}
/** One shell word: a quoted run or bare characters. */
const DIR_ARG = `("[^"]*"|'[^']*'|[^\\s;&|(){}'"]+)`;
/**
 * A `cd`/`pushd` starting a segment, after any `(`, `{` or whitespace, and inside a quoted
 * `bash -c '…'` / `sh -c "…"` string. The directory is optional (`cd` alone goes home).
 */
const CD_AT_START = new RegExp(`^[\\s({]*(?:(?:bash|sh|zsh)\\s+(?:-\\w+\\s+)*)?["']?\\s*(?:cd|pushd)(?:\\s+${DIR_ARG})?\\s*(?:$|[)}"'&\\s])`);
/** Where one git invocation points: `-C` (attached or not), `--git-dir`/`--work-tree`, `GIT_DIR=`/`GIT_WORK_TREE=`. */
const GIT_TARGET = new RegExp(`(?:\\s-C\\s*|\\s--(?:git-dir|work-tree)(?:=|\\s+)|(?:^|\\s)GIT_(?:DIR|WORK_TREE)=)${DIR_ARG}`, 'g');

/** GIT_DIR/GIT_WORK_TREE assignments, bare or after `export`/`declare`, in any segment. */
const GIT_ENV = new RegExp(`(?:^|\\s)GIT_(?:DIR|WORK_TREE)=${DIR_ARG}`, 'g');

/** A directory word resolved against the current directories; null when it can't be resolved. */
function resolveDir(arg: string | undefined, bases: string[]): string[] | null {
  const dir = arg?.replace(/^(["'])(.*)\1$/, '$2');
  // A backslash outside a Windows path is a shell escape we don't undo: unresolvable.
  if (!dir || dir === '-' || /[$`*?~]/.test(dir) || (dir.includes('\\') && !WIN_PATH.test(dir))) return null;
  if (isAbs(dir)) return [slash(dir)];
  return bases.map((b) => slash((WIN_PATH.test(b) ? win32 : posix).join(b, dir)));
}

/**
 * Whether a foreign session's commit command could act on this repo (Qodo PR10 #5, local #1).
 * The command is split into segments at newlines, `;`, `&&`, `||` and `|` outside quotes and
 * escapes (segmentsOf); an opaque split counts as can't-determine. A `cd`/`pushd` at a segment's
 * start moves later segments. A segment that runs a commit-creating git command
 * targets its own `-C`/`--git-dir`/`--work-tree`/`GIT_DIR` values, else the current directory;
 * those values never carry to other segments (issue #11). True when such a target lies under a
 * root, also through its realpath. Also true, conservatively, when a directory can't be resolved
 * (`$VAR`, `~`, globs, bare `cd`), or when no single segment runs the commit (quoting split it).
 * The command is only inspected here, never kept (design §6).
 */
function gitTargetsRepo(command: string, cwd: string, roots: string[]): boolean {
  const inRepo = (ps: string[]) => ps.some((p) => {
    const real = existsSync(p) ? realNative(p) : null;
    return [p, real].some((x) => x !== null && roots.some((r) => under(x, r)));
  });
  // A command substitution runs its own commands, which this walk doesn't follow (Qodo local r3 #3).
  if (/\$\(|`/.test(command)) return true;
  const { segs, opaque } = segmentsOf(command);
  if (opaque) return true;
  let dirs: string[] | null = [cwd];
  // GIT_DIR/GIT_WORK_TREE set (or exported) in an earlier segment still point later git
  // commands; null once one can't be resolved (Qodo local r3 #2).
  let env: string[] | null = [];
  let placed = false;
  for (const seg of segs) {
    const cd = CD_AT_START.exec(seg);
    if (cd) dirs = dirs && resolveDir(cd[1], dirs);
    if (!runsGitCommit(seg)) {
      for (const m of seg.matchAll(GIT_ENV)) {
        const next: string[] | null = dirs && env ? resolveDir(m[1], dirs) : null;
        env = next && env ? [...env, ...next] : null;
      }
      continue;
    }
    placed = true;
    if (dirs === null || env === null || inRepo(env)) return true;
    // Each target resolves against the segment's directory and, for `-C a -C b`, the earlier
    // targets too; any one inside the repo counts (Qodo local r3 #1).
    let bases = dirs;
    let pointed = false;
    for (const m of seg.matchAll(GIT_TARGET)) {
      const next = resolveDir(m[1], bases);
      if (next === null || inRepo(next)) return true;
      bases = [...bases, ...next];
      pointed = true;
    }
    if (!pointed && inRepo(dirs)) return true;
  }
  return !placed;
}

/** `tool_result.tool_use_id`s of a user record (`message.content[]`): which tool uses it answers. */
function toolResultIds(r: Obj): string[] {
  const content = isObj(r['message']) ? r['message']['content'] : undefined;
  if (!Array.isArray(content)) return [];
  return content.flatMap((c) => (isObj(c) && c['type'] === 'tool_result' && typeof c['tool_use_id'] === 'string' ? [c['tool_use_id']] : []));
}

/**
 * A user record's tool_results, each with the use it answers and whether it says that call failed
 * (`is_error`, read as a boolean and never kept: a failed edit changed nothing).
 */
function toolResults(r: Obj): { id: string | undefined; failed: boolean }[] {
  const content = isObj(r['message']) ? r['message']['content'] : undefined;
  if (!Array.isArray(content)) return [];
  return content.flatMap((c) => (isObj(c) && c['type'] === 'tool_result'
    ? [{ id: typeof c['tool_use_id'] === 'string' ? c['tool_use_id'] : undefined, failed: c['is_error'] === true }] : []));
}

/** An edit call's target as its input names it (`file_path`, or a notebook's `notebook_path`): tested, never kept. */
function editTarget(use: Obj): string | undefined {
  const input = use['input'];
  if (!isObj(input)) return undefined;
  const raw = str(input['file_path']) ?? str(input['notebook_path']);
  return raw === undefined ? undefined : slash(raw);
}

/** A Bash call whose command may create a commit. `input.command` is only tested, never kept (design §6). */
function isGitCommitCall(use: Obj): boolean {
  const input = use['input'];
  return use['name'] === 'Bash' && isObj(input) && typeof input['command'] === 'string' && runsGitCommit(input['command']);
}

/** Timestamp of the nearest allowlisted record before (`step` −1) or after (+1) line `i`. */
function stampNear(lines: string[], i: number, step: 1 | -1): number | null {
  for (let j = i + step; j >= 0 && j < lines.length; j += step) {
    const l = lines[j]!;
    if (l.length > MAX_LINE || !l.includes('"timestamp"') || DENIED_TYPE.test(l)) continue;
    const ts = Date.parse(str(parseLine(l)?.['timestamp']) ?? '');
    if (!Number.isNaN(ts)) return ts;
  }
  return null;
}

/**
 * Earliest time a record before a transcript's first datable one (`firstTs`) could have: the
 * file's birth time when the platform records one no later than that, else the epoch.
 */
function edgeFrom(file: string, firstTs: number): number {
  try {
    const birth = statSync(file).birthtimeMs;
    return birth > 0 && birth <= firstTs ? birth : 0;
  } catch {
    return 0;
  }
}

/**
 * When an unreadable transcript's records could be dated: from its birth time (the epoch when
 * missing or later than its mtime) to its mtime. A symlink isn't followed even for stat, and the
 * file behind it can keep growing, so its span is all time (Qodo PR10 #6). When lstat fails too,
 * all time.
 */
function statSpan(file: string): Interval {
  try {
    const st = lstatSync(file);
    if (st.isSymbolicLink()) return { from: 0, to: Number.MAX_SAFE_INTEGER };
    const birth = st.birthtimeMs > 0 && st.birthtimeMs <= st.mtimeMs ? st.birthtimeMs : 0;
    return { from: Math.max(0, birth - COVERAGE_SLACK_MS), to: st.mtimeMs + COVERAGE_SLACK_MS };
  } catch {
    return { from: 0, to: Number.MAX_SAFE_INTEGER };
  }
}

/** Latest time a record after a transcript's last datable one could have: its modification time. */
function edgeTo(file: string): number {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}

function realNative(p: string): string | null {
  try {
    return slash(realpathSync.native(p));
  } catch {
    return null;
  }
}

function parseLine(line: string): Obj | null {
  try {
    const v: unknown = JSON.parse(line);
    return isObj(v) ? v : null;
  } catch {
    return null;
  }
}

/** `<projects>/<slug>/<session>.jsonl` and `<projects>/<slug>/<session>/subagents/agent-<id>.jsonl`. */
export function listTranscripts(projectsDir: string): { file: string; subagent: boolean }[] {
  const out: { file: string; subagent: boolean }[] = [];
  const agents = (dir: string) => {
    for (const s of sortedDir(dir)) if (/^agent-[\w-]+\.jsonl$/.test(s)) out.push({ file: join(dir, s), subagent: true });
  };
  for (const slug of sortedDir(projectsDir)) {
    const dir = join(projectsDir, slug);
    for (const name of sortedDir(dir)) {
      if (name.endsWith('.jsonl')) {
        out.push({ file: join(dir, name), subagent: false });
        continue;
      }
      const sub = join(dir, name, 'subagents');
      agents(sub);
      // Workflow subagents (probed): <session>/subagents/workflows/<wf>/agent-<id>.jsonl.
      for (const wf of sortedDir(join(sub, 'workflows'))) agents(join(sub, 'workflows', wf));
    }
  }
  return out.filter((t) => !DENIED_PATH.test(t.file));
}

interface Head { cwd: string | null; ts: number }
/** A transcript refused by `readable()` (a symlink, a denied real path) or failing to read. */
const UNREADABLE = 'unreadable' as const;

/**
 * The first allowlisted record's timestamp and the first timestamped `cwd`, reading at most
 * `maxBytes`. `cwd` is null when no record has one; null when no record is datable at all.
 */
async function readHead(file: string, maxBytes: number): Promise<Head | null | typeof UNREADABLE> {
  if (!readable(file)) return UNREADABLE;
  const input = createReadStream(file, { end: maxBytes - 1, highWaterMark: 16 << 10 });
  let first: number | null = null;
  try {
    for await (const line of createInterface({ input, crlfDelay: Infinity })) {
      if (line.length > MAX_LINE || DENIED_TYPE.test(line)) continue;
      if (!line.includes('"cwd"') && (first !== null || !line.includes('"timestamp"'))) continue;
      const r = parseLine(line);
      const ts = Date.parse(str(r?.['timestamp']) ?? '');
      if (Number.isNaN(ts)) continue;
      first ??= ts;
      const cwd = str(r?.['cwd']);
      if (cwd) return { cwd: slash(cwd), ts: first };
    }
    return first === null ? null : { cwd: null, ts: first };
  } finally {
    input.destroy();
  }
}

/** Timestamp of the last allowlisted record, reading backwards in bounded chunks. */
async function readLastTs(file: string, size: number): Promise<number | null> {
  if (!readable(file)) return null;
  const fh = await open(file, 'r');
  try {
    for (let n = Math.min(size, TAIL_CHUNK); ; n = Math.min(size, n * 4)) {
      const buf = Buffer.alloc(n);
      await fh.read(buf, 0, n, size - n);
      const lines = buf.toString('utf8').split('\n');
      if (n < size) lines.shift(); // may be a partial line
      for (const line of lines.reverse()) {
        if (!line.includes('"timestamp"') || DENIED_TYPE.test(line)) continue;
        const ts = Date.parse(str(parseLine(line)?.['timestamp']) ?? '');
        if (!Number.isNaN(ts)) return ts;
      }
      if (n >= size || n >= HEAD_CAP) return null;
    }
  } finally {
    await fh.close();
  }
}

/** How an outside session's editsRepo() verdict places it. */
const OUTSIDE_AS = { yes: 'foreign', no: 'other', undecided: 'unplaced' } as const;

/** Root paths as they appear inside JSON strings, minus any that another root already contains. */
/**
 * The roots as transcripts write them: POSIX roots as exact bytes; Windows roots, whose case NTFS
 * ignores (as `under` does), lowercased, to find in lowercased text (#28). `longest` is the most bytes
 * one can take in a transcript.
 */
interface Needles { exact: Buffer[]; folded: string[]; longest: number }

function rootNeedles(roots: string[]): Needles {
  const kept: string[] = [];
  for (const r of [...new Set(roots)].sort((a, b) => a.length - b.length)) if (!kept.some((k) => under(r, k))) kept.push(r);
  const n: Needles = { exact: [], folded: [], longest: 0 };
  for (const r of kept) {
    // A Windows root appears in transcripts with escaped backslashes.
    const forms = [r, ...(WIN_PATH.test(r) ? [r.replace(/\//g, '\\')] : [])].map((f) => JSON.stringify(f).slice(1, -1));
    for (const f of forms) {
      n.longest = Math.max(n.longest, Buffer.byteLength(f));
      if (WIN_PATH.test(r)) n.folded.push(f.toLowerCase());
      else n.exact.push(Buffer.from(f));
    }
  }
  return n;
}

/** Whether `text` (a line or a decoded chunk) holds a needle, a Windows root in any case. */
function holds(text: string, n: Needles, exact: string[]): boolean {
  if (exact.some((e) => text.includes(e))) return true;
  if (n.folded.length === 0) return false;
  const low = text.toLowerCase();
  return n.folded.some((f) => low.includes(f));
}

/** Whether the first `maxBytes` of `file` contain any needle; read in chunks with an overlap. */
async function mentions(file: string, needles: Needles, maxBytes: number): Promise<boolean> {
  if (needles.longest === 0) return false;
  const overlap = needles.longest - 1;
  const buf = Buffer.alloc((1 << 20) + overlap);
  const fh = await open(file, 'r');
  try {
    let carry = 0;
    for (let pos = 0; pos < maxBytes;) {
      const { bytesRead } = await fh.read(buf, carry, Math.min(1 << 20, maxBytes - pos), pos);
      if (bytesRead === 0) return false;
      const view = buf.subarray(0, carry + bytesRead);
      // A needle's bytes are whole characters, so one inside the view decodes intact whatever its edges cut.
      if (needles.exact.some((n) => view.includes(n)) || (needles.folded.length > 0 && holds(view.toString('utf8'), needles, []))) return true;
      pos += bytesRead;
      carry = Math.min(overlap, view.length);
      view.copy(buf, 0, view.length - carry);
    }
    return false;
  } finally {
    await fh.close();
  }
}

/**
 * Does a transcript whose cwd is outside the repo edit it? A cheap byte search for the roots
 * first; then 'yes' when an allowlisted edit path lies under a root, 'undecided' when a result
 * naming a root can't be parsed, else 'no'.
 */
async function editsRepo(file: string, roots: string[], needles: Needles, maxBytes: number): Promise<'yes' | 'no' | 'undecided'> {
  // Refused now (it passed when its head was read): its uncertainty must not read as 'no' (Qodo PR10 #4).
  if (!readable(file)) return 'undecided';
  // Only the first `maxBytes` are read: past them, finding nothing proves nothing (Qodo PR10 #1).
  const truncated = (fileSize(file) ?? Number.MAX_SAFE_INTEGER) > maxBytes;
  if (!(await mentions(file, needles, maxBytes))) return truncated ? 'undecided' : 'no';
  const texts = needles.exact.map((n) => n.toString());
  let undecided = truncated;
  const input = createReadStream(file, { end: maxBytes - 1, highWaterMark: 64 << 10 });
  try {
    for await (const line of createInterface({ input, crlfDelay: Infinity })) {
      if (!line.includes('"toolUseResult"') || DENIED_TYPE.test(line) || !holds(line, needles, texts)) continue;
      const r = line.length > MAX_LINE ? null : parseLine(line);
      if (!r) {
        undecided = true;
        continue;
      }
      const res = r['toolUseResult'];
      if (isObj(res) && editsOf(res).some((e) => roots.some((root) => under(e.filePath, root) && !inGitDir(e.filePath, root)))) return 'yes';
    }
  } finally {
    input.destroy();
  }
  return undecided ? 'undecided' : 'no';
}

/** Git's own discovery rule: a directory belongs to the nearest ancestor holding `.git`. */
function nearestCheckout(dir: string): string | null {
  for (let d = dir; ; d = dirname(d)) {
    if (existsSync(join(d, '.git'))) return d;
    if (dirname(d) === d) return null;
  }
}

/** Inside a checkout's own `.git` dir: never part of a commit, so dropping it loses nothing. */
const inGitDir = (abs: string, root: string) => under(abs, `${root}/.git`);

/**
 * Repo-relative POSIX path, preferring the root under which the path is known to git. Null when it can't be
 * placed: inside a checkout's `.git`, with a `..` segment, or unknown under every root while some root's
 * leading folders of it are gone and the rest is a known path, as in a worktree removed since (#110): its
 * key could never match the commit that landed the file. An unknown path with no known rest stays its key.
 */
function relativise(abs: string, roots: string[], known: Set<string>, exists: (p: string) => boolean): string | null {
  let fallback: string | null = null;
  let lost = false;
  for (const root of roots) {
    if (abs.length === root.length || !under(abs, root)) continue;
    const rel = abs.slice(root.length + 1);
    if (inGitDir(abs, root) || rel.split('/').includes('..')) return null;
    if (known.has(rel)) return rel;
    lost ||= removedCheckout(root, rel, known, exists);
    fallback ??= rel;
  }
  return lost ? null : fallback;
}

/** `rel` under `root` has leading folders that no longer exist and a known path after them (#110). */
function removedCheckout(root: string, rel: string, known: Set<string>, exists: (p: string) => boolean): boolean {
  const segs = rel.split('/');
  for (let i = 1; i < segs.length; i++) {
    if (known.has(segs.slice(i).join('/')) && !exists(`${root}/${segs.slice(0, i).join('/')}`)) return true;
  }
  return false;
}

/**
 * The root a cwd that no longer exists implies (#110): its shallowest missing folder below the live root it
 * lies under, the removed checkout's own folder (the session may have worked in a subfolder of it). None when
 * that folder's path has an empty, `.` or `..` segment, when its path in any live root begins a known path (a
 * tracked folder deleted or renamed, not a checkout: its files keep their repo paths, so no live root can give
 * a known path under a root this returns), or when its parent's realpath isn't under a live root (a symlink out).
 */
function impliedRoot(cwd: string, live: string[], exists: (p: string) => boolean, knownDirs: () => Set<string>): string | undefined {
  const base = live.filter((r) => cwd !== r && under(cwd, r)).sort((a, b) => b.length - a.length)[0];
  if (base === undefined) return undefined;
  const segs = cwd.slice(base.length + 1).split('/');
  const i = segs.findIndex((_, j) => !exists(`${base}/${segs.slice(0, j + 1).join('/')}`));
  if (i < 0 || segs.slice(0, i + 1).some((s) => s === '' || s === '.' || s === '..')) return undefined;
  const root = `${base}/${segs.slice(0, i + 1).join('/')}`;
  if (live.some((r) => under(root, r) && knownDirs().has(root.slice(r.length + 1)))) return undefined;
  const parent = realNative(i === 0 ? base : `${base}/${segs.slice(0, i).join('/')}`);
  return parent !== null && live.some((r) => under(parent, r)) ? root : undefined;
}

/** Added lines and removed count from structuredPatch-shaped hunks. Strings are not retained. */
function hunkLines(hunks: unknown[]): { added: string[]; removed: number } {
  const added: string[] = [];
  let removed = 0;
  for (const h of hunks) {
    if (!isObj(h) || !Array.isArray(h['lines'])) continue;
    for (const l of h['lines']) {
      if (typeof l !== 'string') continue;
      if (l.startsWith('+')) added.push(l.slice(1));
      else if (l.startsWith('-')) removed++;
    }
  }
  return { added, removed };
}

/** Allowlisted edit paths only: Edit/Write structuredPatch, Write-create content, bashEditDiff. */
function editsOf(res: Obj): { filePath: string; added: string[]; removed: number }[] {
  const out: { filePath: string; added: string[]; removed: number }[] = [];
  const raw = str(res['filePath']);
  const fp = raw === undefined ? undefined : slash(raw);
  const patch = res['structuredPatch'];
  if (fp && Array.isArray(patch) && patch.length > 0) out.push({ filePath: fp, ...hunkLines(patch) });
  else if (fp && res['type'] === 'create' && typeof res['content'] === 'string') {
    // Write-create results carry the new file in `content` with an empty structuredPatch (probed).
    const added = res['content'].split('\n');
    if (added[added.length - 1] === '') added.pop();
    out.push({ filePath: fp, added, removed: 0 });
  }
  const bed = res['bashEditDiff'];
  if (isObj(bed) && Array.isArray(bed['files'])) {
    for (const f of bed['files']) {
      const raw = isObj(f) ? str(f['filePath']) : undefined;
      const p = raw === undefined ? undefined : slash(raw);
      if (p && Array.isArray(f['hunks'])) out.push({ filePath: p, ...hunkLines(f['hunks']) });
    }
  }
  return out;
}

/** A count, flag or list that says something is there: true, a positive number, a non-empty string or array. */
const says = (v: unknown): boolean => v === true || (typeof v === 'number' && v > 0) || ((typeof v === 'string' || Array.isArray(v)) && v.length > 0);

/**
 * What a bashEditDiff says changed but doesn't carry the lines of (#44): `more` when it says more files
 * changed than it lists (`moreFiles`, `unavailable`, a file entry with no path), else the paths of listed
 * files with no hunks and of `changedFiles` beyond `files[]`. The paths are only compared, never kept.
 */
function unseenBashEdits(res: Obj): { more: boolean; paths: string[] } {
  const bed = res['bashEditDiff'];
  if (!isObj(bed)) return { more: false, paths: [] };
  let more = says(bed['moreFiles']) || says(bed['unavailable']);
  const listed = new Set<string>();
  const paths: string[] = [];
  for (const f of Array.isArray(bed['files']) ? bed['files'] : []) {
    const raw = isObj(f) ? str(f['filePath']) : undefined;
    if (raw === undefined) {
      more = true;
      continue;
    }
    listed.add(slash(raw));
    if (!Array.isArray(f['hunks'])) paths.push(slash(raw));
  }
  const changed = bed['changedFiles'];
  if (changed !== undefined && !Array.isArray(changed)) more = true;
  for (const c of Array.isArray(changed) ? changed : []) {
    const raw = str(c);
    if (raw === undefined) more = true;
    else if (!listed.has(slash(raw))) paths.push(slash(raw));
  }
  return { more, paths };
}

function commitShasOf(res: Obj): string[] {
  const out: string[] = [];
  const op = res['gitOperation'];
  const sha = isObj(op) && isObj(op['commit']) ? str(op['commit']['sha']) : undefined;
  if (sha && HEX.test(sha)) out.push(sha);
  if (typeof res['stdout'] === 'string') {
    for (const m of res['stdout'].matchAll(/^\[[^\]\n]* ([0-9a-f]{7,40})\]/gm)) out.push(m[1]!);
  }
  return out;
}

function readMeta(file: string): { agentType: string | undefined; parentAgentId: string | undefined } {
  let m: Obj | null = null;
  const metaFile = file.replace(/\.jsonl$/, '.meta.json');
  try {
    if (readable(metaFile)) m = parseLine(readFileSync(metaFile, 'utf8'));
  } catch {
    // No meta file: the subagent keeps its key and parent, without an agentType.
  }
  return { agentType: metaToken(m?.['agentType']), parentAgentId: token(m?.['parentAgentId']) };
}

/**
 * Finds this repo's transcripts by each transcript's `cwd`, never by folder name (design §5.2,
 * Appendix A.10). A live cwd belongs here when its checkout is one of this repo's registered
 * worktrees (or, for a nested checkout, when git resolves it to our common dir). A cwd that no
 * longer exists (a deleted worktree) falls back to a prefix match against our worktree paths.
 * A transcript with no cwd, or one we can't resolve, could be ours: its span becomes blind.
 */
export async function discoverClaude(projectsDir: string, commonDir: string, worktreeRoots: string[],
  maxFileBytes = MAX_FILE, selfTimes?: Promise<number[]>): Promise<Discovery> {
  // realpath.native also gives the on-disk case on case-insensitive filesystems (Issue #5 case 4).
  const liveRoots = worktreeRoots.map(slash).flatMap((r) => (existsSync(r) ? [r, slash(realpathSync.native(r))] : [r]));
  // 'unplaced': a cwd we can't resolve to a repo, so its transcript could be ours.
  const place = async (cwd: string): Promise<'ours' | 'other' | 'unplaced'> => {
    if (!isAbs(cwd)) return 'unplaced';
    if (!existsSync(cwd)) return liveRoots.some((r) => under(cwd, r)) ? 'ours' : 'other';
    const real = realNative(cwd);
    if (real === null) return 'unplaced';
    if (!liveRoots.some((r) => under(real, r))) return 'other';
    const top = nearestCheckout(real);
    if (!top) return 'other';
    if (liveRoots.includes(top)) return 'ours';
    const out = await tryGit(gitRunner(real), ['rev-parse', '--path-format=absolute', '--git-common-dir']);
    const common = out === null ? null : realNative(out.trim());
    if (common === null) return 'unplaced';
    return common === commonDir ? 'ours' : 'other';
  };
  const list = listTranscripts(projectsDir);
  const heads = await pool(list, (t) => readHead(t.file, HEAD_CAP).catch(() => UNREADABLE));
  // A head with no cwd in its first 4 MiB is read on, up to the file cap. That's rare, so it
  // runs one at a time, which bounds memory to one long line.
  for (const [i, h] of heads.entries()) {
    if (h === UNREADABLE || h?.cwd || (fileSize(list[i]!.file) ?? 0) <= HEAD_CAP) continue;
    heads[i] = await readHead(list[i]!.file, maxFileBytes).catch(() => UNREADABLE);
  }
  const cwds = [...new Set(heads.flatMap((h) => (h && h !== UNREADABLE && h.cwd ? [h.cwd] : [])))];
  const placed = new Map(await Promise.all(cwds.map(async (c) => [c, await place(c)] as const)));
  const d: Discovery = { transcripts: [], liveRoots, coverage: [], blind: [], outside: [],
    stats: { tooLarge: 0, unavailable: 0, unattributed: 0 } };
  // A transcript we can't read could be this repo's: blind over its stat times (Qodo PR8 #2).
  for (const [i, h] of heads.entries()) {
    if (h !== UNREADABLE) continue;
    d.blind.push(statSpan(list[i]!.file));
    d.stats.unavailable++;
  }
  const mine: Placed[] = [];
  for (const [i, t] of list.entries()) {
    const head = heads[i];
    if (!head || head === UNREADABLE) continue;
    const where = head.cwd === null ? 'unplaced' : placed.get(head.cwd)!;
    // A session started outside the repo may still edit it by absolute path (Qodo PR8 #7): it
    // waits for searchOutside(). `start` bounds its records from below; `end` is its mtime.
    if (where === 'other') d.outside.push({ t, head, ...outsideBounds(t.file, head.ts) });
    else mine.push({ t, head, where });
  }
  await addPlaced(d, mine, maxFileBytes);
  // Fast path: search the outside sessions running when one of our commits that could be human
  // was made (self-authored, not a merge). scan() searches the rest only if a commit still comes
  // out human after matching, since an earlier session's edits can match a later commit.
  if (d.outside.length > 0) {
    const times = selfTimes ? await selfTimes : null;
    await searchOutside(d, (o) => times === null || times.some((ms) => ms >= o.start && ms <= o.end), maxFileBytes);
  }
  return d;
}

/** A discovered transcript and how it was placed. */
interface Placed { t: { file: string; subagent: boolean }; head: Head; where: 'ours' | 'unplaced' | 'foreign' }

/**
 * Records of an outside transcript lie in [start, end]: from its first datable record (or its
 * birth time, if earlier) to its mtime (unbounded when the mtime predates the first record).
 */
function outsideBounds(file: string, firstTs: number): { start: number; end: number } {
  try {
    const st = statSync(file);
    const birth = st.birthtimeMs > 0 && st.birthtimeMs <= firstTs ? st.birthtimeMs : firstTs;
    return { start: birth - COVERAGE_SLACK_MS, end: st.mtimeMs >= firstTs ? st.mtimeMs + COVERAGE_SLACK_MS : Number.MAX_SAFE_INTEGER };
  } catch {
    return { start: 0, end: Number.MAX_SAFE_INTEGER };
  }
}

/** Reads each placed transcript's tail and files it as a transcript or a blind span; updates coverage. */
async function addPlaced(d: Discovery, placedList: Placed[], maxFileBytes: number): Promise<Discovery['transcripts']> {
  const tails = await pool(placedList, async ({ t }) => {
    // -1: deleted since its head was read, so its span stays blind (below).
    const size = fileSize(t.file) ?? -1;
    return { size, last: size < 0 ? null : await readLastTs(t.file, size).catch(() => null) };
  });
  const added: Discovery['transcripts'] = [];
  for (const [i, { t, head, where }] of placedList.entries()) {
    const { size, last } = tails[i]!;
    const span = { from: head.ts - COVERAGE_SLACK_MS, to: Math.max(last ?? head.ts, head.ts) + COVERAGE_SLACK_MS };
    if (where === 'unplaced') {
      d.blind.push(span);
      d.stats.unattributed++;
    } else if (size < 0) {
      d.blind.push(span);
      d.stats.unavailable++;
    } else if (size > maxFileBytes) {
      d.blind.push(span);
      d.stats.tooLarge++;
    } else added.push({ ...t, cwd: head.cwd!, span, ...(where === 'foreign' ? { foreign: true } : {}) });
  }
  d.transcripts.push(...added);
  d.coverage = mergeIntervals(d.transcripts.map((t) => t.span));
  return added;
}

/**
 * Byte-searches the pending outside transcripts that `pick` selects (Qodo PR8 #7). One that edits
 * the repo becomes a `foreign` transcript, one that can't be decided a blind span; the rest are
 * ignored. Returns the transcripts added, for parsing.
 */
export async function searchOutside(d: Discovery, pick: (o: Discovery['outside'][number]) => boolean,
  maxFileBytes = MAX_FILE): Promise<Discovery['transcripts']> {
  const chosen = d.outside.filter(pick);
  if (chosen.length === 0) return [];
  d.outside = d.outside.filter((o) => !pick(o));
  const needles = rootNeedles(d.liveRoots);
  const verdicts = await pool(chosen, (o) => editsRepo(o.t.file, d.liveRoots, needles, maxFileBytes).catch(() => 'undecided' as const));
  return addPlaced(d, chosen.flatMap((o, i) => {
    const where = OUTSIDE_AS[verdicts[i]!];
    return where === 'other' ? [] : [{ t: o.t, head: o.head, where }];
  }), maxFileBytes);
}

/** Parses this repo's transcripts through the allowlist into hashed edit events and sessions. */
export async function parseClaude(d: Discovery, knownPaths: Set<string>, hash: (line: string) => string): Promise<ClaudeIngest> {
  const out: ClaudeIngest = { events: [], sessions: new Map(), ranCommits: [], ranWindows: [], unreadable: [], partial: [], dropped: 0 };
  const seen = new Set<string>();
  // Folder checks for #110, memoised for the parse (Rule 14): the filesystem doesn't change under one scan.
  const existsMemo = new Map<string, boolean>();
  const exists = (p: string) => {
    let v = existsMemo.get(p);
    if (v === undefined) existsMemo.set(p, v = existsSync(p));
    return v;
  };
  let dirs: Set<string> | undefined;
  const knownDirs = () => (dirs ??= new Set([...knownPaths].flatMap((p) => [...p.matchAll(/\//g)].map((m) => p.slice(0, m.index)))));
  for (const t of d.transcripts) {
    let text: string;
    try {
      if (!readable(t.file)) throw new Error('unreadable');
      text = await readFile(t.file, 'utf8');
    } catch {
      out.unreadable.push(t.span);
      continue;
    }
    // Longest first. A cwd that no longer exists adds the root it implies (impliedRoot, #110): the session's own
    // here, and any record's in the loop below. A foreign session's cwd is outside the repo: neither a root nor an alias of one.
    const roots = [...d.liveRoots].sort((a, b) => b.length - a.length);
    const cwdsSeen = new Set<string>();
    const addRoot = (raw: string | undefined) => {
      const c = raw === undefined ? undefined : slash(raw);
      if (c === undefined || cwdsSeen.has(c)) return;
      cwdsSeen.add(c);
      const root = impliedRoot(c, d.liveRoots, exists, knownDirs);
      if (root === undefined || roots.includes(root)) return;
      roots.push(root);
      roots.sort((a, b) => b.length - a.length);
    };
    if (!t.foreign) addRoot(t.cwd);
    const meta = t.subagent ? readMeta(t.file) : null;
    const fileAgentId = /agent-([\w-]+)\.jsonl$/.exec(t.file)?.[1];
    let model: string | undefined;
    const fileKeys = new Set<SessionKey>();
    // A result is logged when its tool call finishes, possibly after a `git commit` it ran, so
    // edits are timed by when the call was issued (its assistant record), falling back to the result.
    // Calls are keyed by `tool_use.id` (`use:`), matched to the result's `tool_result.tool_use_id`,
    // since one record can hold parallel tool uses whose results arrive in any order and may link
    // to a sibling result rather than the record (Qodo PR6 #7). Results without an id fall back to
    // the record's uuid (`rec:`).
    const issuedAt = new Map<string, number>();
    // Calls whose git command may commit, until their own result arrives (Qodo PR6 #2, #7).
    const gitCalls = new Map<string, { at: number; sid: string; agentId: string | undefined; r: Obj }>();
    // Edit, Write, MultiEdit and NotebookEdit calls not yet answered, keyed by use (else by record, for
    // uses logged without an id): whether a target could be this repo's, how many calls the key stands
    // for, and the record that issued them. An answer that doesn't itself carry the edit (no toolUseResult,
    // as many subagent results are logged, or one shared with another result) is an edit we can't read
    // (#45, Qodo 9046c178, 1edb0735), and so is a call still pending when the file ends. Deleted once
    // answered, so the map stays small.
    const editCalls = new Map<string, { ours: boolean; n: number; rec: string }>();
    const touch = (sid: string, agentId: string | undefined, ts: number, r: Obj): SessionMeta => {
      const key = sessionKey(TOOL, sid, agentId);
      fileKeys.add(key);
      let s = out.sessions.get(key);
      if (!s) {
        s = { key, kind: agentId ? 'subagent' : 'main', parentKey: agentId ? sessionKey(TOOL, sid, meta?.parentAgentId) : undefined,
          agentType: meta?.agentType, firstTs: ts, lastTs: ts, files: new Set(), linesAdded: 0, linesRemoved: 0 };
        out.sessions.set(key, s);
      }
      if (ts <= s.firstTs) {
        s.branch = metaToken(r['gitBranch']) ?? s.branch;
        s.toolVersion = version(r['version']) ?? s.toolVersion;
      }
      s.firstTs = Math.min(s.firstTs, ts);
      s.lastTs = Math.max(s.lastTs, ts);
      return s;
    };
    // Every dropped record that could hold (or time) an edit makes the transcript partial. The
    // first and last ones are kept by line so the span can reach their datable neighbours.
    let drops = 0;
    let firstDrop = -1;
    let lastDrop = -1;
    const lines = text.split('\n');
    const drop = (i: number) => {
      drops++;
      firstDrop = firstDrop < 0 ? i : Math.min(firstDrop, i);
      lastDrop = Math.max(lastDrop, i);
    };
    // A symlinked, case-variant or /var-vs-/private/var cwd: edits are mapped onto real paths,
    // which liveRoots also hold. The cwd maps onto its realpath, and the root it sits in maps
    // through the same alias, so edits above a subdirectory cwd land too (Qodo PR6 #4).
    const aliases = t.foreign ? [] : aliasesOf(t.cwd, roots);
    const onDisk = (p: string) => {
      const a = aliases.find(([logical]) => under(p, logical));
      return a ? a[1] + p.slice(a[0].length) : p;
    };
    // An edit inside any of this repo's paths (logical or real) must land in it; one that can't
    // be placed is a drop. Paths outside them all (another repo, a home dotfile) are ignored.
    const ours = [...aliases.flat(), ...roots];
    const inCwd = (p: string) => !isAbs(p) || (ours.some((c) => under(p, c)) && !roots.some((r) => inGitDir(p, r)));
    // Edits inside the repo's paths, placed once the file is read so a root a later record implies counts for
    // them too (#110). Lines are hashed at once; `record` is shared by one record's edits, which drop once.
    const placing: { record: { li: number; dropped: boolean }; eventId: string; abs: string; s: SessionMeta; ts: number;
      hashes: string[]; added: number; removed: number }[] = [];
    for (const [li, line] of lines.entries()) {
      const isResult = line.includes('"toolUseResult"') && RESULT_KEYS.test(line);
      const editish = isResult || EDIT_CALL.test(line);
      // Any result may answer a pending git call, whatever its shape (Qodo PR8 #6).
      const mayAnswer = (gitCalls.size > 0 || editCalls.size > 0) && line.includes('"tool_result"');
      if (!editish && !mayAnswer && (model || !line.includes('"model"'))) continue;
      if (DENIED_TYPE.test(line)) continue;
      const r = line.length > MAX_LINE ? null : parseLine(line);
      if (!r) {
        // A result we can't parse may answer any pending edit of ours, which then can't be read: one drop
        // settles them all (Qodo 5d04f163). A line cut off before any result key is left to the end-of-file check.
        const answers = (line.includes('"tool_result"') || line.includes('"toolUseResult"')) && [...editCalls.values()].some((c) => c.ours);
        if (editish || answers) drop(li);
        if (answers) editCalls.clear();
        continue;
      }
      addRoot(str(r['cwd']));
      const uuid = str(r['uuid']);
      const resultTs = Date.parse(str(r['timestamp']) ?? '');
      if (r['type'] === 'assistant') {
        model ??= isObj(r['message']) ? metaToken(r['message']['model']) : undefined;
        const sid = str(r['sessionId']);
        const uses = toolUses(r);
        if (!uuid || Number.isNaN(resultTs)) {
          // Unlinkable or undated: its edit would be timed by the (later) result (Qodo PR6 #3).
          if (uses.some((u) => EDIT_TOOLS.has(str(u['name']) ?? ''))) drop(li);
          continue;
        }
        issuedAt.set(`rec:${uuid}`, resultTs);
        const agentId = meta ? (token(r['agentId']) ?? fileAgentId) : undefined;
        for (const u of uses) {
          const id = str(u['id']);
          if (id) issuedAt.set(`use:${id}`, resultTs);
          if (FILE_EDIT_TOOLS.has(str(u['name']) ?? '')) {
            // No target, or one inside the repo, could be ours; one plainly elsewhere never is (Qodo 72276a1e).
            const target = editTarget(u);
            const key = id ? `use:${id}` : `rec:${uuid}`;
            // A use id logged twice counts twice, so its one answer leaves it pending: a drop at the end, erring safe.
            const prev = editCalls.get(key);
            editCalls.set(key, { ours: (prev?.ours ?? false) || target === undefined || inCwd(onDisk(target)), n: (prev?.n ?? 0) + 1, rec: uuid });
          }
          // `git commit -q`, or discarded output, names no SHA, so the call's window marks the
          // commits instead (Qodo PR6 #2). The command is tested, never kept.
          if (!isGitCommitCall(u)) continue;
          // A foreign session's cwd is outside the repo: its git command marks our commits only
          // when it points into the repo, or can't be resolved (Qodo PR10 #5).
          if (t.foreign && !gitTargetsRepo(String((u['input'] as Obj)['command']), t.cwd, roots)) continue;
          if (sid) gitCalls.set(id ? `use:${id}` : `rec:${uuid}`, { at: resultTs, sid, agentId, r });
          else drop(li);
        }
        continue;
      }
      const res = r['toolUseResult'];
      const sid = str(r['sessionId']);
      if (r['type'] !== 'user') continue;
      const callId = str(r['sourceToolAssistantUUID']) ?? str(r['parentUuid']);
      const useIds = toolResultIds(r);
      const callKeys = useIds.length > 0 ? useIds.map((id) => `use:${id}`) : callId ? [`rec:${callId}`] : [];
      const gitKey = callKeys.find((k) => gitCalls.has(k));
      const gitCall = gitKey === undefined ? undefined : gitCalls.get(gitKey);
      const edits = isObj(res) ? editsOf(res) : [];
      // The pending edits this record answers: each tool_result answers the use it names, and one with no id every
      // edit pending from the record it links to. An id naming no pending edit answers nothing, since the pre-filter
      // skips most non-edit calls and their results link by parentUuid to a sibling's record (br-444 P1): the edit
      // stays pending, a drop at the end if nothing answers it. is_error true is the only proof a call changed
      // nothing, and only from a result naming that call by id: one with no id may be a sibling's (P2, N1-N3).
      // One toolUseResult describes one call, so a successful edit of ours is read only from a record answering
      // that call alone with an edit inside the repo (Qodo 9046c178, 1edb0735).
      const results = toolResults(r);
      const entries = results.length > 0 ? results : [{ id: undefined, failed: false }];
      let units = 0;
      let changed = 0;
      for (const e of entries) {
        const keys = e.id !== undefined ? (editCalls.has(`use:${e.id}`) ? [`use:${e.id}`] : [])
          : callId !== undefined ? [...editCalls].filter(([, c]) => c.rec === callId).map(([k]) => k) : [];
        const failed = e.failed && e.id !== undefined;
        for (const k of keys) {
          const c = editCalls.get(k)!;
          if (--c.n === 0) editCalls.delete(k);
          units++;
          if (c.ours && !failed) changed++;
        }
      }
      // A Write that left its file unchanged logs `structuredPatch: []` and reads as unread: a drop, erring safe.
      const read = entries.length === 1 && units === 1 && edits.some((e) => inCwd(onDisk(e.filePath)));
      const unreadDrop = changed > 0 && !read;
      if (unreadDrop) drop(li);
      if (!isObj(res)) {
        // A failed or refused call logs its result as a plain string (or none): it still ends the
        // call's window. Nothing is read from the string.
        if (gitCall && !Number.isNaN(resultTs)) {
          gitCalls.delete(gitKey!);
          const { key } = touch(gitCall.sid, gitCall.agentId, gitCall.at, gitCall.r);
          out.ranWindows.push({ sessionKey: key, from: gitCall.at - COMMAND_SLACK_MS, to: resultTs + COMMAND_SLACK_MS });
        }
        continue;
      }
      const shas = commitShasOf(res);
      // Edits it says happened but doesn't carry can't be matched: the record is a drop (#44, Rule 1).
      const unseen = unseenBashEdits(res);
      const unseenDrop = !unreadDrop && (unseen.more || unseen.paths.some((p) => inCwd(onDisk(p))));
      if (unseenDrop) drop(li);
      if (edits.length === 0 && shas.length === 0 && !gitCall) continue;
      if (!sid || !uuid || Number.isNaN(resultTs)) {
        if (!unseenDrop && !unreadDrop) drop(li);
        continue;
      }
      const issued = [...callKeys, ...(callId ? [`rec:${callId}`] : [])].map((k) => issuedAt.get(k)).find((v) => v !== undefined);
      const ts = Math.min(resultTs, issued ?? resultTs);
      const agentId = meta ? (token(r['agentId']) ?? fileAgentId) : undefined;
      const s = touch(sid, agentId, ts, r);
      const key = s.key;
      if (gitCall) {
        gitCalls.delete(gitKey!);
        out.ranWindows.push({ sessionKey: key, from: gitCall.at - COMMAND_SLACK_MS, to: resultTs + COMMAND_SLACK_MS });
      }
      for (const sha of shas) out.ranCommits.push({ sessionKey: key, sha });
      // A record counts as one drop however many of its paths can't be placed (Qodo PR6 #5).
      const record = { li, dropped: unseenDrop || unreadDrop };
      edits.forEach((e, i) => {
        const abs = onDisk(e.filePath);
        // Roots only grow, and only under live roots, so an edit outside the repo's paths now stays outside.
        if (!inCwd(abs)) return;
        placing.push({ record, eventId: sha256Hex(`${TOOL}:${key}:${uuid}:${i}`).slice(0, 16), abs, s, ts, hashes: hashLines(e.added, hash),
          added: e.added.length, removed: e.removed });
      });
    }
    for (const p of placing) {
      const path = isAbs(p.abs) ? relativise(p.abs, roots, knownPaths, exists) : null;
      if (!path) {
        if (inCwd(p.abs) && !p.record.dropped) {
          p.record.dropped = true;
          drop(p.record.li);
        }
        continue;
      }
      if (seen.has(p.eventId)) continue;
      seen.add(p.eventId);
      p.s.files.add(path);
      p.s.linesAdded += p.added;
      p.s.linesRemoved += p.removed;
      out.events.push({ eventId: p.eventId, sessionKey: p.s.key, ts: p.ts, path, hashes: p.hashes, added: p.added, removed: p.removed });
    }
    // A git call with no result (a crash, a truncated log) may have committed any time until the
    // file was last written.
    for (const g of gitCalls.values()) {
      const { key } = touch(g.sid, g.agentId, g.at, g.r);
      out.ranWindows.push({ sessionKey: key, from: g.at - COMMAND_SLACK_MS, to: edgeTo(t.file) + COMMAND_SLACK_MS });
    }
    // An edit of ours never answered (a crash, a truncated log, an answer in a record we may not read) may
    // have changed the repo any time until the file was last written: a drop at the end (Rule 1).
    for (const c of editCalls.values()) if (c.ours) drop(lines.length - 1);
    if (model) for (const k of fileKeys) out.sessions.get(k)!.model ??= model;
    if (drops > 0) {
      // A dropped record's time lies between the nearest datable records around it; past either
      // end, the file's birth and modification times bound it (Qodo PR6 #1). Wider is safe.
      const from = stampNear(lines, firstDrop, -1) ?? edgeFrom(t.file, t.span.from + COVERAGE_SLACK_MS);
      const to = stampNear(lines, lastDrop, 1) ?? edgeTo(t.file);
      out.partial.push({ from: Math.min(t.span.from, from - COVERAGE_SLACK_MS), to: Math.max(t.span.to, to + COVERAGE_SLACK_MS) });
      out.dropped += drops;
    }
  }
  return out;
}
