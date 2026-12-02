// Records the demo's call chain (#204, bridge §10): `npm run demo:record-chain -- --yes [<path>]`. Builds the
// showcase repo in a temp dir, turns AI missions on in that repo's own state only, and asks the real bridge
// (your own agent CLI, `claude -p --safe-mode`, no tools) for a chain from the file through its import
// neighbourhood, exactly as `commet open` would: the files at HEAD through the send filter, the answer
// re-checked. The checked chain, with the files it was sent, goes to
// test/fixtures/showcase/chain/showcase.chain.<fileId>.json (DemoChain), which the demo bakes in. One agent call
// (about $0.002 on Haiku); without `--yes` it says what it would send and stops, spending nothing.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chainHops, setAgentConsent } from '../../../src/agent/bridge.js';
import { headBlob } from '../../../src/agent/send.js';
import { chainProblem } from '../../../src/core/agent-check.js';
import type { DemoChain, Home } from '../../../src/core/contract/chain.js';
import { CHAIN } from '../../../src/core/contract/chain.js';
import { fileIdOf } from '../../../src/core/fog/index.js';
import { openFogSource } from '../../../src/state/chart.js';
import { chainNeighbourhood } from '../../../src/server/quiz.js';
import { stateDir } from '../../../src/state/io.js';
import { realTempDir, removeTempDirs } from '../tmp.js';
import { buildShowcase } from './build.js';

/** The file the demo's chain starts from: the ui planet's home page, which imports across three planets and has a baked diff. */
export const RECORDED_CHAIN = 'src/ui/pages/home.ts';
export const CHAIN_DIR = join(import.meta.dirname, 'chain');

const args = process.argv.slice(2);
const yes = args.includes('--yes');
const path = args.find((a) => a !== '--yes') ?? RECORDED_CHAIN;
try {
  const { repoDir } = await buildShowcase(realTempDir('commet-record-chain-'));
  const dir = stateDir(join(repoDir, '.git'));
  const src = await openFogSource(repoDir);
  const byId = new Map(src.base.files.map((f) => [f.id, f]));
  const start = byId.get(fileIdOf(path));
  if (!start) throw new Error(`${path} is not a file of the showcase`);
  const edges = src.base.snapshot.imports?.edges ?? [];
  const files: DemoChain['files'] = [];
  for (const f of [start, ...chainNeighbourhood(edges, start.id).map((id) => byId.get(id)!)]) {
    if (files.length > CHAIN.maxFiles) break;
    const blob = await headBlob(repoDir, f.path);
    if (blob.ok) files.push({ fileId: f.id, path: f.path, blobSha: blob.blobSha, lines: blob.lines, home: (src.base.home.get(f.id) ?? 'star') as Home });
    else if (f === start) throw new Error(`${path} can't be sent (${blob.error === 'not-sendable' ? blob.why : blob.error})`);
  }
  const index = new Map(files.map((f, i) => [f.fileId, i]));
  const pairs = edges.filter((e) => index.has(e.from) && index.has(e.to)).map((e): [number, number] => [index.get(e.from)!, index.get(e.to)!]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  process.stdout.write(`a chain from ${path} through ${files.length - 1} files: ${files.slice(1).map((f) => f.path).join(', ')}\n`);
  if (!yes) {
    process.stdout.write('not recorded: this sends those files to your own agent CLI (one call). Run it again with --yes to record.\n');
    process.exitCode = 2;
  } else {
    await setAgentConsent(dir, 'granted'); // this temp repo's own agent.json; nothing of yours changes
    const r = await chainHops({ repoDir, stateDir: dir }, { files: files.map((f) => ({ fileId: f.fileId, path: f.path, blobSha: f.blobSha, lines: f.lines })), edges: pairs });
    if (!r.ok) throw new Error(`${path}: the agent call failed (${r.reason}${r.detail ? `: ${r.detail}` : ''})`);
    // The bridge checked it already; checked once more here, so a recording can't hold what the server would refuse.
    const problem = chainProblem(r.chain, files);
    if (problem) throw new Error(`${path}: the chain doesn't hold (${problem})`);
    const rec: DemoChain = { schemaVersion: 'demo-chain.1', fileId: start.id, path, files, edges: pairs, model: r.model, chain: r.chain };
    mkdirSync(CHAIN_DIR, { recursive: true });
    writeFileSync(join(CHAIN_DIR, `showcase.chain.${start.id}.json`), `${JSON.stringify(rec, null, 2)}\n`);
    process.stdout.write(`recorded a chain of ${r.chain.hops.length} hops from ${path} (${r.model}${r.cached ? ', cached' : ''}): ${[r.chain.start, ...r.chain.hops].map((h) => h.path).join(' → ')}\n`);
  }
} finally {
  removeTempDirs();
}
