// What may be sent to the agent (docs/contracts/agent-bridge.md §9). Only HEAD blobs, read by argv
// `git`, never the worktree and never a symlink. A file is refused whole, never redacted: anything the
// scan excludes, secret paths and secret content, NUL bytes, non-UTF-8, over 64 KiB or 1,500 lines.
// The bridge re-checks everything it is handed here too, so no caller can send around it.
import { isUtf8 } from 'node:buffer';
import { isSha } from '../core/sha.js';
import type { FileId, Sha } from '../core/snapshot/types.js';
import type { AgentContext, AgentNotFound, LineRange, NotSendable, NotSendableWhy, ReadSendableResult, SendableWhy } from '../core/contract/agent.js';
import { fileId } from '../core/hash.js';
import { pathNameRefusal, secretContent, SEND_LIMITS } from '../core/send-rules.js';
import { exclusionOf } from '../scan/exclusions.js';
import { DIFF_OPTS, gitBytes } from '../scan/git.js';
import { emptyTreeFor } from '../scan/repo.js';

export const MAX_SEND_BYTES = SEND_LIMITS.bytes;
export const MAX_SEND_LINES = SEND_LIMITS.lines;
/** All files of one call together (a debrief sends several), in UTF-8 bytes as each file's own cap. */
export const MAX_SEND_TOTAL = 192 * 1024;
/** A file's share of MAX_SEND_TOTAL: its text's UTF-8 bytes, the measure each file's cap uses too (#331). */
export const sendLength = (lines: readonly string[]): number => Buffer.byteLength(lines.join('\n'), 'utf8');

/**
 * Why a path may never be sent, or null: the rule for every name the agent is shown (src/core/send-rules.ts
 * `pathNameRefusal`: §9's secret names, a key's shape in the name, a character that could forge or spoof a line of
 * the input), then the scan's exclusions. Every file the bridge sends (a quiz's, a debrief's, a drill's) and every
 * path a summary's diff names is checked by it, so no send path has its own copy of the rule (Qodo c65f4aa8).
 */
export function pathRefusal(path: string): NotSendableWhy | null {
  return pathNameRefusal(path) ?? (exclusionOf(path) !== null ? 'excluded' : null);
}

/** Whether text holds a secret §9 names. */
export const hasSecret = secretContent;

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
  // Nothing to ask about: no call is spent on it (Qodo 130b0293).
  if (text.trim() === '') return refuse('empty');
  return { ok: true, text, lines };
}

/** The same check for lines a caller already holds (the bridge's own re-check). */
export const sendableLines = (path: string, lines: readonly string[]): Sendable => sendable(path, Buffer.from(lines.join('\n'), 'utf8'));

/** `<mode> SP <type> SP <sha> SP+ <size> TAB <path>`, NUL-terminated (`ls-tree -z -l`). */
const TREE_ENTRY = /^(\d{6}) (\w+) ([0-9a-f]{40}|[0-9a-f]{64}) +(\d+|-)\t/;

export type HeadBlob = { ok: true; blobSha: Sha; lines: string[] } | NotSendable | AgentNotFound;

/**
 * The file at HEAD as the agent may see it (§9): `git ls-tree` for its mode, blob and size (a symlink
 * is refused, and so is a submodule or anything but a regular blob, and one over the size cap before
 * it's read), then `git cat-file blob` for its bytes. Paths are literal (no pathspec magic). The quiz
 * routes and `GET /api/quiz/file` read files through this.
 */
export async function readSendable(ctx: Pick<AgentContext, 'repoDir'>, path: string, rev = 'HEAD'): Promise<ReadSendableResult> {
  const no = (why: SendableWhy): ReadSendableResult => ({ ok: false, why });
  // Only HEAD or a full commit id reaches git (#203 ab1a9bc7: a quiz reads the version it was asked at).
  if (rev !== 'HEAD' && !isSha(rev)) return no('not-found');
  const byPath = pathRefusal(path);
  if (byPath) return no(byPath);
  let listing: Buffer;
  try {
    listing = await gitBytes(ctx.repoDir, ['--literal-pathspecs', 'ls-tree', '-z', '-l', '--full-tree', rev, '--', path], 1 << 20);
  } catch {
    return no('not-found');
  }
  // Records are NUL-terminated; the one whose path is exactly `path` is the file.
  const entry = listing.toString('utf8').split('\0').map((r) => [r, TREE_ENTRY.exec(r)] as const)
    .find(([r, m]) => m !== null && r.slice(m[0].length) === path)?.[1];
  if (!entry) return no('not-found');
  const [, mode, type, sha, size] = entry;
  if (mode === '120000') return no('symlink');
  if (type !== 'blob' || (mode !== '100644' && mode !== '100755')) return no(type === 'tree' ? 'not-found' : 'excluded');
  if (Number(size) > MAX_SEND_BYTES) return no('too-large');
  // The scan's binary verdict (exclusions.ts `numstat:-`, as headFiles reads it): a file git treats as
  // binary, by an attribute (`binary`, `-diff`) as well as by content, is excluded (Qodo 8c6784ec).
  if (await gitBinary(ctx.repoDir, sha!, path, rev)) return no('excluded');
  let bytes: Buffer;
  try {
    bytes = await gitBytes(ctx.repoDir, ['cat-file', 'blob', sha!], MAX_SEND_BYTES + 1);
  } catch {
    return no('not-found');
  }
  const s = sendable(path, bytes);
  return s.ok ? { ok: true, fileId: fileId(path), path, blobSha: sha!, lines: s.lines } : no(s.why);
}

/** Whether git's numstat of the file at `rev` against the empty tree says binary (`-`), or can't be read (refused too). */
async function gitBinary(repoDir: string, blobSha: string, path: string, rev: string): Promise<boolean> {
  try {
    const out = await gitBytes(repoDir, ['--literal-pathspecs', 'diff', '--numstat', '-z', ...DIFF_OPTS, emptyTreeFor(blobSha), rev, '--', path], 1 << 20);
    return out.toString('utf8').startsWith('-\t');
  } catch {
    return true;
  }
}

/** readSendable in the route answers' shapes: a symlink is `excluded`, no file `not-found` (404). `rev`: the commit to read it at (default HEAD). */
export async function headBlob(repoDir: string, path: string, rev = 'HEAD'): Promise<HeadBlob> {
  const r = await readSendable({ repoDir }, path, rev);
  if (r.ok) return { ok: true, blobSha: r.blobSha, lines: r.lines };
  if (r.why === 'not-found') return { ok: false, error: 'not-found' };
  return refuse(r.why === 'symlink' ? 'excluded' : r.why);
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
