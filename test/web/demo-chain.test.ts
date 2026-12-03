// The demo's call chain (#204): the recorded chain, served in the page by the same engine the server runs. A
// whole chain found clears every file on it for the visit (its fog refetched); a partial chain clears nothing;
// another head, an unknown file or a stale hop is refused like the server's.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DemoChain, HopTarget } from '../../src/core/contract/chain.js';
import type { FileId } from '../../src/core/snapshot/types.js';
import { checkDemoChain, demoChain } from '../../web/src/demo/chain.js';

const DIR = join(import.meta.dirname, '../fixtures/showcase/chain');
const REC = JSON.parse(readFileSync(join(DIR, readdirSync(DIR).find((f) => f.endsWith('.json'))!), 'utf8')) as DemoChain;
const HEAD = 'a'.repeat(40);

function client() {
  const cleared: FileId[][] = [];
  const c = demoChain(async (id) => (id === REC.fileId ? REC : null), async () => HEAD, (h) => (h === 'star' ? 'the star' : `planet ${h}`), async (ids) => { cleared.push(ids); });
  return { c, cleared };
}
const homeOf = (path: string) => REC.files.find((f) => f.path === path)!.home;
const fileOf = (path: string) => REC.files.find((f) => f.path === path)!.fileId;

describe('the demo\'s recorded call chain', () => {
  it('is a recorded chain of the showcase file it is keyed by', () => {
    expect(checkDemoChain(REC).ok).toBe(true);
    expect(REC.files[0]!.fileId).toBe(REC.fileId);
    expect(REC.chain.hops.length).toBeGreaterThanOrEqual(2);
  });

  it('found hop by hop by planet, clears the start and every hop for the visit', async () => {
    const { c, cleared } = client();
    const s = await c.start({ at: HEAD, fileId: REC.fileId });
    if (!s.ok) throw new Error('no start');
    expect(s).toMatchObject({ recorded: true, start: { path: REC.path }, hop: { hop: 1, hops: REC.chain.hops.length } });
    let n = 1;
    let last;
    for (const h of REC.chain.hops) {
      const target: HopTarget = homeOf(h.path) === 'star' ? { star: true } : { dirId: homeOf(h.path) as never };
      last = await c.answer({ chainId: s.chainId, hop: n++, target });
      expect(last).toMatchObject({ ok: true, correct: true, step: { path: h.path } });
    }
    expect(last).toMatchObject({ done: { passed: true, found: REC.chain.hops.length } });
    expect(cleared).toEqual([[REC.fileId, ...REC.chain.hops.map((h) => fileOf(h.path))]]);
  });

  it('a partial chain clears nothing; a miss names the planet; another head, file or hop is refused', async () => {
    const { c, cleared } = client();
    expect(await c.start({ at: 'b'.repeat(40), fileId: REC.fileId })).toEqual({ ok: false, error: 'unknown-head', head: HEAD });
    expect(await c.start({ at: HEAD, fileId: 'f_ffffffffffff' })).toEqual({ ok: false, error: 'no-chain' });
    const s = await c.start({ at: HEAD, fileId: REC.fileId });
    if (!s.ok) throw new Error('no start');
    const wrong: HopTarget = { fileId: 'f_ffffffffffff' };
    const miss = await c.answer({ chainId: s.chainId, hop: 1, target: wrong });
    expect(miss).toMatchObject({ ok: true, correct: false });
    expect((miss as { hint: string }).hint).toContain(homeOf(REC.chain.hops[0]!.path) === 'star' ? 'the star' : 'planet d_');
    expect(await c.answer({ chainId: s.chainId, hop: 2, target: wrong })).toEqual({ ok: false, error: 'not-found' });
    for (let n = 1; n <= REC.chain.hops.length; n++) {
      await c.answer({ chainId: s.chainId, hop: n, target: wrong });
      if (n === 1) continue;
      await c.answer({ chainId: s.chainId, hop: n, target: wrong });
    }
    expect(cleared).toEqual([]);
  });
});
