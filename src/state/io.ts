import { chmodSync, closeSync, constants, fchmodSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, renameSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { lstat, open, realpath, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { CommetError, EXIT } from '../core/errors.js';

const linkedDir = () => new CommetError('state error: .git/commet is a symlink; refusing to write through it', EXIT.state);
const notDir = () => new CommetError('state error: .git/commet is not a directory', EXIT.state);

/**
 * `<git-common-dir>/commet`, mode 0700. Shared by every worktree of the repo. Created when absent;
 * a symlink or non-directory there is refused (exit 5), so state is never written or chmodded
 * through a planted link (Qodo PR8 #5). It is opened once without following a link, then checked and
 * chmodded on that handle, so a link swapped in after the check is never chmodded through (#28).
 */
export function stateDir(commonDir: string): string {
  const dir = join(commonDir, 'commet');
  try {
    mkdirSync(dir, { mode: 0o700 });
  } catch (e) {
    // Already there, or a parallel first scan made it first (Qodo PR10 #3): what is there is checked below.
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
  }
  if (constants.O_DIRECTORY === undefined) {
    // Windows opens no directory: checked by path, as Windows has no O_NOFOLLOW to close the race anyway.
    const st = lstatSync(dir);
    if (st.isSymbolicLink()) throw linkedDir();
    if (!st.isDirectory()) throw notDir();
    chmodSync(dir, 0o700);
    return dir;
  }
  let fd: number;
  try {
    fd = openSync(dir, constants.O_RDONLY | constants.O_DIRECTORY | (constants.O_NOFOLLOW ?? 0));
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ELOOP' || lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink()) throw linkedDir();
    if (code === 'ENOTDIR') throw notDir();
    throw e;
  }
  try {
    if (!fstatSync(fd).isDirectory()) throw notDir();
    fchmodSync(fd, 0o700);
  } finally {
    closeSync(fd);
  }
  return dir;
}

/**
 * Atomic write (tmp + rename) with mode 0600 (or `mode`). Any stale entry at the temp path is
 * unlinked (a symlink itself, not its target) and the temp file is created exclusively (`wx`), so
 * a planted file or symlink is never written through. Its mode is set on its own handle (past the
 * umask), never by path after it is written (#28).
 */
export function writeAtomic(file: string, data: string | Uint8Array, mode = 0o600): void {
  const tmp = `${file}.tmp-${process.pid}`;
  rmSync(tmp, { force: true });
  const fd = openSync(tmp, 'wx', mode);
  try {
    writeFileSync(fd, data);
    fchmodSync(fd, mode);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, file);
}

/**
 * Writes one scan's layout and snapshot as a pair (Qodo local r1 #2, r3 #1): both are staged next
 * to their targets first, under names only this process uses (PR51 8e924d0b), so a failed write (a
 * full disk) or another scan changes nothing. If a target then can't be replaced, the targets
 * already replaced get their last contents back (or go, if they were new), so the last pair stays
 * published together. One that existed but couldn't be read is left as it is (PR51 d0357f0b). A
 * killed or overlapping scan can still leave a mixed pair: the layout's `source.head` and
 * `source.repoId` name its snapshot, and readScanPair (src/state/chart.ts), the one reader of both,
 * refuses a pair they don't match (#64), so fog and chart writes wait for the next scan. `commet scan`
 * (src/cli/main.ts publishScan) calls it under publish.lock.
 */
export function writePair(files: [file: string, text: string][]): void {
  const staged = (file: string) => `${file}.next-${process.pid}`;
  // null: absent; undefined: there, but not read to put back (unreadable, a link, a FIFO, oversized: #91).
  const last = files.map(([file]) => readBackSync(file));
  let replaced = 0;
  try {
    for (const [file, text] of files) writeAtomic(staged(file), text);
    for (const [file] of files) {
      renameSync(staged(file), file);
      replaced++;
    }
  } catch (e) {
    for (let i = 0; i < replaced; i++) {
      const [file] = files[i]!;
      const was = last[i];
      try {
        if (was === null) rmSync(file, { force: true });
        else if (was !== undefined) writeAtomic(file, was);
      } catch {
        // Keep the first error; readScanPair refuses a pair this leaves mixed (#64).
      }
    }
    for (const [file] of files) rmSync(staged(file), { force: true });
    throw e;
  }
}

/**
 * Appends lines (`text` ends in a newline) to `<state dir>/<name>` (created 0600) in one write, so
 * concurrent appenders never interleave a record. A file left ending mid-line (a write cut short)
 * gets a newline first, so the fragment stays one bad line and never swallows the next record. A
 * link planted at the file is refused by O_NOFOLLOW (the state dir itself is checked by stateDir),
 * and anything but a regular file is refused before writing (exit 5).
 */
export function appendStateLines(dir: string, name: string, text: string): void {
  const flags = constants.O_RDWR | constants.O_APPEND | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
  let fd: number;
  try {
    fd = openSync(join(dir, name), flags, 0o600);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ELOOP') throw symlinked(name);
    throw e;
  }
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) throw notFile(name);
    const last = Buffer.alloc(1);
    const cut = st.size > 0 && readSync(fd, last, 0, 1, st.size - 1) === 1 && last[0] !== 0x0a;
    const bytes = Buffer.from(cut ? `\n${text}` : text, 'utf8');
    // A short write (a full disk) leaves a cut-off line, which the reader counts as dropped.
    if (writeSync(fd, bytes) !== bytes.length) throw new CommetError(`state error: .git/commet/${name}: short write`, EXIT.state);
  } finally {
    closeSync(fd);
  }
}

/** Largest state file read into memory (snapshot.json is the big one). */
export const MAX_STATE_BYTES = 256 * 1024 * 1024;

