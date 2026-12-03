// #206: the incident drill's bridge kind (docs/contracts/agent-bridge.md §5 "Drill"). `checkDrill` holds a
// planted bug to its file: a small patch of a real range that changes it, a bug range inside what the patch
// put there, plain bounded text and three hints. The bridge plants one through the same consent, cap and
// one-retry path as the other kinds but never caches it (its planted lines stay in memory), from recorded
// responses only (test/fixtures/agent/drill-*.json).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createBridge, type BridgeDeps } from '../src/agent/bridge.js';
import { hasSecret } from '../src/agent/send.js';
import { bugged, checkDrill, DRILL_SCHEMA, MAX_DRILL_SPAN } from '../src/core/agent-check.js';
import type { AgentDrill, DrillInput } from '../src/core/contract/agent.js';
import { writeAgentConfig } from '../src/state/agent.js';
import { agentHome, fakeExec, recording, SAMPLE_LINES, SAMPLE_PATH } from './fixtures/agent.js';

/** A key-shaped canary, built so no literal key sits in the source (as test/agent-send.test.ts does). */
const AKIA = `AKIA${'Q'.repeat(16)}`;
const ok = (recording('drill-ok').result as { structured_output: AgentDrill }).structured_output;
const file = { lines: SAMPLE_LINES };
/** Every file under `dir`, recursively, whose text holds one of `lines` (as written, or JSON-escaped). */
function holding(dir: string, lines: readonly string[]): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return holding(p, lines);
    const t = e.isFile() ? readFileSync(p, 'utf8') : '';
    return lines.some((l) => t.includes(l) || t.includes(JSON.stringify(l).slice(1, -1))) ? [p] : [];
  });
}
const input = (o: Partial<DrillInput> = {}): DrillInput => ({ fileId: 'f_0123456789ab', path: SAMPLE_PATH, blobSha: 'a'.repeat(40), lines: SAMPLE_LINES, round: 0, ...o });

describe('checkDrill', () => {
  it('takes a small patch that changes a real range, with the bug inside it', () => {
    const d = checkDrill(ok, file)!;
    expect(d).toEqual(ok);
    const copy = bugged(SAMPLE_LINES, d);
    expect(copy).toHaveLength(SAMPLE_LINES.length);
    // Differs from HEAD only inside the patched range.
    copy.forEach((l, i) => { if (i + 1 < d.patch.startLine || i + 1 > d.patch.endLine) expect(l).toBe(SAMPLE_LINES[i]); });
    expect(copy[7]).not.toBe(SAMPLE_LINES[7]);
  });

  it('refuses a bug range outside its patch, and a patch past the size limit (the recordings)', () => {
    expect(checkDrill((recording('drill-outside').result as { structured_output: unknown }).structured_output, file)).toBeNull();
    expect(checkDrill((recording('drill-too-big').result as { structured_output: unknown }).structured_output, file)).toBeNull();
  });

  it('refuses every other way a patch can lie about its file', () => {
    const p = (patch: Partial<AgentDrill['patch']>, bug: Partial<AgentDrill['bug']> = {}) => checkDrill({ ...ok, patch: { ...ok.patch, ...patch }, bug: { ...ok.bug, ...bug } }, file);
    expect(p({ startLine: 21, endLine: 22 }, { startLine: 21, endLine: 21 })).toBeNull(); // past the end of the file
    expect(p({ startLine: 0 })).toBeNull();
    expect(p({ endLine: 7 })).toBeNull(); // ends before it starts
    expect(p({ lines: [SAMPLE_LINES[7]!] })).toBeNull(); // changes nothing: no bug
    expect(p({ lines: Array.from({ length: MAX_DRILL_SPAN + 1 }, () => 'x;') }, { endLine: 8 })).toBeNull();
    expect(p({ lines: ['  return z;\u0007'] })).toBeNull(); // a control character
    expect(p({ lines: ['   '] })).toBeNull(); // the bug range holds only blank lines
    expect(p({ lines: [`  const key = "${AKIA}";`] }) === null).toBe(false); // the shape is fine...
    expect(checkDrill({ ...ok, patch: { ...ok.patch, lines: [`  const key = "${AKIA}";`] } }, file, hasSecret)).toBeNull(); // ...but no secret is planted
    expect(checkDrill({ ...ok, hints: ['a', 'b'] }, file)).toBeNull();
    expect(checkDrill({ ...ok, symptom: 'line one\nline two' }, file)).toBeNull();
    expect(checkDrill({ ...ok, extra: 1 }, file)).toBeNull();
    expect(checkDrill({ ...ok, explanation: 'x'.repeat(401) }, file)).toBeNull();
  });

  it('holds the bug to a line the patch changed, never a kept original one (Qodo a6f291b8)', () => {
    const at = (patch: AgentDrill['patch'], bug: AgentDrill['bug']) => checkDrill({ ...ok, patch, bug }, file);
    const kept = SAMPLE_LINES[6]!, broken = ok.patch.lines[0]!;
    // Lines 7–8 replaced by line 7 as it was and a broken line 8: only line 8 is the bug.
    const two = { startLine: 7, endLine: 8, lines: [kept, broken] };
    expect(at(two, { startLine: 7, endLine: 7 })).toBeNull();
    expect(at(two, { startLine: 8, endLine: 8 })).not.toBeNull();
    expect(at(two, { startLine: 7, endLine: 8 })).not.toBeNull(); // a range holding the changed line
    // A line put in after a kept one: the new line, not the kept one.
    const added = { startLine: 8, endLine: 8, lines: [SAMPLE_LINES[7]!, '  z += 1;'] };
    expect(at(added, { startLine: 8, endLine: 8 })).toBeNull();
    expect(at(added, { startLine: 9, endLine: 9 })).not.toBeNull();
    // A kept line moved by a change around it is still kept: lines 7–9 as 7, broken, 9.
    expect(at({ startLine: 7, endLine: 9, lines: [kept, broken, SAMPLE_LINES[8]!] }, { startLine: 9, endLine: 9 })).toBeNull();
    // Only lines taken out: nothing changed is left to point at.
    expect(at({ startLine: 7, endLine: 8, lines: [kept] }, { startLine: 7, endLine: 7 })).toBeNull();
  });

  it('sends a schema that asks for exactly these fields', () => {
    expect([...DRILL_SCHEMA.required].sort()).toEqual(['bug', 'error', 'explanation', 'hints', 'patch', 'symptom']);
    expect(DRILL_SCHEMA.properties.patch.properties.lines.maxItems).toBe(MAX_DRILL_SPAN);
  });
});

