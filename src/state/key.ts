import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CommetError, EXIT } from '../core/errors.js';
import { readStateBytesSync } from './io.js';

const KEY_FILE = 'key';
const KEY_BYTES = 32;

/**
 * The saved key in `dir`, or null when there is none: read through the guarded state reader (no link,
 * FIFO or oversized file followed), never written. One that isn't 32 bytes is a state error (exit 5).
 */
function readKey(dir: string): Uint8Array | null {
  const key = readStateBytesSync(dir, KEY_FILE, KEY_BYTES);
  if (key === null) return null;
  if (key.length !== KEY_BYTES) throw new CommetError('state error: .git/commet/key is not a 32-byte key', EXIT.state);
  return new Uint8Array(key);
}

/**
 * The per-repo HMAC key for line hashes: 32 random bytes in `.git/commet/key` (0600). This is
 * the only randomness Commet uses, and it is an input: snapshots never depend on it.
 */
export function loadOrCreateKey(dir: string): Uint8Array {
  try {
    writeFileSync(join(dir, KEY_FILE), randomBytes(KEY_BYTES), { mode: 0o600, flag: 'wx' });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
  }
  const key = readKey(dir);
  if (key === null) throw new CommetError('state error: .git/commet/key was removed as it was written; scan again', EXIT.state);
  return key;
}

/**
 * The key for a run that writes nothing under `.git/commet` (an --out scan, #154): the saved one when
 * there is one, else a key for this run only, never saved. Snapshots don't depend on which.
 */
export function runKey(dir: string): Uint8Array {
  return readKey(dir) ?? new Uint8Array(randomBytes(KEY_BYTES));
}
