// "This question is wrong" (#203, U4a; docs/contracts/agent-bridge.md §3): the questions flagged per file
// version, in `.git/commet/quiz-flags.json` as `{ [blobSha]: questionHash[] }` (hashes of the prompt only,
// never its text), canonical JSON, mode 0600, written atomically under `quiz-flags.lock`. A flagged
// question isn't asked again for that version. A damaged or symlinked file is refused (exit 5), never reset.
import { join } from 'node:path';
import { canonicalJson, byCodepoint } from '../core/canonical-json.js';
import { CommetError, EXIT } from '../core/errors.js';
import { readStateBytes, writeAtomic } from './io.js';
import { withLock } from './lock.js';

export const QUIZ_FLAGS_FILE = 'quiz-flags.json';
const LOCK_FILE = 'quiz-flags.lock';
const LOCK_TRIES = 100;
const LOCK_WAIT_MS = 20;

const BLOB = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const HASH = /^[0-9a-f]{64}$/;

export type QuizFlags = Record<string, string[]>;

const damaged = (why: string) => new CommetError(`state error: .git/commet/${QUIZ_FLAGS_FILE} is unreadable (${why}); move it aside to start over`, EXIT.state);

/** Every flag, or none when there is no file yet. */
export async function readQuizFlags(dir: string): Promise<QuizFlags> {
  const text = (await readStateBytes(dir, QUIZ_FLAGS_FILE))?.toString('utf8') ?? null;
  if (text === null) return {};
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    throw damaged('not JSON');
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw damaged('not an object');
  const out: QuizFlags = {};
  for (const [blob, hashes] of Object.entries(v)) {
    if (!BLOB.test(blob) || !Array.isArray(hashes) || !hashes.every((h) => typeof h === 'string' && HASH.test(h))) throw damaged('an entry is malformed');
    out[blob] = hashes as string[];
  }
  return out;
}

/** The question hashes flagged for one file version. */
export const flaggedFor = async (dir: string, blobSha: string): Promise<string[]> => (await readQuizFlags(dir))[blobSha] ?? [];

/** Records one flag (idempotent). */
export async function addQuizFlag(dir: string, blobSha: string, hash: string): Promise<void> {
  if (!BLOB.test(blobSha) || !HASH.test(hash)) throw new Error('not a blob id and a question hash');
  const done = await withLock(join(dir, LOCK_FILE), async () => {
    const flags = await readQuizFlags(dir);
    const list = flags[blobSha] ?? [];
    if (list.includes(hash)) return;
    flags[blobSha] = [...list, hash].sort(byCodepoint);
    writeAtomic(join(dir, QUIZ_FLAGS_FILE), canonicalJson(flags));
  }, LOCK_TRIES, LOCK_WAIT_MS);
  if (!done) throw new CommetError(`state error: another commet is writing ${QUIZ_FLAGS_FILE} (if none is running, delete .git/commet/${LOCK_FILE}.*)`, EXIT.state);
}
