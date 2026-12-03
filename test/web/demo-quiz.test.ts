// #203: the demo's recorded missions. The showcase dataset bakes its recorded pools (each checked: usable on
// its own lines, of the file its key names, its lines that file's blob); the demo client runs the same
// engine in the page, says "recorded", and a pass clears the file in the client's fog for this visit only.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGENT_API } from '../../src/core/contract/agent.js';
import type { LiveEvent } from '../../src/core/contract/api.js';
import type { DemoChain } from '../../src/core/contract/chain.js';
import { DRILL_API, type DemoDrill } from '../../src/core/contract/drill.js';
import type { DemoQuiz, QuestionView } from '../../src/core/contract/quiz.js';
import { dataFile, dataset, datasetProblems } from '../../web/demo/site.js';
import { demoClient } from '../../web/src/demo/client.js';
import { checkDemoQuiz } from '../../web/src/demo/quiz.js';
import { memorySource, routeKey } from '../../web/src/demo/source.js';
import { tempDir } from '../fixtures/tmp.js';

const d = dataset();
const quizRoutes = Object.keys(d.manifest.routes).filter((r) => r.startsWith(`${AGENT_API.quizStart}?`));
const source = () => memorySource(d.manifest, Object.fromEntries([...new Set(Object.values(d.manifest.routes))].map((f) => [f, dataFile(d, f)])));

