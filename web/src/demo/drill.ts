// The demo's incident drill (#206, bridge §10): the drill routes answered in the page from one recorded
// bug the real bridge planted in a showcase file (DemoDrill), labelled "recorded". The bugged copy is
// derived here and never stored; a find clears the file for this visit only (the demo client's fog).
import type { DemoDrill, DrillChoice, DrillDone, DrillStep } from '../../../src/core/contract/drill.js';
import type { DirId, FileId, Sha } from '../../../src/core/snapshot/types.js';
import type { DrillClient } from '../data/client.js';
import type { Checked } from '../model/validate.js';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A recorded drill's shape as the page reads it; whether its bug holds on its lines (`checkDrill`), the site build checks. */
export function checkDemoDrill(v: unknown): Checked<DemoDrill> {
  if (!isObj(v) || v['schemaVersion'] !== 'demo-drill.1') return { ok: false, errors: ['a recorded drill must be demo-drill.1'] };
  const d = v['drill'];
  const lines = v['lines'];
  const ok = typeof v['fileId'] === 'string' && /^f_[0-9a-f]{12,64}$/.test(v['fileId']) && typeof v['path'] === 'string' && v['path'].length > 0
    && typeof v['blobSha'] === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(v['blobSha']) && typeof v['model'] === 'string'
    && Array.isArray(lines) && lines.length > 0 && lines.length <= 1500 && lines.every((l) => typeof l === 'string')
    && isObj(d) && typeof d['symptom'] === 'string' && typeof d['error'] === 'string' && typeof d['explanation'] === 'string'
    && Array.isArray(d['hints']) && d['hints'].length === 3 && isObj(d['patch']) && isObj(d['bug']) && Array.isArray(d['patch']['lines'])
    && Number.isInteger(d['patch']['startLine']) && Number.isInteger(d['patch']['endLine']) && (d['patch']['endLine'] as number) <= lines.length
    && Number.isInteger(d['bug']['startLine']) && Number.isInteger(d['bug']['endLine']);
  return ok ? { ok: true, value: v as unknown as DemoDrill } : { ok: false, errors: ['a recorded drill is a file, its lines and a planted bug'] };
}

/** `hinted`: the steps a hint was asked on (one hint a step, counted once, as the server does). */
interface Running { rec: DemoDrill; home: DirId | null; step: DrillStep; hinted: Set<DrillStep> }

/** A DrillClient over the recorded drill; `homeOf` places its file, `filesOn` lists a body's files for the file step, `passed` records a find. */
export function demoDrill(recorded: () => Promise<DemoDrill | null>, homeOf: (fileId: FileId) => Promise<DirId | 'star' | null>,
  filesOn: (home: DirId | null) => Promise<DrillChoice[]>, head: () => Promise<Sha>, passed: (fileId: FileId) => Promise<void>): DrillClient {
  const drills = new Map<string, Running>();
  let n = 0;
  const bugged = (r: DemoDrill) => [...r.lines.slice(0, r.drill.patch.startLine - 1), ...r.drill.patch.lines, ...r.lines.slice(r.drill.patch.endLine)];
  const done = (r: Running, found: boolean): DrillDone => ({
    found, fileId: r.rec.fileId, path: r.rec.path, lines: [...r.rec.lines], bug: { ...r.rec.drill.bug }, explanation: r.rec.drill.explanation, cleared: found ? [r.rec.fileId] : [],
    change: { startLine: r.rec.drill.patch.startLine, before: r.rec.lines.slice(r.rec.drill.patch.startLine - 1, r.rec.drill.patch.endLine), after: [...r.rec.drill.patch.lines] },
  });
  return {
    async start(body) {
      const at = await head();
      if (body.at !== at) return { ok: false, error: 'unknown-head', head: at };
      const rec = await recorded();
      if (!rec) return { ok: false, error: 'no-target' };
      const home = await homeOf(rec.fileId);
      const drillId = `demo${++n}`;
      drills.set(drillId, { rec, home: home === 'star' ? null : home, step: 'planet', hinted: new Set() });
      return { ok: true, drillId, symptom: rec.drill.symptom, error: rec.drill.error, step: 'planet', hintsUsed: 0, recorded: true };
    },
    async answer(body) {
      const r = drills.get(body.drillId);
      if (!r) return { ok: false, error: 'not-found' };
      if (body.step === 'reveal') { drills.delete(body.drillId); return { ok: true, correct: false, step: r.step, done: done(r, false) }; }
      if (body.step !== r.step) return { ok: false, error: 'not-found' };
      const correct = body.step === 'planet' ? (body.home === 'star' ? null : body.home) === r.home
        : body.step === 'file' ? body.fileId === r.rec.fileId
          : body.line >= r.rec.drill.bug.startLine && body.line <= r.rec.drill.bug.endLine;
      if (!correct) return { ok: true, correct, step: r.step };
      if (r.step === 'planet') { r.step = 'file'; return { ok: true, correct, step: 'file', files: await filesOn(r.home) }; }
      if (r.step === 'file') { r.step = 'line'; return { ok: true, correct, step: 'line' }; }
      drills.delete(body.drillId);
      await passed(r.rec.fileId);
      return { ok: true, correct, step: 'line', done: done(r, true) };
    },
    async hint(body) {
      const r = drills.get(body.drillId);
      if (!r) return { ok: false, error: 'not-found' };
      r.hinted.add(r.step);
      return { ok: true, step: r.step, hint: r.rec.drill.hints[['planet', 'file', 'line'].indexOf(r.step)]!, hintsUsed: r.hinted.size };
    },
    async file(drillId) {
      const r = drills.get(drillId);
      if (!r || r.step !== 'line') return { ok: false, error: 'not-found' };
      return { ok: true, fileId: r.rec.fileId, path: r.rec.path, lines: bugged(r.rec) };
    },
  };
}