describe('the bridge\'s drill kind', () => {
  async function setup(results: string[]) {
    const { dir, home, cli } = agentHome();
    const fake = fakeExec(results);
    const deps: BridgeDeps = { exec: fake.exec, env: { PATH: '/nonexistent', HOME: home, COMMET_AGENT_CLI: cli }, home, today: () => '2026-12-02' };
    await writeAgentConfig(dir, 'granted');
    return { bridge: createBridge(deps), dir, fake };
  }

  it('plants a checked bug with the file fenced on stdin and the drill schema, and never caches it: the planted lines stay in memory (Qodo 60d23a63)', async () => {
    const { bridge, dir, fake } = await setup(['drill-ok']);
    const r = await bridge.drillPlan(dir, input());
    expect(r).toMatchObject({ ok: true, cached: false, drill: ok });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]!.opts.input).toContain(`<file path="${SAMPLE_PATH}"`);
    expect(fake.calls[0]!.args.join(' ')).toContain('"hints"');
    // Nothing under the state dir holds the planted lines: no agent-cache/drill, and no other file names them.
    expect(() => readdirSync(join(dir, 'agent-cache', 'drill'))).toThrow();
    expect(holding(dir, ok.patch.lines)).toEqual([]);
    // Every drill is a fresh call, the same ask too.
    expect(await bridge.drillPlan(dir, input())).toMatchObject({ ok: true, cached: false });
    expect(fake.calls).toHaveLength(2);
    await bridge.drillPlan(dir, input({ round: 1 }));
    expect(fake.calls).toHaveLength(3);
    expect(holding(dir, ok.patch.lines)).toEqual([]);
  });

  it('a bug outside its patch, or a patch too big, gets the one retry, then invalid-output; nothing cached', async () => {
    for (const bad of ['drill-outside', 'drill-too-big']) {
      const { bridge, dir, fake } = await setup([bad]);
      expect(await bridge.drillPlan(dir, input())).toEqual({ ok: false, reason: 'invalid-output', detail: 'the agent gave no usable answer twice' });
      expect(fake.calls).toHaveLength(2);
      expect(() => readdirSync(join(dir, 'agent-cache', 'drill'))).toThrow();
    }
  });

  it('never sends a file that may not be sent, and refuses bad input without a call', async () => {
    const { bridge, dir, fake } = await setup(['drill-ok']);
    expect(await bridge.drillPlan(dir, input({ lines: [`const k = "${AKIA}";`] }))).toMatchObject({ ok: false, reason: 'not-sendable' });
    expect(await bridge.drillPlan(dir, input({ blobSha: 'HEAD' }))).toMatchObject({ ok: false, reason: 'agent-error' });
    expect(await bridge.drillPlan(dir, input({ lines: [] }))).toMatchObject({ ok: false, reason: 'agent-error' });
    expect(fake.calls).toHaveLength(0);
  });
});
