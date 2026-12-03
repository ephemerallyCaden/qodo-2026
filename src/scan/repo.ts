import { realpathSync } from 'node:fs';
import type { WorktreeRow } from '../core/debris.js';
import { CommetError, EXIT } from '../core/errors.js';
import { sha256Hex } from '../core/hash.js';
import { commitSeconds } from '../core/time.js';
import { DIFF_OPTS, LOG_OPTS, tryGit, type Git } from './git.js';

/** The empty tree's id in each object format. */
export const EMPTY_TREE: Record<string, string> = {
  sha1: '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
  sha256: '6ef19b41225c5369f1c104d45d8d85efa9b057b53b14b4b9b939dd74decc5321',
};

/** The empty tree in the object format of commit `sha` (by its length). */
export const emptyTreeFor = (sha: string): string => EMPTY_TREE[sha.length === 64 ? 'sha256' : 'sha1']!;

export interface RepoInfo {
  commonDir: string;
  head: string;
  emptyTree: string;
  headMs: number;
  branch: string;
  repoId: string;
  /**
   * Your emails, canonicalised as commit authors are (design §5.1.9), primary first: every `user.email`
   * value (the effective one is the primary) and every `commet.selfEmail` (#207 C9). Empty: none set.
   * Held in memory only; the snapshot keeps their person ids.
   */
  selfEmails: string[];
  worktreeRoots: string[];
  /** R13: the linked worktrees (not the main one), with no path kept. */
  worktrees: WorktreeRow[];
  /** #353: a promisor remote is set (a partial clone), so a blob may be missing here; it is never fetched. */
  partial: boolean;
}

/** A repo's id: the hash of its root commits (`rev-list --max-parents=0` output), so every clone agrees. */
export const repoIdOf = (rootCommits: string) => sha256Hex(rootCommits.split('\n').filter(Boolean).sort().join('\n')).slice(0, 16);

/** Worktree paths from `git worktree list --porcelain -z`. */
export const worktreePaths = (porcelainZ: string) =>
  porcelainZ.split('\0').filter((t) => t.startsWith('worktree ')).map((t) => t.slice('worktree '.length));

/**
 * R13: the linked worktrees from `git worktree list --porcelain -z`, the main one (listed first) and bare ones
 * left out. Each record is NUL-terminated attribute lines ending in an empty token. Only its HEAD, branch and
 * the locked and prunable flags are kept, plus `folder`, its path's last component when no other worktree's
 * (the main one's too) is the same; never the path or a lock or prune reason.
 */
export function parseWorktrees(porcelainZ: string): WorktreeRow[] {
  const records: string[][] = [[]];
  for (const t of porcelainZ.split('\0')) {
    if (t === '') records.push([]);
    else records.at(-1)!.push(t);
  }
  const all = records.filter((r) => r[0]?.startsWith('worktree ')).map((r) => {
    const path = r[0]!.slice('worktree '.length);
    const value = (k: string) => r.find((a) => a === k || a.startsWith(`${k} `));
    const branch = value('branch');
    return { folder: path.slice(path.lastIndexOf('/') + 1), head: value('HEAD')?.slice('HEAD '.length) ?? '',
      ref: branch === undefined ? null : branch.slice('branch '.length), bare: value('bare') !== undefined,
      locked: value('locked') !== undefined, prunable: value('prunable') !== undefined };
  });
  const seen = new Map<string, number>();
  for (const w of all) seen.set(w.folder, (seen.get(w.folder) ?? 0) + 1);
  return all.slice(1).filter((w) => !w.bare).map(({ folder, head, ref, locked, prunable }) => ({
    head, ref, locked, prunable, folder: folder !== '' && seen.get(folder) === 1 ? folder : null }));
}

