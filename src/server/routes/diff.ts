// #75: reviewing from the view, `GET /api/unseen` and `GET /api/diff`. Diffs come from local git on demand
// and are never stored (src/state/diff.ts).
import { API, STAR_HOME, type DiffQuery, type DiffResult, type UnseenQuery, type UnseenResult } from '../../core/contract/api.js';
import { isSha } from '../../core/sha.js';
import type { DirId, FileId } from '../../core/snapshot/types.js';
import { readDiff, readUnseen } from '../../state/diff.js';
import { DIR_ID, exactQuery, FILE_ID } from '../guard.js';
import { notWired, readStatus, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

/** At most this many diffs run at once (#75); past it, 503. */
const MAX_DIFFS = 4;
/** One diff gets this long before git is stopped and the answer is 503. */
export const DIFF_TIMEOUT_MS = 10_000;

export interface DiffOptions {
  /** #75: a planet's or the star's fogged files. Without it, `GET /api/unseen` answers 501. */
  unseen?: (q: UnseenQuery) => Promise<UnseenResult>;
  /**
   * #75: one file's unseen diff. Without it, `GET /api/diff` answers 501. `signal` aborts when the
   * client goes away or DIFF_TIMEOUT_MS passes, and must stop git.
   */
  diff?: (q: DiffQuery, signal: AbortSignal) => Promise<DiffResult>;
  /** Test seam: how long one diff may take (default DIFF_TIMEOUT_MS). */
  diffTimeoutMs?: number;
}

/** `GET /api/diff` parameters (#75): a file id and the head the view shows. Null for anything else. */
export function parseDiffQuery(target: string): DiffQuery | null {
  const q = exactQuery(target, ['fileId', 'at']);
  return q && FILE_ID.test(q.fileId) && isSha(q.at) ? { fileId: q.fileId as FileId, at: q.at } : null;
}

/** `GET /api/unseen` parameters (#75): a planet's DirId or `star`, and the head the view shows. */
export function parseUnseenQuery(target: string): UnseenQuery | null {
  const q = exactQuery(target, ['home', 'at']);
  if (!q || !isSha(q.at)) return null;
  if (q.home === STAR_HOME) return { home: null, at: q.at };
  return DIR_ID.test(q.home) ? { home: q.home as DirId, at: q.at } : null;
}

export const diff: Feature<DiffOptions> = {
  routes: (o) => {
    let diffs = 0;
    return [
      route({
        method: 'GET', path: API.unseen,
        query: { parse: parseUnseenQuery, refused: 'expected exactly home=<planet id>|star and at=<full commit id>' },
        handle: async (_req, res, q) => {
          if (!o.unseen) return notWired(res);
          const r = await o.unseen(q);
          sendJson(res, readStatus(r), r);
        },
      }),
      route({
        method: 'GET', path: API.diff,
        query: { parse: parseDiffQuery, refused: 'expected exactly fileId=<file id> and at=<full commit id>' },
        handle: async (_req, res, q) => {
          if (!o.diff) return notWired(res);
          if (diffs >= MAX_DIFFS) return sendJson(res, 503, { ok: false, error: 'too many diffs at once; try again' });
          diffs++;
          const abort = new AbortController();
          const timer = setTimeout(() => abort.abort(new Error('diff timed out')), o.diffTimeoutMs ?? DIFF_TIMEOUT_MS);
          // The client went away before the answer: stop git.
          const gone = () => abort.abort(new Error('client went away'));
          res.on('close', gone);
          try {
            const r = await o.diff(q, abort.signal);
            sendJson(res, readStatus(r), r);
          } catch (e) {
            if (!abort.signal.aborted) throw e;
            if (!res.destroyed) sendJson(res, 503, { ok: false, error: 'the diff took too long' });
          } finally {
            diffs--;
            clearTimeout(timer);
            res.off('close', gone);
          }
        },
      }),
    ];
  },
  wire: ({ repoDir }) => ({ unseen: (q) => readUnseen(repoDir, q), diff: (q, signal) => readDiff(repoDir, q, signal) }),
};