// O_NOFOLLOW refuses a link planted at the file itself, even after the realpath check (not on
// Windows, where the realpath check alone holds); O_NONBLOCK keeps a planted FIFO from hanging the
// open before fstat can refuse it.
const openFlags = () => constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
const symlinked = (name: string) => new CommetError(`state error: .git/commet/${name} is or sits behind a symlink; refusing to read it`, EXIT.state);
const notFile = (name: string) => new CommetError(`state error: .git/commet/${name} is not a regular file`, EXIT.state);
const tooBig = (name: string, max: number) => new CommetError(`state error: .git/commet/${name} is larger than ${max >= 1 << 20 ? `${max >> 20} MiB` : `${max} bytes`}`, EXIT.state);

/**
 * A file's identity as one stat says it (device, inode, size, and its content and metadata times to the
 * nanosecond): compared again right before a write, so a file edited or replaced since it was read is told
 * apart (Rule 10, Qodo d868dbbe). `readChecked` gives it from the handle it read through.
 */
export const statId = (st: { dev: bigint; ino: bigint; size: bigint; mtimeNs: bigint; ctimeNs: bigint }): string =>
  `${st.dev}:${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`;

/**
 * The one checked read of a file (AGENTS.md Rule 10, #358): `file` must be its own real path, it is opened
 * without following a link (O_NOFOLLOW, and O_NONBLOCK so a planted FIFO can't hang the open), and the checks
 * are made by fstat of that same handle, so a file swapped after any check is never the one read. Absent is
 * null; a dangling link (realpath says ENOENT for it too, so lstat tells them apart: Qodo #32 local r1) is a link; a link, anything but a regular file, or one over `max` bytes says which,
 * unread. Callers word their own refusal; `readStateBytes` makes each a state error.
 */
export async function readChecked(file: string, max: number): Promise<{ bytes: Buffer; mode: number; id: string } | null | 'link' | 'not-file' | 'too-big'> {
  let handle: FileHandle;
  try {
    if ((await realpath(file)) !== file) return 'link';
    handle = await open(file, openFlags());
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    const present = await lstat(file).then(() => true, () => false);
    if (code === 'ENOENT' && !present) return null;
    if (code === 'ENOENT' || code === 'ELOOP') return 'link';
    throw e;
  }
  try {
    const st = await handle.stat({ bigint: true });
    if (!st.isFile()) return 'not-file';
    if (st.size > BigInt(max)) return 'too-big';
    return { bytes: await handle.readFile(), mode: Number(st.mode) & 0o777, id: statId(st) };
  } finally {
    await handle.close();
  }
}

/**
 * Reads `<state dir>/<name>`, or null when it's absent: the one state reader (Rule 2, #54), async so
 * the server isn't blocked by a large snapshot. `dir` is canonical (stateDir and `commet open` build
 * it from a real path), so a file whose real path isn't itself sits behind a symlink, the file or a
 * folder swapped for one, and is refused; so is a dangling link, anything but a regular file, or one
 * over `maxBytes` (MAX_STATE_BYTES unless the file has a smaller cap of its own; exit 5). Messages name the
 * file, never its absolute path.
 */
export async function readStateBytes(dir: string, name: string, maxBytes = MAX_STATE_BYTES): Promise<Buffer | null> {
  return checkedBytes(name, await readChecked(join(dir, name), maxBytes), maxBytes);
}

/** A checked read as a state read: absent is null, a refusal is a state error naming the file (exit 5). */
function checkedBytes(name: string, r: Awaited<ReturnType<typeof readChecked>>, max: number): Buffer | null {
  if (r === 'link') throw symlinked(name);
  if (r === 'not-file') throw notFile(name);
  if (r === 'too-big') throw tooBig(name, max);
  return r?.bytes ?? null;
}

/** readChecked for a synchronous caller: the same checks on the same handle, the same outcomes. */
export function readCheckedSync(file: string, max: number): Awaited<ReturnType<typeof readChecked>> {
  let fd: number;
  try {
    if (realpathSync.native(file) !== file) return 'link';
    fd = openSync(file, openFlags());
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    const present = lstatSync(file, { throwIfNoEntry: false }) !== undefined;
    if (code === 'ENOENT' && !present) return null;
    if (code === 'ENOENT' || code === 'ELOOP') return 'link';
    throw e;
  }
  try {
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile()) return 'not-file';
    if (st.size > BigInt(max)) return 'too-big';
    return { bytes: readFileSync(fd), mode: Number(st.mode) & 0o777, id: statId(st) };
  } finally {
    closeSync(fd);
  }
}

/**
 * A file's bytes as they are now, to put back if replacing it fails (the scan's writePair): null when
 * nothing is there, undefined when something is that isn't read: a link, a FIFO or device, or a file over
 * MAX_STATE_BYTES (#91). Opened as the state reader opens, so it never follows a link or waits on a FIFO.
 */
export function readBackSync(file: string): Buffer | null | undefined {
  let fd: number;
  try {
    fd = openSync(file, openFlags());
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT' ? null : undefined;
  }
  try {
    const st = fstatSync(fd);
    return st.isFile() && st.size <= MAX_STATE_BYTES ? readFileSync(fd) : undefined;
  } catch {
    return undefined;
  } finally {
    closeSync(fd);
  }
}

/** readStateBytes for a synchronous caller (the scan's key and Qodo cache reads): the same checks, the same outcomes. */
export function readStateBytesSync(dir: string, name: string, maxBytes = MAX_STATE_BYTES): Buffer | null {
  return checkedBytes(name, readCheckedSync(join(dir, name), maxBytes), maxBytes);
}