export async function readRepo(git: Git): Promise<RepoInfo> {
  const first = await tryGit(git, ['rev-parse', '--is-shallow-repository', '--show-object-format',
    '--path-format=absolute', '--git-common-dir', 'HEAD', '--symbolic-full-name', 'HEAD']);
  if (first === null) {
    const isRepo = (await tryGit(git, ['rev-parse', '--git-dir'])) !== null;
    throw new CommetError(isRepo ? 'repository has no commits yet (no HEAD)' : 'not inside a git repository', EXIT.noRepo);
  }
  const [shallow, format = '', commonDir = '', head = '', ref = ''] = first.split('\n');
  if (shallow === 'true') {
    throw new CommetError(
      'shallow clone refused: history is incomplete.\n  Run `git fetch --unshallow`, then scan again. Commet never fetches.', EXIT.shallow);
  }
  const emptyTree = EMPTY_TREE[format];
  if (!emptyTree) throw new CommetError(`unsupported object format ${JSON.stringify(format)}`, EXIT.internal);
  const [ct, roots, name, emails, extra, worktrees, partial] = await Promise.all([
    git(['show', '-s', '--format=%ct', head]),
    git(['rev-list', '--max-parents=0', head]),
    tryGit(git, ['config', 'user.name']),
    tryGit(git, ['config', '-z', '--get-all', 'user.email']),
    tryGit(git, ['config', '-z', '--get-all', 'commet.selfEmail']),
    git(['worktree', 'list', '--porcelain', '-z']),
    isPartialClone(git),
  ]);
  // #349: a date past what a snapshot writes is read as its last second, as in the lineage.
  const headS = commitSeconds(ct.trim());
  if (headS === null) throw new Error('HEAD has a malformed commit timestamp');
  return {
    commonDir: realpathSync.native(commonDir),
    head,
    emptyTree,
    headMs: headS * 1000,
    branch: ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : 'HEAD',
    repoId: repoIdOf(roots),
    selfEmails: await selfEmails(git, name?.trim() ?? '', configValues(emails), configValues(extra)),
    worktreeRoots: worktreePaths(worktrees),
    worktrees: parseWorktrees(worktrees),
    partial,
  };
}

/** #353: a promisor remote or `extensions.partialClone` is set, so a blob may be missing here (and is never fetched). */
export async function isPartialClone(git: Git): Promise<boolean> {
  return Boolean(await tryGit(git, ['config', '-z', '--get-regexp', '^(extensions\\.partialclone|remote\\..*\\.promisor)$']));
}

/** The values of a `git config -z --get-all` (each NUL-terminated), trimmed, without empty ones; none when unset. */
const configValues = (out: string | null): string[] => (out ?? '').split('\0').map((v) => v.trim()).filter(Boolean);

/**
 * Your emails canonicalised the way `--use-mailmap` canonicalises commit authors, so self matches
 * mailmapped commits (design §5.1.9). The name goes along because a mailmap entry can match on name and
 * email together. Lowercased, like every author email, and unique. The primary is the effective
 * `user.email` (git reads the last value), else the first `commet.selfEmail`.
 */
async function selfEmails(git: Git, name: string, userEmails: string[], extra: string[]): Promise<string[]> {
  const ordered = [...userEmails.slice(-1), ...userEmails.slice(0, -1), ...extra];
  const mapped = await Promise.all(ordered.map(async (email) => {
    const out = await tryGit(git, ['check-mailmap', name ? `${name} <${email}>` : `<${email}>`]);
    return ((out && /<([^<>]*)>\s*$/.exec(out)?.[1]) || email).toLowerCase();
  }));
  return [...new Set(mapped)];
}

export interface NumstatRow { added: number; removed: number; binary: boolean }

/** Parses `--numstat -z` tokens; a rename row has an empty path followed by old and new paths. */
function parseNumstat(tokens: string[]): Map<string, NumstatRow> {
  const rows = new Map<string, NumstatRow>();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!.replace(/^\n+/, '');
    const t1 = t.indexOf('\t');
    const t2 = t.indexOf('\t', t1 + 1);
    if (t1 < 0 || t2 < 0) continue;
    let path = t.slice(t2 + 1);
    if (path === '') {
      path = tokens[i + 2] ?? '';
      i += 2;
    }
    const a = t.slice(0, t1);
    rows.set(path, { added: a === '-' ? 0 : Number(a), removed: Number(t.slice(t1 + 1, t2)) || 0, binary: a === '-' });
  }
  return rows;
}

/** HEAD's files by path; `missing` (#353): those whose blob this partial clone doesn't store, read as 0 lines. */
export class HeadRows extends Map<string, NumstatRow> {
  readonly missing = new Set<string>();
}

const READS = 8;
const PATHS = 500;

/**
 * Of `oids`, those not stored in this repository, from `cat-file --batch-check` (which, like every read here,
 * never fetches them, #353). Fails unless it answers each one.
 */
async function missingObjects(git: Git, oids: string[]): Promise<Set<string>> {
  if (!git.bytes) throw new Error('git cat-file needs a byte runner');
  const out = (await git.bytes(['cat-file', '--batch-check'], oids.map((o) => `${o}\n`).join(''), oids.length * 96 + 1024)).toString('utf8');
  const lines = out.split('\n');
  if (lines.pop() !== '' || lines.length !== oids.length) throw new Error('cat-file --batch-check answered a different number of objects');
  return new Set(lines.flatMap((l) => (l.endsWith(' missing') ? [l.slice(0, -' missing'.length)] : [])));
}

