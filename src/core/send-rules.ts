// What may reach the user's own agent (agent bridge §9). Pure and isomorphic, shared by every sender: the
// quiz's HEAD blobs and the r1x diffs of summaries and debriefs. A file is refused whole, never redacted:
// one that the scan excludes (the caller asks `exclusionOf`, in src/scan), a secret by its path or its
// content, one that isn't plain UTF-8 text, and (a blob) one too large. Refusals are counted by the caller,
// never silent (Rule 1).
import type { NotSendableWhy } from './contract/agent.js';

/** §9: a blob over either limit is refused as too large. */
export const SEND_LIMITS = { bytes: 64 * 1024, lines: 1500 } as const;

const SECRET_EXT = /\.(?:pem|key|p12|pfx|keystore|jks)$/;
const SECRET_BASE = /^(?:\.env|id_rsa|id_ed25519|credentials)|^secrets\.|^\.(?:npmrc|netrc)$/;
const SECRET_DIRS: ReadonlySet<string> = new Set(['.aws', '.ssh']);

/**
 * A path that names a secret (§9): `.env*`, `*.pem|key|p12|pfx|keystore|jks`, `id_rsa*`, `id_ed25519*`,
 * `.npmrc`, `.netrc`, `credentials*`, `secrets.*`, or anything under a `.aws/` or `.ssh/` folder. Compared
 * lowercased, so `.ENV` or `ID_RSA` is refused too.
 */
export function secretPath(path: string): boolean {
  const segs = path.toLowerCase().split('/');
  const base = segs.at(-1) ?? '';
  return SECRET_EXT.test(base) || SECRET_BASE.test(base) || segs.slice(0, -1).some((s) => SECRET_DIRS.has(s));
}

/** §9's secret shapes: a private key block, AWS, GitHub, Anthropic, Slack and Google keys. */
const SECRET_CONTENT: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /AKIA[0-9A-Z]{16}/,
  /gh[pousr]_[A-Za-z0-9]{36}/,
  /github_pat_/,
  /sk-ant-/,
  /xox[abpr]-/,
  /AIza[0-9A-Za-z_-]{35}/,
];

/** Text holding a secret by its shape (§9). */
export const secretContent = (text: string): boolean => SECRET_CONTENT.some((re) => re.test(text));

/**
 * Text that isn't plain UTF-8: a NUL byte, or U+FFFD, which is what decoding turned a byte that isn't UTF-8
 * into (a file that holds U+FFFD itself is refused too: it can't be told apart).
 */
export const unsendableText = (text: string): boolean => text.includes('\0') || text.includes('\uFFFD');

const utf8Bytes = (text: string): number => new TextEncoder().encode(text).length;
/** Lines as an editor counts them: a final newline ends the last line, it doesn't start another. */
const lineCount = (text: string): number => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0));

/**
 * Why a whole file's text (a HEAD blob) can't be sent, or null when it can. `excluded` is the scan's own
 * verdict (`exclusionOf(path, binary)`); the order is the most specific reason first.
 */
export function blobRefusal(path: string, text: string, excluded: boolean): NotSendableWhy | null {
  if (secretPath(path) || secretContent(text)) return 'secret';
  if (excluded || unsendableText(text)) return 'excluded';
  if (utf8Bytes(text) > SEND_LIMITS.bytes || lineCount(text) > SEND_LIMITS.lines) return 'too-large';
  return null;
}

/**
 * Why one file's diff lines can't be sent, or null (§9 "the same per-file refusals"). A diff isn't refused
 * for its size: the r1x renderer cuts it to its fair share.
 */
export function diffRefusal(path: string, oldPath: string | null, lines: readonly string[], excluded: boolean): NotSendableWhy | null {
  const text = lines.join('\n');
  if (secretPath(path) || (oldPath !== null && secretPath(oldPath)) || secretContent(text)) return 'secret';
  if (excluded || unsendableText(text)) return 'excluded';
  return null;
}
