// What may be sent to the agent (docs/contracts/agent-bridge.md §9). Only HEAD blobs, read by argv
// `git`, never the worktree and never a symlink. A file is refused whole, never redacted: anything the
// scan excludes, secret paths and secret content, NUL bytes, non-UTF-8, over 64 KiB or 1,500 lines.
// The bridge re-checks everything it is handed here too, so no caller can send around it.
import { isUtf8 } from 'node:buffer';
import type { FileId, Sha } from '../core/snapshot/types.js';
import type { AgentNotFound, LineRange, NotSendable, NotSendableWhy } from '../core/contract/agent.js';
import { exclusionOf } from '../scan/exclusions.js';
import { gitBytes } from '../scan/git.js';

export const MAX_SEND_BYTES = 64 * 1024;
export const MAX_SEND_LINES = 1500;
/** All files of one call together (a debrief sends several). */
export const MAX_SEND_TOTAL = 192 * 1024;

/** Secret file names (§9), matched on the last path segment, any case. */
const SECRET_NAMES = [/^\.env/i, /\.(?:pem|key|p12|pfx|keystore|jks)$/i, /^id_rsa/i, /^id_ed25519/i, /^\.npmrc$/i, /^\.netrc$/i, /^credentials/i, /^secrets\./i];
/** Secret folders (§9), matched on any folder segment, any case. */
const SECRET_DIRS = ['.aws', '.ssh'];
/** Secret content (§9). A match anywhere refuses the whole file. */
const SECRET_CONTENT = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /AKIA[0-9A-Z]{16}/, /gh[pousr]_[A-Za-z0-9]{36}/, /github_pat_/, /sk-ant-/, /xox[abpr]-/, /AIza[0-9A-Za-z_-]{35}/,
];

/** Why a path may never be sent, or null. */
export function pathRefusal(path: string): NotSendableWhy | null {
  if (exclusionOf(path) !== null) return 'excluded';
  const segs = path.split('/');
  const base = segs.at(-1) ?? '';
  if (SECRET_NAMES.some((r) => r.test(base))) return 'secret';
  if (segs.slice(0, -1).some((s) => SECRET_DIRS.includes(s.toLowerCase()))) return 'secret';
  return null;
}

/** Whether text holds a secret §9 names. */
export const hasSecret = (text: string): boolean => SECRET_CONTENT.some((r) => r.test(text));

/** A text's lines: split on LF, one CR before it dropped, and no empty last line for a final newline. */
export function linesOf(text: string): string[] {
  const lines = text.split('\n').map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l));
  if (lines.length > 0 && lines.at(-1) === '') lines.pop();
  return lines;
}

export type Sendable = { ok: true; text: string; lines: string[] } | NotSendable;

const refuse = (why: NotSendableWhy): NotSendable => ({ ok: false, error: 'not-sendable', why });

/** §9's check of one file's bytes, under its path. */
export function sendable(path: string, bytes: Uint8Array): Sendable {
  const byPath = pathRefusal(path);
  if (byPath) return refuse(byPath);
  if (bytes.includes(0) || !isUtf8(bytes)) return refuse('excluded');
  if (bytes.length > MAX_SEND_BYTES) return refuse('too-large');
  const text = Buffer.from(bytes).toString('utf8');
  if (hasSecret(text)) return refuse('secret');
  const lines = linesOf(text);
  if (lines.length > MAX_SEND_LINES) return refuse('too-large');
  return { ok: true, text, lines };
}

/** The same check for lines a caller already holds (the bridge's own re-check). */
export const sendableLines = (path: string, lines: readonly string[]): Sendable => sendable(path, Buffer.from(lines.join('\n'), 'utf8'));

/** `<mode> SP <type> SP <sha> SP+ <size> TAB <path>`, NUL-terminated (`ls-tree -z -l`). */
const TREE_ENTRY = /^(\d{6}) (\w+) ([0-9a-f]{40}|[0-9a-f]{64}) +(\d+|-)\t/;

export type HeadBlob = { ok: true; blobSha: Sha; lines: string[] } | NotSendable | AgentNotFound;

/**
 * The file at HEAD as the agent may see it: `git ls-tree` for its mode, blob and size (a symlink,
 * submodule or anything but a regular blob is refused; so is one over the size cap, before it's
 * read), then `git cat-file blob` for its bytes. Paths are literal (no pathspec magic).
 */
export async function headBlob(repoDir: string, path: string): Promise<HeadBlob> {
  const byPath = pathRefusal(path);
  if (byPath) return refuse(byPath);
  let listing: Buffer;
  try {
    listing = await gitBytes(repoDir, ['--literal-pathspecs', 'ls-tree', '-z', '-l', '--full-tree', 'HEAD', '--', path], 1 << 20);
  } catch {
    return { ok: false, error: 'not-found' };
  }
  // Records are NUL-terminated; the one whose path is exactly `path` is the file.
  const entry = listing.toString('utf8').split('\0').map((r) => [r, TREE_ENTRY.exec(r)] as const)
    .find(([r, m]) => m !== null && r.slice(m[0].length) === path)?.[1];
  if (!entry) return { ok: false, error: 'not-found' };
  const [, mode, type, sha, size] = entry;
  if (mode === '120000' || type !== 'blob' || (mode !== '100644' && mode !== '100755')) return refuse('excluded');
  if (Number(size) > MAX_SEND_BYTES) return refuse('too-large');
  let bytes: Buffer;
  try {
    bytes = await gitBytes(repoDir, ['cat-file', 'blob', sha!], MAX_SEND_BYTES + 1);
  } catch {
    return { ok: false, error: 'not-found' };
  }
  const s = sendable(path, bytes);
  return s.ok ? { ok: true, blobSha: sha!, lines: s.lines } : s;
}

/** An attribute value: the path is the repo's, so `"`, `<`, `>` and `&` can't end the tag. */
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * One file as the agent reads it (§9): fenced, every line numbered (`  12| …`), so no line of the file
 * can open or close a fence. `ranges` (a change) are listed in the tag.
 */
export function fenceFile(f: { path: string; lines: readonly string[]; ranges?: readonly LineRange[] }): string {
  const width = Math.max(4, String(f.lines.length).length);
  const changed = f.ranges ? ` changed="${f.ranges.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(',')}"` : '';
  const body = f.lines.map((l, i) => `${String(i + 1).padStart(width)}| ${l}`).join('\n');
  return `<file path="${attr(f.path)}" lines="${f.lines.length}"${changed}>\n${body}\n</file>`;
}

/** A file the bridge is sending: the inputs' shape. */
export interface SendFile { fileId: FileId; path: string; lines: readonly string[]; ranges?: readonly LineRange[] }