/**
 * Every blob at HEAD (ground truth, from the repo root whatever the cwd) with its line count; binary blobs are flagged.
 * In a partial clone (`partial`) HEAD's own blobs can be missing too (a sparse or no-checkout clone): those are in
 * `missing`, 0 lines, and the rest are counted in batches of paths, so no blob is fetched (#353).
 */
export async function headFiles(git: Git, head: string, emptyTree: string, partial = false): Promise<HeadRows> {
  const diff = ['diff', '--numstat', '-z', ...DIFF_OPTS, emptyTree, head];
  const [tree, numstat] = await Promise.all([git(['ls-tree', '-r', '-z', '--full-tree', head]), partial ? tryGit(git, diff) : git(diff)]);
  const blobs = tree.split('\0').flatMap((entry) => {
    const tab = entry.indexOf('\t');
    const [, type, oid] = entry.slice(0, Math.max(tab, 0)).split(' ');
    return tab > 0 && type === 'blob' ? [{ path: entry.slice(tab + 1), oid: oid! }] : [];
  });
  const out = new HeadRows();
  let stats = numstat === null ? new Map<string, NumstatRow>() : parseNumstat(numstat.split('\0'));
  if (numstat === null) {
    const gone = await missingObjects(git, blobs.map((b) => b.oid));
    if (gone.size === 0) throw new Error('git diff --numstat failed with every blob at HEAD stored');
    const present = blobs.filter((b) => !gone.has(b.oid)).map((b) => b.path);
    for (let i = 0; i < present.length; i += PATHS) {
      const part = await git(['--literal-pathspecs', ...diff, '--', ...present.slice(i, i + PATHS)]);
      stats = new Map([...stats, ...parseNumstat(part.split('\0'))]);
    }
    for (const b of blobs) if (gone.has(b.oid)) out.missing.add(b.path);
  }
  for (const { path } of blobs) out.set(path, stats.get(path) ?? { added: 0, removed: 0, binary: false });
  return out;
}

export interface RawCommit {
  sha: string;
  dateMs: number;
  authorMs: number;
  name: string;
  email: string;
  subject: string;
  /** More than one parent (`%P`); its first-parent diff carries the merged-in lines. */
  isMerge: boolean;
  files: Map<string, NumstatRow>;
  /** #353: its changes need a blob this partial clone doesn't store, so `files` is empty and unread. */
  unread: boolean;
}

const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const NUMSTAT_ROW = /^(\d+|-)\t(\d+|-)\t/;

/**
 * Numstat rows per commit from `log --numstat -z --format=%x00%H`, parsed token by token on NUL as
 * lineageLog parses its log (AGENTS.md Rule 7, #24): a commit starts with an empty token where a
 * row would be, then its SHA; a row is `<added>\t<removed>\t<path>`, or `<added>\t<removed>\t`
 * followed by the old and new paths for a rename. No byte inside a path can split or start a
 * record, as U+0001 did when commits were framed by it. Only the one newline git writes after a
 * header, before its first row, is dropped. A repeated header (a git that lists a merge once per
 * parent) keeps only the first, first-parent, diff. A cut-off or misframed record is refused.
 */
function numstatLog(out: string): Map<string, Map<string, NumstatRow>> {
  const stats = new Map<string, Map<string, NumstatRow>>();
  const bad = () => new Error('numstat log holds an incomplete or misframed record');
  // Rows go here; a repeated header points it at a scratch map that is thrown away.
  let into: Map<string, NumstatRow> | undefined;
  // `first` is a row right after a header. Widened so TS sees what header() sets.
  let want = 'row' as 'row' | 'first' | 'sha' | 'from' | 'to';
  let renamed: NumstatRow = { added: 0, removed: 0, binary: false };
  const header = (t: string) => {
    if (!SHA.test(t)) throw bad();
    into = stats.has(t) ? new Map() : stats.set(t, new Map()).get(t)!;
    want = 'first';
  };
  const tokens = out.split('\0');
  // The token after the last NUL: empty unless the output ends inside a record.
  const tail = tokens.pop()!;
  for (const t of tokens) {
    switch (want) {
      case 'sha':
        header(t);
        break;
      case 'from':
        want = 'to';
        break;
      case 'to':
        into!.set(t, renamed);
        want = 'row';
        break;
      case 'row':
      case 'first': {
        if (t === '') {
          want = 'sha';
          break;
        }
        const r = want === 'first' && t.startsWith('\n') ? t.slice(1) : t;
        const m = into && NUMSTAT_ROW.exec(r);
        if (!m) throw bad();
        const binary = m[1] === '-';
        const row = { added: binary ? 0 : Number(m[1]), removed: Number(m[2]) || 0, binary };
        const path = r.slice(m[0].length);
        if (path === '') {
          renamed = row;
          want = 'from';
        } else {
          into!.set(path, row);
          want = 'row';
        }
      }
    }
  }
  // Only a final header's SHA may end the output without its closing NUL (an empty last commit).
  if (want === 'sha' && tail !== '') header(tail);
  else if (tail !== '' || (want !== 'row' && want !== 'first')) throw bad();
  return stats;
}

