// Today's mission on disk (#205): the day's pick, kept in `.git/commet/daily.json` (canonical JSON, 0600,
// atomic, symlinks refused, a damaged file a state error, never reset) so passing it leaves it in place and
// says done. A new day, or a new head while it isn't done, picks again.
import { join } from 'node:path';
import { canonicalJson } from '../core/canonical-json.js';
import { DAILY_FILE, type DailyPick, type DailyState, type DailyView } from '../core/contract/daily.js';
import { DAY, pickDaily, type DailyFile } from '../core/daily.js';
import { CommetError, EXIT } from '../core/errors.js';
import type { DirId, FileId } from '../core/snapshot/types.js';
import { fogFrom } from '../core/fog/index.js';
import { openFogSource, readChart } from './chart.js';
import { readStateBytes, writeAtomic } from './io.js';

const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

async function readDailyState(dir: string): Promise<DailyState | null> {
  const text = (await readStateBytes(dir, DAILY_FILE))?.toString('utf8') ?? null;
  if (text === null) return null;
  let v: unknown;
  try { v = JSON.parse(text); } catch { v = null; }
  const m = isObj(v) ? v['mission'] : null;
  if (!isObj(v) || v['schemaVersion'] !== 'daily-state.1' || typeof v['day'] !== 'string' || !DAY.test(v['day']) || typeof v['head'] !== 'string' || !SHA.test(v['head'])
    || !isObj(m) || typeof m['fileId'] !== 'string' || typeof m['path'] !== 'string' || (m['home'] !== null && typeof m['home'] !== 'string') || (m['why'] !== 'foggiest' && m['why'] !== 'changed')) {
    throw new CommetError(`state error: .git/commet/${DAILY_FILE} is unreadable; move it aside to start over`, EXIT.state);
  }
  return v as unknown as DailyState;
}

/** #210's mastery per body, when the fog view carries it: its share understood by weight and its "start here" order. */
type WithMastery = { mastery?: { star: Body; planets: Body[] } };
type Body = { weight: number; clearWeight: number; start: { fileId: FileId }[] };

/** GET /api/daily: today's mission at the current head, for the server's local `day`. State errors throw CommetError. */
export async function readDaily(repoDir: string, day: string): Promise<DailyView> {
  if (!DAY.test(day)) throw new Error('not a day');
  const src = await openFogSource(repoDir);
  const fog = fogFrom(src.base, await readChart(src.dir));
  const level = new Map(fog.files.map((f) => [f.fileId, f]));
  const view = (mission: DailyPick | null): DailyView => ({ schemaVersion: 'daily.1', day, head: fog.head, mission, done: mission !== null && level.get(mission.fileId)?.state === 'clear' });
  const kept = await readDailyState(src.dir);
  if (kept && kept.day === day && level.has(kept.mission.fileId)) {
    const v = view(kept.mission);
    if (kept.head === fog.head || v.done) return v;
  }
  const files: DailyFile[] = src.base.files.map((f) => {
    const l = level.get(f.id)!;
    return { fileId: f.id, path: f.path, home: src.base.home.get(f.id) ?? null, state: l.state, sinceSeq: l.since === null ? null : src.base.seqOf.get(l.since) ?? null };
  });
  const m = (fog as WithMastery).mastery;
  const mastery = m ? new Map<DirId | null, { share: number; start: FileId[] }>([
    [null, { share: m.star.weight > 0 ? m.star.clearWeight / m.star.weight : 0, start: m.star.start.map((s) => s.fileId) }],
    ...fog.planets.map((p, i): [DirId, { share: number; start: FileId[] }] => {
      const b = m.planets[i]!;
      return [p.dirId, { share: b.weight > 0 ? b.clearWeight / b.weight : 0, start: b.start.map((s) => s.fileId) }];
    }),
  ]) : undefined;
  const pick = pickDaily(day, fog.head, files, mastery);
  if (pick) writeAtomic(join(src.dir, DAILY_FILE), canonicalJson({ schemaVersion: 'daily-state.1', day, head: fog.head, mission: pick } satisfies DailyState));
  return view(pick);
}
