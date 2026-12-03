// #334 (Qodo 0d838c83): a failed agent-cache write never discards a paid answer. The cache is a nice-to-have
// (AGENTS.md Rule 8: optional never blocks required): after a billed, checked answer, a write that throws (a
// full disk, a read-only or symlinked folder) still gives the caller the answer, the day's call stays counted
// once, the failure is reported (by its code only, never a path), and asking again is served from memory
// without a second call. A drill plan is never cached, so it never reaches the cache or the memory.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBridge, MAX_UNSAVED, type BridgeDeps } from '../src/agent/bridge.js';
import type { DrillInput, QuizInput } from '../src/core/contract/agent.js';
import { CommetError, EXIT } from '../src/core/errors.js';
import * as state from '../src/state/agent.js';
import { agentHome, fakeExec, SAMPLE_LINES, SAMPLE_PATH } from './fixtures/agent.js';

vi.mock('../src/state/agent.js', async (orig) => {
  const real = await orig<typeof import('../src/state/agent.js')>();
  return { ...real, writeCache: vi.fn(real.writeCache) };
});
const writes = vi.mocked(state.writeCache);

const DAY = '2026-12-02';
const quizInput: QuizInput = { fileId: 'f_0123456789ab', path: SAMPLE_PATH, blobSha: 'a'.repeat(40), lines: SAMPLE_LINES, round: 0, avoid: [] };
const drillInput: DrillInput = { fileId: 'f_0123456789ab', path: SAMPLE_PATH, blobSha: 'a'.repeat(40), lines: SAMPLE_LINES, round: 0 };

async function setup(results: string[]) {
  const { dir, home, cli } = agentHome();
  const fake = fakeExec(results);
  const warned: string[] = [];
  const deps: BridgeDeps = { exec: fake.exec, env: { PATH: '/nonexistent', HOME: home, COMMET_AGENT_CLI: cli }, home, today: () => DAY, warn: (l) => { warned.push(l); } };
  await state.writeAgentConfig(dir, 'granted', {});
  return { bridge: createBridge(deps), dir, fake, warned };
}
const calls = (dir: string) => (JSON.parse(readFileSync(join(dir, 'agent-usage.json'), 'utf8')) as { calls: number }).calls;
/** A write failing as a full disk does: Node's message names the absolute path, which must never be printed. */
const full = (dir: string) => Object.assign(new Error(`ENOSPC: no space left on device, open '${join(dir, 'agent-cache', 'quiz', 'x.json')}'`), { code: 'ENOSPC' });

describe('#334 a failed cache write after a paid answer', () => {
  beforeEach(async () => {
    const real = await vi.importActual<typeof import('../src/state/agent.js')>('../src/state/agent.js');
    writes.mockReset();
    writes.mockImplementation(real.writeCache);
  });

  it('still answers with the checked questions, counts the call once, and says the answer wasn\'t cached (by its code, never a path)', async () => {
    const { bridge, dir, fake, warned } = await setup(['quiz-ok']);
    writes.mockImplementationOnce(() => { throw full(dir); });
    const r = await bridge.quizQuestions(dir, quizInput);
    expect(r).toMatchObject({ ok: true, cached: false });
    expect(r.ok && r.questions.length).toBeGreaterThanOrEqual(3);
    expect(fake.calls).toHaveLength(1);
    expect(calls(dir)).toBe(1);
    expect(warned).toHaveLength(1);
    expect(warned[0]).toContain('ENOSPC');
    expect(warned[0]).not.toContain(dir);
    expect(warned[0]).not.toMatch(/'\//);
  });

  it('serves asking again from memory: no second call, no second count', async () => {
    const { bridge, dir, fake, warned } = await setup(['quiz-ok']);
    writes.mockImplementationOnce(() => { throw new CommetError('state error: .git/commet/agent-cache is not a folder; refusing to write through it', EXIT.state); });
    const first = await bridge.quizQuestions(dir, quizInput);
    const again = await bridge.quizQuestions(dir, quizInput);
    expect(again).toMatchObject({ ok: true, cached: true });
    expect(again.ok && first.ok && again.questions).toEqual(first.ok && first.questions);
    expect(fake.calls).toHaveLength(1);
    expect(calls(dir)).toBe(1);
    expect(warned).toEqual([expect.stringContaining('(state error: .git/commet/agent-cache is not a folder; refusing to write through it)')]);
  });

  it('a report that throws loses nothing either: the answer is still returned and kept (Qodo cb24c4e7)', async () => {
    const { dir, home, cli } = agentHome();
    const fake = fakeExec(['quiz-ok']);
    const bridge = createBridge({ exec: fake.exec, env: { PATH: '/nonexistent', HOME: home, COMMET_AGENT_CLI: cli }, home, today: () => DAY,
      warn: () => { throw new Error('EPIPE: the terminal went away'); } });
    await state.writeAgentConfig(dir, 'granted', {});
    writes.mockImplementationOnce(() => { throw full(dir); });
    expect(await bridge.quizQuestions(dir, quizInput)).toMatchObject({ ok: true, cached: false });
    expect(await bridge.quizQuestions(dir, quizInput)).toMatchObject({ ok: true, cached: true });
    expect(fake.calls).toHaveLength(1);
    expect(calls(dir)).toBe(1);
  });

  it('keeps at most MAX_UNSAVED answers in memory, the oldest given up first', async () => {
    const { bridge, dir, fake, warned } = await setup(['quiz-ok']);
    await state.writeAgentConfig(dir, 'granted', { dailyCap: 500 });
    writes.mockImplementation(() => { throw full(dir); });
    for (let round = 0; round <= MAX_UNSAVED; round++) expect((await bridge.quizQuestions(dir, { ...quizInput, round })).ok).toBe(true);
    expect(fake.calls).toHaveLength(MAX_UNSAVED + 1);
    expect(warned).toHaveLength(MAX_UNSAVED + 1);
    expect(await bridge.quizQuestions(dir, { ...quizInput, round: MAX_UNSAVED })).toMatchObject({ ok: true, cached: true }); // the newest: kept
    expect(fake.calls).toHaveLength(MAX_UNSAVED + 1);
    expect(await bridge.quizQuestions(dir, { ...quizInput, round: 0 })).toMatchObject({ ok: true, cached: false }); // the oldest: given up, asked again
    expect(fake.calls).toHaveLength(MAX_UNSAVED + 2);
  });

  it('reports nothing when the write works, and the disk cache serves the next ask as before', async () => {
    const { bridge, dir, fake, warned } = await setup(['quiz-ok']);
    await bridge.quizQuestions(dir, quizInput);
    expect(writes).toHaveBeenCalledTimes(1);
    expect(warned).toEqual([]);
    expect(await bridge.quizQuestions(dir, quizInput)).toMatchObject({ ok: true, cached: true });
    expect(fake.calls).toHaveLength(1);
  });

  it('never caches a drill plan, on disk or in memory: each drill asks again', async () => {
    const { bridge, dir, fake, warned } = await setup(['drill-ok']);
    writes.mockImplementation(() => { throw full(dir); });
    expect(await bridge.drillPlan(dir, drillInput)).toMatchObject({ ok: true, cached: false });
    expect(await bridge.drillPlan(dir, drillInput)).toMatchObject({ ok: true, cached: false });
    expect(writes).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(2);
    expect(warned).toEqual([]);
  });
});