describe('the showcase\'s recorded quizzes', () => {
  it('bakes two or three, each checked like the rest of the dataset', () => {
    expect(quizRoutes.length).toBeGreaterThanOrEqual(2);
    expect(quizRoutes.length).toBeLessThanOrEqual(3);
    expect(datasetProblems(d)).toEqual([]);
  });

  it('refuses a recording whose lines aren\'t its blob, or of another file, or whose questions don\'t hold', () => {
    const route = quizRoutes[0]!;
    const rec = JSON.parse(dataFile(d, d.manifest.routes[route]!)) as DemoQuiz;
    const dir = tempDir('commet-demo-quiz-');
    const problemsWith = (v: unknown) => {
      writeFileSync(join(dir, 'x.json'), JSON.stringify(v));
      return datasetProblems({ ...d, extra: { ...d.extra, 'x.json': join(dir, 'x.json') }, manifest: { ...d.manifest, routes: { ...d.manifest.routes, [route]: 'x.json' } } }).join(' ');
    };
    expect(problemsWith(rec)).toBe('');
    expect(problemsWith({ ...rec, lines: rec.lines.map((l, i) => (i === 0 ? `${l} // changed` : l)) })).toMatch(/not the blob/);
    expect(problemsWith({ ...rec, fileId: 'f_000000000000' })).toMatch(/not this file/);
    expect(problemsWith({ ...rec, questions: rec.questions.map((q) => ({ ...q, cite: { ...q.cite, startLine: rec.lines.length + 1, endLine: rec.lines.length + 1 } })) })).toMatch(/citing lines of this file/);
    // Four choices, two the same: the page's shape check passes it, the server's rule (at build time) doesn't.
    expect(problemsWith({ ...rec, questions: rec.questions.map((q) => (q.kind === 'choice' ? { ...q, choices: ['a', 'a', 'b', 'c'] } : q)) })).toMatch(/doesn't hold/);
    expect(checkDemoQuiz({ ...rec, schemaVersion: 'demo-quiz.2' }).ok).toBe(false);
  });

  it('builds a recording of a SHA-256 repo, as the page\'s isSha check takes it, when its ids are its lines\' SHA-256 blob ids (#431 Qodo c1eb5f4c)', () => {
    const sha256Blob = (lines: readonly string[]) => {
      const body = Buffer.from(lines.map((l) => `${l}\n`).join(''), 'utf8');
      return createHash('sha256').update(Buffer.concat([Buffer.from(`blob ${body.length}\0`), body])).digest('hex');
    };
    const dir = tempDir('commet-demo-sha256-');
    const problemsAt = (route: string, v: unknown) => {
      writeFileSync(join(dir, 'x.json'), JSON.stringify(v));
      return datasetProblems({ ...d, extra: { ...d.extra, 'x.json': join(dir, 'x.json') }, manifest: { ...d.manifest, routes: { ...d.manifest.routes, [route]: 'x.json' } } }).join(' ');
    };
    const routeOf = (prefix: string) => Object.keys(d.manifest.routes).find((r) => r.startsWith(`${prefix}?`))!;
    const read = <T>(route: string) => JSON.parse(dataFile(d, d.manifest.routes[route]!)) as T;
    const quiz = read<DemoQuiz>(quizRoutes[0]!), drill = read<DemoDrill>(routeOf(DRILL_API.start)), chain = read<DemoChain>(routeOf(AGENT_API.chainStart));
    const cases: [string, string, unknown, unknown][] = [
      ['quiz', quizRoutes[0]!, { ...quiz, blobSha: sha256Blob(quiz.lines) }, { ...quiz, blobSha: 'c'.repeat(64) }],
      ['drill', routeOf(DRILL_API.start), { ...drill, blobSha: sha256Blob(drill.lines) }, { ...drill, blobSha: 'c'.repeat(64) }],
      ['chain', routeOf(AGENT_API.chainStart), { ...chain, files: chain.files.map((f) => ({ ...f, blobSha: sha256Blob(f.lines) })) },
        { ...chain, files: chain.files.map((f) => ({ ...f, blobSha: 'c'.repeat(64) })) }],
    ];
    for (const [kind, route, good, wrong] of cases) {
      expect(problemsAt(route, good), `${kind}: the page takes it, so the build does`).toBe('');
      expect(problemsAt(route, wrong), `${kind}: a 64-hex id that isn't its lines' blob`).toMatch(/not the blob/);
    }
  });

  it('runs a mission in the page: recorded, graded by the engine, and a pass clears the file for this visit', async () => {
    const client = demoClient(source());
    const quiz = client.quiz!;
    const rec = JSON.parse(dataFile(d, d.manifest.routes[quizRoutes[0]!]!)) as DemoQuiz;
    const fog = await client.fog();
    const events: LiveEvent[] = [];
    client.follow((e) => events.push(e), () => {});
    const s = await quiz.start({ mode: 'file', at: fog.head, fileId: rec.fileId });
    if (!s.ok) throw new Error(JSON.stringify(s));
    expect(s.recorded).toBe(true);
    expect(JSON.stringify(s)).not.toMatch(/"answer"|"cite"|explanation/);
    let q: QuestionView | undefined = s.question;
    let done = false;
    while (q) {
      const p = rec.questions.find((x) => x.prompt === q!.prompt)!;
      const a = await quiz.answer({ quizId: s.quizId, questionId: q.questionId, ...(p.kind === 'choice' ? { choice: p.answer! } : { line: p.cite.startLine }) });
      if (!a.ok) throw new Error('refused');
      expect(a.correct).toBe(true);
      done = a.done?.passed ?? false;
      q = a.next;
    }
    expect(done).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(events).toContainEqual({ type: 'fog', head: fog.head });
    const after = await client.fog();
    expect(after.files.find((f) => f.fileId === rec.fileId)?.state).toBe('clear');
    const sum = (v: typeof fog) => v.planets.reduce((n, p) => n + p.clear, v.star.clear);
    expect(sum(after)).toBe(sum(fog) + 1);
    expect(client.wrote()).toBe(true);
    // A fresh client (a reload) starts from the dataset again.
    expect((await demoClient(source()).fog()).files.find((f) => f.fileId === rec.fileId)?.state).not.toBe('clear');
  });

  it('takes "this question is wrong" after the answer showed, as the server does (Qodo 25f52851)', async () => {
    const client = demoClient(source());
    const rec = JSON.parse(dataFile(d, d.manifest.routes[quizRoutes[0]!]!)) as DemoQuiz;
    const fog = await client.fog();
    const s = await client.quiz!.start({ mode: 'file', at: fog.head, fileId: rec.fileId });
    if (!s.ok) throw new Error('no quiz');
    const p = rec.questions.find((x) => x.prompt === s.question.prompt)!;
    const a = await client.quiz!.answer({ quizId: s.quizId, questionId: s.question.questionId, ...(p.kind === 'choice' ? { choice: (p.answer! + 1) % 4 } : { line: p.cite.endLine + 1 }) });
    if (!a.ok || !a.next) throw new Error('no next');
    const f = await client.quiz!.flag({ quizId: s.quizId, questionId: s.question.questionId });
    expect(f).toEqual({ ok: true, next: { ...a.next, index: 1 } });
  });

  it('withdraws a revealed answer once a quiz, as the server does (Qodo 54377128)', async () => {
    const client = demoClient(source());
    const rec = JSON.parse(dataFile(d, d.manifest.routes[quizRoutes[0]!]!)) as DemoQuiz;
    const fog = await client.fog();
    const s = await client.quiz!.start({ mode: 'file', at: fog.head, fileId: rec.fileId });
    if (!s.ok) throw new Error('no quiz');
    const wrong = (q: QuestionView) => { const p = rec.questions.find((x) => x.prompt === q.prompt)!; return p.kind === 'choice' ? { choice: (p.answer! + 1) % 4 } : { line: p.cite.endLine + 1 }; };
    const a1 = await client.quiz!.answer({ quizId: s.quizId, questionId: s.question.questionId, ...wrong(s.question) });
    if (!a1.ok || !a1.next) throw new Error('no next');
    expect((await client.quiz!.flag({ quizId: s.quizId, questionId: s.question.questionId })).ok).toBe(true);
    const a2 = await client.quiz!.answer({ quizId: s.quizId, questionId: a1.next.questionId, ...wrong(a1.next) });
    if (!a2.ok) throw new Error('refused');
    expect(await client.quiz!.flag({ quizId: s.quizId, questionId: a1.next.questionId })).toEqual({ ok: false, error: 'not-found' });
  });

  it('says which files have recordings, and refuses another head', async () => {
    const client = demoClient(source());
    const fog = await client.fog();
    const other = fog.files.find((f) => !quizRoutes.includes(routeKey(AGENT_API.quizStart, f.fileId)))!;
    const r = await client.quiz!.start({ mode: 'file', at: fog.head, fileId: other.fileId });
    expect(r).toMatchObject({ ok: false, error: 'not-recorded' });
    expect(r.ok === false && r.error === 'not-recorded' ? r.files.length : 0).toBe(quizRoutes.length);
    expect(await client.quiz!.start({ mode: 'file', at: 'b'.repeat(40), fileId: other.fileId })).toEqual({ ok: false, error: 'unknown-head', head: fog.head });
  });

  it('keeps the recordings to what the server would serve: no absolute paths or private text', () => {
    for (const r of quizRoutes) {
      const text = readFileSync(join(d.extra![d.manifest.routes[r]!]!), 'utf8');
      expect(text).not.toMatch(/\/Users\/|\/home\/|[A-Z]:\\\\|AKIA[0-9A-Z]{16}|sk-ant-/);
    }
  });
});

describe('the showcase\'s recorded incident drill (#206)', () => {
  const drillRoute = Object.keys(d.manifest.routes).find((r) => r.startsWith('/api/drill/start?'));

  it('is baked, its bug checked on its own lines, and a tampered one is refused', () => {
    expect(drillRoute).toBeDefined();
    const rec = JSON.parse(dataFile(d, d.manifest.routes[drillRoute!]!)) as DemoDrill;
    const dir = tempDir('commet-demo-drill-');
    const problemsWith = (v: unknown) => {
      writeFileSync(join(dir, 'x.json'), JSON.stringify(v));
      return datasetProblems({ ...d, extra: { ...d.extra, 'x.json': join(dir, 'x.json') }, manifest: { ...d.manifest, routes: { ...d.manifest.routes, [drillRoute!]: 'x.json' } } }).join(' ');
    };
    expect(problemsWith(rec)).toBe('');
    const p = rec.drill.patch;
    expect(problemsWith({ ...rec, drill: { ...rec.drill, bug: { startLine: p.startLine + p.lines.length + 1, endLine: p.startLine + p.lines.length + 1 } } })).toMatch(/doesn't hold/);
    expect(problemsWith({ ...rec, drill: { ...rec.drill, patch: { ...p, lines: rec.lines.slice(p.startLine - 1, p.endLine) } } })).toMatch(/doesn't hold/); // no change
    expect(problemsWith({ ...rec, lines: rec.lines.map((l, i) => (i === 0 ? `${l} //` : l)) })).toMatch(/not the blob/);
  });

  it('runs in the page: recorded, planet then file then line, and a find clears the file for this visit', async () => {
    const client = demoClient(source());
    const rec = JSON.parse(dataFile(d, d.manifest.routes[drillRoute!]!)) as DemoDrill;
    const fog = await client.fog();
    const s = await client.drill!.start({ at: fog.head });
    if (!s.ok) throw new Error(JSON.stringify(s));
    expect(s).toMatchObject({ recorded: true, step: 'planet', symptom: rec.drill.symptom });
    expect(JSON.stringify(s)).not.toContain(rec.path);
    const layout = await client.layout();
    const planet = layout.planets.find((p) => rec.path.startsWith(`${p.path}/`));
    const home = planet ? planet.dirId : 'star';
    expect((await client.drill!.file(s.drillId)).ok).toBe(false); // not before the file step
    // One hint a step, counted once however often it is asked (Qodo d05fca7c).
    expect(await client.drill!.hint({ drillId: s.drillId })).toMatchObject({ ok: true, step: 'planet', hintsUsed: 1 });
    expect(await client.drill!.hint({ drillId: s.drillId })).toMatchObject({ ok: true, step: 'planet', hintsUsed: 1 });
    // The right planet comes with its files, as the baked layout draws them, by path (Qodo 3e8785be).
    const drawn = planet ? [...planet.surface.settlements, ...planet.moons].map((x) => x.fileId) : layout.star.moonlets.map((x) => x.fileId);
    const right = await client.drill!.answer({ drillId: s.drillId, step: 'planet', home });
    expect(right).toMatchObject({ ok: true, correct: true, step: 'file' });
    const files = right.ok ? right.files ?? [] : [];
    expect(files.map((f) => f.fileId)).toContain(rec.fileId);
    expect(files.every((f) => drawn.includes(f.fileId))).toBe(true);
    expect(files.map((f) => f.path)).toEqual(files.map((f) => f.path).sort());
    expect(await client.drill!.answer({ drillId: s.drillId, step: 'file', fileId: rec.fileId })).toEqual({ ok: true, correct: true, step: 'line' });
    const f = await client.drill!.file(s.drillId);
    if (!f.ok) throw new Error('no copy');
    expect(f.lines.slice(rec.drill.patch.startLine - 1, rec.drill.patch.startLine - 1 + rec.drill.patch.lines.length)).toEqual(rec.drill.patch.lines);
    const done = await client.drill!.answer({ drillId: s.drillId, step: 'line', line: rec.drill.bug.startLine });
    expect(done).toMatchObject({ ok: true, correct: true, done: { found: true, cleared: [rec.fileId], lines: rec.lines } }); // the real file after (Qodo d35deaa8)
    expect((await client.fog()).files.find((x) => x.fileId === rec.fileId)?.state).toBe('clear');
  });
});
