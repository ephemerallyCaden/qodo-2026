// Records the showcase's teammate summaries from a real agent run (#208, agent bridge §10):
// `npm run demo:record-summaries`. Builds the showcase repo in a temp dir, turns AI on in that throwaway
// repo only, and asks your own agent (the bridge, exactly as `commet open` does) for each teammate's
// summary of the invented repo's diffs. The checked bullets, the model that wrote them and the sha256 of
// the input they answered go to recorded-summaries.json; then `npm run fixture:showcase` bakes them into
// data/. It costs one agent call per teammate (5, haiku by default) and never reads this machine's agent
// logs (the scan's CLAUDE_CONFIG_DIR is the fixture's own). Nothing of a real repo is sent: only the
// showcase's invented code.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setAgentConsent, teammateSummary } from '../../../src/agent/bridge.js';
import { PROMPT_VERSIONS } from '../../../src/core/contract/agent.js';
import { sha256Hex } from '../../../src/core/hash.js';
import type { PersonId } from '../../../src/core/snapshot/types.js';
import { checkedBullets } from '../../../src/core/teammate-summary.js';
import { readCrew } from '../../../src/state/crew.js';
import { stateDir } from '../../../src/state/io.js';
import { summaryInput } from '../../../src/state/teammate-summary.js';
import { realTempDir, removeTempDirs } from '../tmp.js';
import { buildShowcase } from './build.js';
import { RECORDED_SUMMARIES, type RecordedSummaries, type RecordedSummary } from './recorded.js';

try {
  const { repoDir } = await buildShowcase(realTempDir('commet-showcase-record-'), { summaries: false });
  const state = stateDir(join(repoDir, '.git'));
  await setAgentConsent(state, 'granted');
  const crew = await readCrew(repoDir);
  const summaries: Record<PersonId, RecordedSummary> = {};
  for (const m of crew.members) {
    if (m.captain) continue;
    const input = await summaryInput(repoDir, { person: m.person, at: crew.head });
    if ('ok' in input) throw new Error(`${m.person}: no input to summarise (${JSON.stringify(input)})`);
    const got = await teammateSummary(state, input);
    if (!got.ok) throw new Error(`${m.person}: the agent refused (${got.reason}${got.detail ? `: ${got.detail}` : ''})`);
    const { bullets, dropped } = checkedBullets(got.bullets, input.rendered);
    if (bullets.length === 0) throw new Error(`${m.person}: every bullet named something not in the input; run it again`);
    summaries[m.person] = { renderedSha256: sha256Hex(input.rendered), model: got.model, bullets };
    process.stdout.write(`${m.person}: ${bullets.length} bullets${dropped ? ` (${dropped} dropped)` : ''}, ${got.model}\n`);
  }
  const out: RecordedSummaries = { schemaVersion: 'recorded-summaries.1', promptVersion: PROMPT_VERSIONS.summary, summaries };
  writeFileSync(RECORDED_SUMMARIES, `${JSON.stringify(out, null, 2)}\n`);
  process.stdout.write(`recorded ${Object.keys(summaries).length} summaries in test/fixtures/showcase/recorded-summaries.json; now run \`npm run fixture:showcase\`\n`);
} finally {
  removeTempDirs();
}
