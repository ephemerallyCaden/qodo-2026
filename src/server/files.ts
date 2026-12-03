// File access for `commet open`: the built bundle (an allowlist: no listing, no traversal, no
// symlinks). Bundle files and the state files under `.git/commet/` are both read through src/state/io.ts's
// one checked reader (Rules 2 and 10, #54).
import { readdir, realpath } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEB_DIST } from '../core/contract/api.js';
import { CommetError, EXIT } from '../core/errors.js';
import { readChecked } from '../state/io.js';

/** `dist/web` of this package. src/server and dist/server both sit two levels below the package root. */
export function packageWebRoot(): string {
  return join(fileURLToPath(new URL('../../', import.meta.url)), WEB_DIST);
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
};

export function contentType(file: string): string {
  return TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
}

/** Largest file the server reads into memory (a state file or a bundle file). */
export const MAX_FILE_BYTES = 256 * 1024 * 1024;

/** Most files a bundle may hold; a wrong root (a home directory, say) stops here instead of walking it all. */
const MAX_BUNDLE_FILES = 10_000;

/**
 * The allowlist of servable files: request path (`/assets/app.js`) → absolute path, walked once
 * under the real root. Only regular files are listed; symlinks, dotfiles and dot-directories are
 * skipped, and a directory is never itself a key, so nothing is ever listed. Requests are looked up
 * here and never joined onto the filesystem (system design §9). Null when the root is missing.
 */
export async function loadBundle(root: string): Promise<Map<string, string> | null> {
  let realRoot: string;
  try {
    realRoot = await realpath(root);
  } catch {
    return null;
  }
  const files = new Map<string, string>();
  const walk = async (dir: string, prefix: string): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      if (e.isDirectory()) await walk(join(dir, e.name), `${prefix}/${e.name}`);
      else if (e.isFile()) {
        if (files.size >= MAX_BUNDLE_FILES) throw new CommetError(`the web bundle has more than ${MAX_BUNDLE_FILES} files`, EXIT.internal);
        files.set(`${prefix}/${e.name}`, join(dir, e.name));
      }
    }
  };
  await walk(realRoot, '');
  return files;
}

/** The allowlist key a request path names (`/` is `/index.html`), or null for malformed percent-encoding. */
export function bundleKey(pathname: string): string | null {
  try {
    const key = decodeURIComponent(pathname);
    return key === '/' ? '/index.html' : key;
  } catch {
    return null;
  }
}

/**
 * One allowlisted file, re-checked at read time by `readChecked` (`file` is canonical: the walk starts from
 * a real path): a file swapped since startup for a symlink, a directory or a FIFO (never waited on), or one
 * grown past MAX_FILE_BYTES, reads as null, a 404, as does any read error.
 */
export function readBundleFile(file: string): Promise<Buffer | null> {
  return readChecked(file, MAX_FILE_BYTES).then((r) => (typeof r === 'object' && r !== null ? r.bytes : null), () => null);
}

/** The state files the server reads, all written by `commet scan`. */
export const STATE_FILES = { snapshot: 'snapshot.json', layout: 'layout.json' } as const;
export const NO_SNAPSHOT = 'no snapshot yet: run `commet scan` first';
