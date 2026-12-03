// #213: the demo's recorded debrief. The showcase dataset bakes one (DemoDebrief, `npm run demo:record-debrief`),
// checked at build time like the quizzes: of the session its key names, a real one of the dataset (never
// inferred: Rule 6), each file's lines its blob, every question holding on its files and inside their changes
// by the server's own rule. The demo client runs it in the page through the same engine, says "recorded",
// and a pass clears the files a right answer cited, for this visit only.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DemoDebrief, QuestionView } from '../../src/core/contract/quiz.js';
import type { SessionKey } from '../../src/core/snapshot/types.js';
import { dataFile, dataset, datasetProblems } from '../../web/demo/site.js';
import { demoClient } from '../../web/src/demo/client.js';
import { DEMO_DEBRIEF, memorySource, routeKey } from '../../web/src/demo/source.js';
import { tempDir } from '../fixtures/tmp.js';

const d = dataset();
const routes = Object.keys(d.manifest.routes).filter((r) => r.startsWith(`${DEMO_DEBRIEF}?`));
const source = () => memorySource(d.manifest, Object.fromEntries([...new Set(Object.values(d.manifest.routes))].map((f) => [f, dataFile(d, f)])));
const recording = () => JSON.parse(dataFile(d, d.manifest.routes[routes[0]!]!)) as DemoDebrief;

describe("the showcase's recorded debrief", () => {
  it('bakes one, checked like the rest of the dataset', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0]).toBe(routeKey(DEMO_DEBRIEF, recording().session));
    expect(datasetProblems(d)).toEqual([]);
  });

  it("refuses one of another session, of a session the dataset doesn't have, with lines not their blob, or a cite outside the change", () => {
    const route = routes[0]!;
    const rec = recording();
    const dir = tempDir('commet-demo-debrief-');
    const problemsWith = (v: unknown, at = route) => {
      writeFileSync(join(dir, 'x.json'), JSON.stringify(v));
      const kept = Object.fromEntries(Object.entries(d.manifest.routes).filter(([k]) => k !== route));
      return datasetProblems({ ...d, extra: { ...d.extra, 'x.json': join(dir, 'x.json') }, manifest: { ...d.manifest, routes: { ...kept, [at]: 'x.json' } } }).join(' ');
    };
    expect(problemsWith(rec)).toBe('');
    expect(problemsWith({ ...rec, session: 's_00000000000000' })).toMatch(/not this session/);
    expect(problemsWith({ ...rec, session: 's_00000000000000' }, routeKey(DEMO_DEBRIEF, 's_00000000000000'))).toMatch(/no real session/);
    expect(problemsWith({ ...rec, files: rec.files.map((f, i) => (i === 0 ? { ...f, lines: [...f.lines, '// changed'] } : f)) })).toMatch(/not the blob/);
    // every file's change moved to its first line only: a cite elsewhere no longer meets it
    expect(problemsWith({ ...rec, files: rec.files.map((f) => ({ ...f, ranges: [[1, 1]] })) })).toMatch(/doesn't hold on the recorded files and changes/);
  });

  it('runs the debrief in the page: recorded, graded by the engine, and a pass clears the files it asked about', async () => {
    const client = demoClient(source());
    const quiz = client.quiz!;
    const rec = recording();
    const fog = await client.fog();
    const s = await quiz.start({ mode: 'debrief', at: fog.head, session: rec.session });
    if (!s.ok) throw new Error(JSON.stringify(s));
    expect(s).toMatchObject({ mode: 'debrief', recorded: true, files: rec.files.map((f) => ({ fileId: f.fileId, path: f.path })) });
    expect(JSON.stringify(s)).not.toMatch(/"answer"|"cite"|explanation/);
    let q: QuestionView | undefined = s.question;
    let cleared: string[] = [];
    while (q) {
      const p = rec.questions.find((x) => x.prompt === q!.prompt)!;
      if (p.kind === 'point') {
        // the file a point question is answered in comes from the recording, once its debrief started
        const f = await quiz.file(q.fileId!, fog.head);
        expect(f).toMatchObject({ ok: true, path: p.cite.path });
      }
      const a = await quiz.answer({ quizId: s.quizId, questionId: q.questionId, ...(p.kind === 'choice' ? { choice: p.answer! } : { line: p.cite.startLine }) });
      if (!a.ok) throw new Error('refused');
      expect(a.correct).toBe(true);
      if (a.done?.passed) cleared = a.done.cleared;
      q = a.next;
    }
    expect(cleared.length).toBeGreaterThan(0);
    const after = await client.fog();
    for (const id of cleared) expect(after.files.find((f) => f.fileId === id)?.state, id).toBe('clear');
    expect(new Set(cleared).size).toBe(cleared.length);
    expect(cleared.every((id) => rec.files.some((f) => f.fileId === id))).toBe(true);
  });

  it('has missions with only a recorded debrief, no recorded file quiz (Qodo 037a630d)', async () => {
    const quizRoutes = Object.keys(d.manifest.routes).filter((r) => r.startsWith('/api/quiz/start?'));
    expect(quizRoutes.length).toBeGreaterThan(0);
    const files = Object.fromEntries([...new Set(Object.values(d.manifest.routes))].map((f) => [f, dataFile(d, f)]));
    const only = memorySource({ ...d.manifest, routes: Object.fromEntries(Object.entries(d.manifest.routes).filter(([r]) => !quizRoutes.includes(r))) }, files);
    const client = demoClient(only);
    expect(client.quiz).toBeDefined();
    const fog = await client.fog();
    expect(await client.quiz!.start({ mode: 'debrief', at: fog.head, session: recording().session })).toMatchObject({ ok: true, mode: 'debrief', recorded: true });
  });

  it('says which files have recordings for a session without one, and refuses another head', async () => {
    const client = demoClient(source());
    const quiz = client.quiz!;
    const fog = await client.fog();
    expect(await quiz.start({ mode: 'debrief', at: fog.head, session: 's_00000000000000' as SessionKey })).toMatchObject({ ok: false, error: 'not-recorded' });
    expect(await quiz.start({ mode: 'debrief', at: 'b'.repeat(40), session: recording().session })).toEqual({ ok: false, error: 'unknown-head', head: fog.head });
  });

  it('keeps the recording to what the server would send: no absolute paths or private text', () => {
    const text = dataFile(d, d.manifest.routes[routes[0]!]!);
    expect(text).not.toMatch(/\/Users\/|\/home\/|@example\.(com|org)/);
  });
});
