// #206: incident drills (src/server/drill.ts): `POST /api/drill/start|answer|hint` and `GET /api/drill/file`.
// The planted bug lives in this server's memory only.
import { drillPlan } from '../../agent/bridge.js';
import { headBlob } from '../../agent/send.js';
import { STAR_HOME } from '../../core/contract/api.js';
import { DRILL_API, type DrillAnswerBody, type DrillHintBody, type DrillStartBody } from '../../core/contract/drill.js';
import { isSha } from '../../core/sha.js';
import type { DirId, FileId } from '../../core/snapshot/types.js';
import { drillRoutes, type DrillRoutes } from '../drill.js';
import { bodyKeys, DIR_ID, exactQuery, FILE_ID, smallInt } from '../guard.js';
import { notWired, sendJson } from '../http.js';
import { quizStatus } from './quiz.js';
import { route, type Feature } from './route.js';

export interface DrillOptions {
  /** #206: incident drills (src/server/drill.ts). Without it, the /api/drill/* routes answer 501; statuses as the quiz's. */
  drill?: DrillRoutes;
}

/** A drill id as drillRoutes mints them (16 random bytes, base64url). */
const DRILL_ID = /^[A-Za-z0-9_-]{22}$/;
const drillId = (v: unknown): v is string => typeof v === 'string' && DRILL_ID.test(v);

/** POST /api/drill/start (#206): exactly `{at}`. */
export function parseDrillStart(value: unknown): DrillStartBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'at' && typeof o['at'] === 'string' && isSha(o['at']) ? { at: o['at'] } : null;
}

/** POST /api/drill/answer (#206): `{drillId, step}` plus the step's one answer: `home` (a planet id or `star`), `fileId` or `line`; `reveal` alone. */
export function parseDrillAnswer(value: unknown): DrillAnswerBody | null {
  const keys = bodyKeys(value);
  const o = value as Record<string, unknown>;
  if (!drillId(o?.['drillId'])) return null;
  const id = o['drillId'] as string;
  if (keys === 'drillId,home,step' && o['step'] === 'planet' && typeof o['home'] === 'string' && (o['home'] === STAR_HOME || DIR_ID.test(o['home']))) {
    return { drillId: id, step: 'planet', home: o['home'] as DirId | 'star' };
  }
  if (keys === 'drillId,fileId,step' && o['step'] === 'file' && typeof o['fileId'] === 'string' && FILE_ID.test(o['fileId'])) return { drillId: id, step: 'file', fileId: o['fileId'] as FileId };
  if (keys === 'drillId,line,step' && o['step'] === 'line' && smallInt(o['line'], 1_000_000) && o['line'] >= 1) return { drillId: id, step: 'line', line: o['line'] };
  if (keys === 'drillId,step' && o['step'] === 'reveal') return { drillId: id, step: 'reveal' };
  return null;
}

/** POST /api/drill/hint (#206): exactly `{drillId}`. */
export function parseDrillHint(value: unknown): DrillHintBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'drillId' && drillId(o['drillId']) ? { drillId: o['drillId'] as string } : null;
}

/** GET /api/drill/file (#206): exactly `drillId=<id>`. */
export function parseDrillFileQuery(target: string): string | null {
  const q = exactQuery(target, ['drillId']);
  return q && DRILL_ID.test(q.drillId) ? q.drillId : null;
}

type Answer = Promise<{ ok: boolean; error?: string; head?: string | undefined }>;

export const drill: Feature<DrillOptions> = {
  routes: (o) => {
    /** #206: one drill write. The body is checked exactly first; the answers map as the quiz's do. */
    const post = <B>(path: string, parse: (v: unknown) => B | null, run: (d: DrillRoutes, body: B) => Answer) => route({
      method: 'POST', path,
      body: { what: 'drill requests', parse, refused: 'not a drill request' },
      handle: async (_req, res, body) => {
        if (!o.drill) return notWired(res, { ok: false, error: 'drills are not available' });
        const r = await run(o.drill, body);
        sendJson(res, quizStatus(r), r);
      },
    });
    return [
      post(DRILL_API.start, parseDrillStart, (d, b) => d.start(b)),
      post(DRILL_API.answer, parseDrillAnswer, (d, b) => d.answer(b)),
      post(DRILL_API.hint, parseDrillHint, (d, b) => d.hint(b)),
      // #206: the bugged copy, read-only, from server memory.
      route({
        method: 'GET', path: DRILL_API.file,
        query: { parse: parseDrillFileQuery, refused: 'expected exactly drillId=<drill id>' },
        handle: async (_req, res, id) => {
          if (!o.drill) return notWired(res, { ok: false, error: 'drills are not available' });
          const r = await o.drill.file(id);
          sendJson(res, quizStatus(r), r);
        },
      }),
    ];
  },
  wire: ({ repoDir, stateDir }) => ({
    drill: drillRoutes({ repoDir, readFile: (path, at) => headBlob(repoDir, path, at), plan: (input) => drillPlan({ repoDir, stateDir }, input) }),
  }),
};