/**
 * First-parent commits since `sinceIso` (committer date), oldest first, with numstat. In a partial clone
 * (`partial`) git stops at the first commit whose diff needs a blob it doesn't store (#353): each commit is then
 * read alone, and one that still can't be read is `unread`, never fetched.
 */
export async function windowCommits(git: Git, head: string, sinceIso: string, partial = false): Promise<RawCommit[]> {
  const since = `--since=${sinceIso}`;
  const numstat = ['log', ...LOG_OPTS, '--numstat', '-z', '--format=%x00%H'];
  const [metaOut, statOut] = await Promise.all([
    git(['log', '--first-parent', '--use-mailmap', '-z', '--format=%H%x00%ct%x00%at%x00%aN%x00%aE%x00%P%x00%s', since, head]),
    partial ? tryGit(git, [...numstat, since, head]) : git([...numstat, since, head]),
  ]);
  const meta = metaOut.split('\0');
  const shas: string[] = [];
  for (let i = 0; i + 7 <= meta.length; i += 7) shas.push(meta[i]!);
  const stats = statOut === null ? new Map<string, Map<string, NumstatRow>>() : numstatLog(statOut);
  const unread = new Set<string>();
  for (let i = 0; statOut === null && i < shas.length; i += READS) {
    const batch = shas.slice(i, i + READS);
    const outs = await Promise.all(batch.map((sha) => tryGit(git, [...numstat, '-1', sha])));
    outs.forEach((o, j) => {
      const got = o === null ? undefined : numstatLog(o).get(batch[j]!);
      if (got) stats.set(batch[j]!, got);
      else unread.add(batch[j]!);
    });
  }
  const out: RawCommit[] = [];
  for (let i = 0; i + 7 <= meta.length; i += 7) {
    const [sha, ct, at, name, email, parents, subject] = meta.slice(i, i + 7) as [string, string, string, string, string, string, string];
    // Every git timestamp goes through commitSeconds (#113): a malformed one refuses the scan, and one past what a
    // snapshot writes is written as its last second, as in the lineage (#349).
    const [ctS, atS] = [commitSeconds(ct), commitSeconds(at)];
    if (ctS === null || atS === null) throw new Error('log holds a malformed commit timestamp');
    out.push({ sha, dateMs: ctS * 1000, authorMs: atS * 1000, name, email: email.toLowerCase(),
      subject, isMerge: parents.trim().includes(' '), files: stats.get(sha) ?? new Map(), unread: unread.has(sha) });
  }
  return out.reverse();
}

const C_ESCAPES: Record<string, number> = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 };

/** A patch-header path: drops git's trailing tab (paths with spaces) and undoes its C-style quoting. */
export function headerPath(raw: string): string {
  const p = raw.endsWith('\t') ? raw.slice(0, -1) : raw;
  if (p.length < 2 || !p.startsWith('"') || !p.endsWith('"')) return p;
  const chars = Array.from(p.slice(1, -1));
  const bytes: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const oct = chars.slice(i + 1, i + 4).join('');
    if (ch !== '\\') bytes.push(...Buffer.from(ch));
    else if (/^[0-7]{3}$/.test(oct)) {
      bytes.push(parseInt(oct, 8));
      i += 3;
    } else bytes.push(C_ESCAPES[chars[++i] ?? ''] ?? chars[i]!.charCodeAt(0));
  }
  return Buffer.from(bytes).toString('utf8');
}

/** Raw added lines per commit and path; `incomplete` holds the commits whose patch couldn't be read completely (#38). */
export class PatchLines extends Map<string, Map<string, string[]>> {
  readonly incomplete = new Set<string>();
}

const HUNK = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/;

