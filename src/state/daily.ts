// Today's mission on disk (#205): the day's pick, kept in `.git/commet/daily.json` (canonical JSON, 0600,
// atomic, symlinks refused, a damaged file a state error, never reset) so passing it leaves it in place and
// says done. A new day, or a new head while it isn't done, picks again.
import { join } from 'node:path';
import { canonicalJson } from '../core/canonical-json.js';
import { DAILY_FILE, type DailyPick, type DailyState, type DailyView } from '../core/contract/daily.js';
import type { BodyMastery, FogView } from '../core/contract/fog.js';
import { DAY, pickDaily, type DailyFile } from '../core/daily.js';
import { CommetError, EXIT } from '../core/errors.js';
import type { DirId, FileId, Sha } from '../core/snapshot/types.js';
import { fileIdOf, fogFrom, type FogBase } from '../core/fog/index.js';
import { gitRunner, tryGit } from '../scan/git.js';
import { withLock } from './lock.js';
import { openFogSource, readChart } from './chart.js';
import { readStateBytes, writeAtomic } from './io.js';

const DAILY_LOCK = 'daily.lock';

const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

async function readDailyState(dir: string): Promise<DailyState | null> {
  const text = (await readStateBytes(dir, DAILY_FILE))?.toString('utf8') ?? null;
  if (text === null) return null;
  let v: unknown;
  try { v = JSON.parse(text); } catch { v = null; }
  const m = isObj(v) ? v['mission'] : null;
  if (!isObj(v) || v['schemaVersion'] !== 'daily-state.1' || typeof v['day'] !== 'string' || !DAY.test(v['day']) || typeof v['head'] !== 'string' || !SHA.test(v['head'])
    || !isObj(m) || typeof m['fileId'] !== 'string' || typeof m['path'] !== 'string' || fileIdOf(m['path']) !== m['fileId'] || (m['home'] !== null && typeof m['home'] !== 'string') || (m['why'] !== 'foggiest' && m['why'] !== 'changed')
    || (v['done'] !== undefined && v['done'] !== true)) {
    throw new CommetError(`state error: .git/commet/${DAILY_FILE} is unreadable; move it aside to start over`, EXIT.state);
  }
  return v as unknown as DailyState;
}

/** GET /api/daily: today's mission at the current head, for the server's local `day`. State errors throw CommetError. */
export async function readDaily(repoDir: string, day: string): Promise<DailyView> {
  if (!DAY.test(day)) throw new Error('not a day');
  const src = await openFogSource(repoDir);
  const fog = fogFrom(src.base, await readChart(src.dir));
  const level = new Map(fog.files.map((f) => [f.fileId, f]));
  const view = (mission: DailyPick | null, done: boolean): DailyView => ({ schemaVersion: 'daily.1', day, head: fog.head, mission, done });
  const write = (st: DailyState) => writeAtomic(join(src.dir, DAILY_FILE), canonicalJson(st));
  return withDailyLock(src.dir, async () => {
    const kept = await readDailyState(src.dir);
    if (kept && kept.day === day) {
      // Done once is done for the day (Qodo d3f136c7), even after its file is deleted (#376).
      if (kept.done === true) return view(kept.mission, true);
      const here = level.has(kept.mission.fileId);
      if (here) {
        // Recorded the first time its file is seen clear.
        if (level.get(kept.mission.fileId)?.state === 'clear') {
          write({ ...kept, done: true });
          return view(kept.mission, true);
        }
        if (kept.head === fog.head) return view(kept.mission, false);
      }
      // A pick made at a newer head than this one (a scan this server hasn't read yet) is kept (Qodo 6e38be61), its
      // file in this scan or not (Qodo b9a2c9ef): one it doesn't have yet shows no mission until that scan is read.
      if (await newer(repoDir, kept.head, fog.head)) return view(here ? kept.mission : null, false);
    }
    const pick = pickDaily(day, fog.head, dailyFiles(src.base, level), masteryOf(fog));
    if (pick) write({ schemaVersion: 'daily-state.1', day, head: fog.head, mission: pick });
    return view(pick, false);
  });
}

/** Whether `stored` is a newer head than `ours`: `ours` is a proper ancestor of it. */
async function newer(repoDir: string, stored: Sha, ours: Sha): Promise<boolean> {
  if (stored === ours) return false;
  return (await tryGit(gitRunner(repoDir), ['merge-base', '--is-ancestor', ours, stored])) !== null;
}

/** daily.json's reads and writes in turn, so a pick read and replaced is never raced by another (Qodo 6e38be61). */
async function withDailyLock<T>(dir: string, fn: () => Promise<T>): Promise<T> {
  const r = await withLock(join(dir, DAILY_LOCK), fn, 100, 20);
  if (!r) throw new CommetError(`state error: another commet is writing ${DAILY_FILE} (if none is running, delete .git/commet/${DAILY_LOCK}.*)`, EXIT.state);
  return r.value;
}

/** Per file, the newest change by someone else (a non-own content touch): what "most recently changed" means (Qodo adf90fc9). */
function dailyFiles(base: FogBase, level: ReadonlyMap<FileId, { state: DailyFile['state'] }>): DailyFile[] {
  return base.files.map((f, i) => {
    const l = level.get(f.id)!;
    let newestSeq: number | null = null;
    if (l.state === 'fogged') for (const t of base.touches[i]!) if (t.content && t.reasons.length > 0 && (newestSeq === null || t.seq > newestSeq)) newestSeq = t.seq;
    return { fileId: f.id, path: f.path, home: base.home.get(f.id) ?? null, state: l.state, newestSeq };
  });
}

/** #210: each body's share understood by weight, and its "start here" order (learningOrder). */
function masteryOf(fog: FogView): Map<DirId | null, { share: number; start: FileId[] }> {
  const body = (b: BodyMastery) => ({ share: b.weight > 0 ? b.clearWeight / b.weight : 0, start: b.start.map((x) => x.fileId) });
  return new Map<DirId | null, { share: number; start: FileId[] }>([
    [null, body(fog.mastery.star)],
    ...fog.mastery.planets.map((p): [DirId, { share: number; start: FileId[] }] => [p.dirId, body(p)]),
  ]);
}
