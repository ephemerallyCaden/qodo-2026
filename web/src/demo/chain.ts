// The demo's call chain (#204, bridge §10): the chain routes answered in the page, from a chain the real bridge
// recorded for a showcase file (DemoChain), served by the same engine the server runs (src/core/chain.ts) and
// labelled "recorded". Nothing is sent anywhere; a whole chain found clears its files for this visit only.
import { answerHop, chainDone, chainResult, hopView, startChain, type ChainState, type Step } from '../../../src/core/chain.js';
import type { AgentHop } from '../../../src/core/contract/agent.js';
import { CHAIN, type ChainAnswerResult, type ChainStartResult, type DemoChain, type Home } from '../../../src/core/contract/chain.js';
import type { FileId, Sha } from '../../../src/core/snapshot/types.js';
import type { ChainClient } from '../data/client.js';
import type { Checked } from '../model/validate.js';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const FILE_ID = /^f_[0-9a-f]{12,64}$/;
const DIR_ID = /^d_[0-9a-f]{12,64}$/;
const SHA = /^[0-9a-f]{40}$/;

/** A recorded chain's shape (the site build checks it holds on its files: web/demo/site.ts). */
export function checkDemoChain(v: unknown): Checked<DemoChain> {
  const e: string[] = [];
  if (!isObj(v) || v['schemaVersion'] !== 'demo-chain.1') return { ok: false, errors: ['a recorded chain is demo-chain.1'] };
  if (typeof v['fileId'] !== 'string' || !FILE_ID.test(v['fileId']) || typeof v['path'] !== 'string' || typeof v['model'] !== 'string') e.push('a recorded chain names its file and model');
  const files = v['files'];
  if (!Array.isArray(files) || files.length < 2 || files.length > CHAIN.maxFiles + 1 || !files.every((f) => isObj(f) && typeof f['fileId'] === 'string' && FILE_ID.test(f['fileId'])
    && typeof f['path'] === 'string' && typeof f['blobSha'] === 'string' && SHA.test(f['blobSha']) && Array.isArray(f['lines']) && f['lines'].every((l) => typeof l === 'string')
    && (f['home'] === 'star' || (typeof f['home'] === 'string' && DIR_ID.test(f['home']))))) e.push('a recorded chain lists the files it was sent');
  const n = Array.isArray(files) ? files.length : 0;
  if (!Array.isArray(v['edges']) || !v['edges'].every((x) => Array.isArray(x) && x.length === 2 && x.every((i) => Number.isInteger(i) && i >= 0 && i < n))) e.push('edges are index pairs');
  if (!isObj(v['chain'])) e.push('a recorded chain has its chain');
  return e.length === 0 ? { ok: true, value: v as unknown as DemoChain } : { ok: false, errors: e };
}

/**
 * A ChainClient over `recorded` (null: no chain from this file). `head` is the dataset's head, `bodyName` a
 * body's name for hints, and `passed` records a pass, after which the client's fog shows the files clear.
 */
export function demoChain(recorded: (fileId: FileId) => Promise<DemoChain | null>, head: () => Promise<Sha>, bodyName: (home: Home) => string,
  passed: (fileIds: FileId[]) => Promise<void>): ChainClient {
  const chains = new Map<string, ChainState>();
  let n = 0;
  return {
    recorded: true,
    async start(body): Promise<ChainStartResult> {
      const at = await head();
      if (body.at !== at) return { ok: false, error: 'unknown-head', head: at };
      const rec = await recorded(body.fileId);
      if (!rec) return { ok: false, error: 'no-chain' };
      const linked = new Set(rec.edges.map(([a, b]) => `${rec.files[a]!.fileId}\0${rec.files[b]!.fileId}`));
      const stepOf = (h: AgentHop, prev: FileId | null): Step => {
        const f = rec.files.find((x) => x.path === h.path)!;
        return { fileId: f.fileId, path: f.path, home: f.home, symbol: h.symbol, why: h.why, imported: prev !== null && linked.has(`${prev}\0${f.fileId}`),
          cite: { startLine: h.startLine, endLine: h.endLine, lines: f.lines.slice(h.startLine - 1, h.endLine) } };
      };
      const first = stepOf(rec.chain.start, null);
      const hops: Step[] = [];
      for (const h of rec.chain.hops) hops.push(stepOf(h, (hops[hops.length - 1] ?? first).fileId));
      const chainId = `demo-chain${++n}`;
      const state = startChain(first, hops);
      chains.set(chainId, state);
      return { ok: true, chainId, at, start: first, hop: hopView(state)!, recorded: true };
    },
    async answer(body): Promise<ChainAnswerResult> {
      const s = chains.get(body.chainId);
      const pending = s && hopView(s);
      if (!s || !pending || pending.hop !== body.hop) return { ok: false, error: 'not-found' };
      const r = answerHop(s, body.target, bodyName)!;
      chains.set(body.chainId, r.state);
      const out = r.correct ? { ok: true as const, correct: true, step: r.step }
        : r.revealed ? { ok: true as const, correct: false, revealed: true as const, step: r.step } : { ok: true as const, correct: false, hint: r.hint };
      if (!chainDone(r.state)) return { ...out, next: hopView(r.state)! };
      chains.delete(body.chainId);
      const done = chainResult(r.state);
      if (done.passed) await passed(done.cleared);
      return { ...out, done };
    },
  };
}