/**
 * Raw added lines per path for first-parent commits since `sinceIso`, from `-U0` patches. Patch text
 * can hold NUL (past git's 8,000-byte binary check, or under a `diff` attribute) and U+0001, so the
 * log is read line by line (AGENTS.md Rule 7, #38): a record starts only at a line that begins with
 * NUL while no hunk is open, and the `@@` counts tell content from headers, so no content line can
 * start, end or re-key a record. A commit is `incomplete`, its readable lines kept but never human,
 * when a hunk line isn't one its counts allow (the hunk ends before it, and it is read as a line
 * outside any hunk, so it may be the next record's header), a hunk is still open when the output
 * ends, an `@@` line doesn't parse, a `+` or `-` line other than the `---`/`+++` headers sits outside
 * a hunk, an added line has no path, or the last line is cut off. `window`, when given,
 * holds the commits a header may name. Output that can't be split into records is refused: a
 * non-empty line before the first header, or a header that isn't the full SHA of a window commit.
 * A repeated header keeps only the first record, as numstatLog does.
 */
export function addedLines(git: Git, head: string, sinceIso: string, window?: ReadonlySet<string>): Promise<PatchLines> {
  return patchLog(git, [`--since=${sinceIso}`, head], window);
}

/**
 * addedLines for the commits `shas` of a partial clone's window that holds unread ones (#353): git stops at the
 * first commit whose diff needs a blob it doesn't store, so each commit is read alone. Unread commits are left out
 * (the scan never classes them human); one whose patch read fails here is `incomplete`.
 */
export async function addedLinesEach(git: Git, shas: string[]): Promise<PatchLines> {
  const out = new PatchLines();
  for (let i = 0; i < shas.length; i += READS) {
    const batch = shas.slice(i, i + READS);
    const got = await Promise.all(batch.map((sha) => patchLog(git, ['-1', sha], new Set([sha])).catch(() => null)));
    got.forEach((p, j) => {
      const sha = batch[j]!;
      const lines = p?.get(sha);
      if (lines) out.set(sha, lines);
      if (!p || p.incomplete.has(sha)) out.incomplete.add(sha);
    });
  }
  return out;
}

async function patchLog(git: Git, revs: string[], window?: ReadonlySet<string>): Promise<PatchLines> {
  const out = new PatchLines();
  const log = await git(['log', ...LOG_OPTS, '-p', '-U0', '--format=%x00%H', ...revs]);
  const bad = () => new Error('patch log holds a misframed record');
  // The record being read: its SHA (null after a repeated header, whose lines go to a scratch map
  // that is thrown away), its paths, and the lines of the path its last `+++` header named.
  let sha: string | null = null;
  let files: Map<string, string[]> | undefined;
  let cur: string[] | null = null;
  let plus = 0;
  let minus = 0;
  const unread = () => {
    if (sha !== null) out.incomplete.add(sha);
  };
  const read = (l: string) => {
    if (plus > 0 || minus > 0) {
      if (l.startsWith('+') && plus > 0) {
        plus--;
        if (cur) cur.push(l.slice(1));
        else unread();
      } else if (l.startsWith('-') && minus > 0) minus--;
      else if (!l.startsWith('\\')) {
        // A line the counts don't allow isn't content: the hunk ends before it, and it is read again
        // with no hunk open, so a header after a cut-off hunk still starts its record (Qodo ca4c5aa4).
        unread();
        plus = minus = 0;
        read(l);
      }
    } else if (l.startsWith('\0')) {
      const key = l.slice(1);
      if (!SHA.test(key) || (window && !window.has(key))) throw bad();
      sha = out.has(key) ? null : key;
      files = sha === null ? new Map() : out.set(key, new Map()).get(key)!;
      cur = null;
    } else if (!files) {
      if (l !== '') throw bad();
    } else if (l.startsWith('+++ ')) {
      const p = headerPath(l.slice(4));
      cur = p === '/dev/null' ? null : (files.get(p.slice(2)) ?? []);
      if (cur) files.set(p.slice(2), cur);
    } else if (l.startsWith('@@')) {
      const m = HUNK.exec(l);
      if (!m) unread();
      else {
        minus = m[1] === undefined ? 1 : Number(m[1]);
        plus = m[2] === undefined ? 1 : Number(m[2]);
      }
    } else if (l.startsWith('diff --git ')) cur = null;
    else if ((l.startsWith('+') || l.startsWith('-')) && !l.startsWith('--- ')) unread();
  };
  const lines = log.split('\n');
  // The text after the last newline: empty unless the output ends inside a line.
  const tail = lines.pop()!;
  for (const l of lines) read(l);
  if (tail !== '') read(tail);
  // Only a header may end the output without its newline (an empty last commit); a hunk still open,
  // or any other last line, was cut off.
  if (plus > 0 || minus > 0 || (tail !== '' && !tail.startsWith('\0'))) unread();
  return out;
}
