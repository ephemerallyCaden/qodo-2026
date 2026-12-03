// The guided start's saved answers (onboarding O2): `<git-common-dir>/commet/start.json`, local to
// this clone like all state, canonical JSON, mode 0600, through the state I/O. It holds
// `{ "start": 1, "hooks": "yes" | "no" }`: whether the agent-hooks question was answered, and how.
// The content roots stay in config.json (#71 C5), whose `{ roots }` shape is unchanged, so every
// version of commet reads it as before. The AI opt-in's consent lives with the agent bridge (#202).
import { join } from 'node:path';
import { canonicalJson } from '../core/canonical-json.js';
import { CommetError, EXIT } from '../core/errors.js';
import { readStateBytes, writeAtomic } from './io.js';

export const START_FILE = 'start.json';
const VERSION = 1;

/** The answer to "install the agent hooks?". */
export type HookAnswer = 'yes' | 'no';

/** What the guided start was told; null: not answered yet. */
export interface StartAnswers { hooks: HookAnswer | null }

const damaged = (why: string) => new CommetError(`state error: .git/commet/${START_FILE} is unreadable (${why}); `
  + 'fix or delete it (the guided start then asks its questions again)', EXIT.state);

/** The saved answers; none when the file is absent. A damaged or symlinked file is refused (exit 5), never reset. */
export async function readStartAnswers(dir: string): Promise<StartAnswers> {
  const text = (await readStateBytes(dir, START_FILE))?.toString('utf8') ?? null;
  if (text === null) return { hooks: null };
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    throw damaged('not JSON');
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw damaged('expected an object');
  const o = v as Record<string, unknown>;
  if (o['start'] !== VERSION) throw damaged(`expected "start": ${VERSION}`);
  const extra = Object.keys(o).find((k) => k !== 'start' && k !== 'hooks');
  if (extra !== undefined) throw damaged(`unexpected key ${JSON.stringify(extra)}`);
  const hooks = o['hooks'];
  if (hooks !== undefined && hooks !== 'yes' && hooks !== 'no') throw damaged('"hooks" must be "yes" or "no"');
  return { hooks: hooks ?? null };
}

/** Saves the answers (atomic, 0600); an unanswered question is left out. */
export function saveStartAnswers(dir: string, a: StartAnswers): void {
  writeAtomic(join(dir, START_FILE), canonicalJson({ start: VERSION, ...(a.hooks ? { hooks: a.hooks } : {}) }));
}
