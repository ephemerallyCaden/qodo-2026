// The showcase's recorded AI answers (#208, agent bridge §10): validated outputs of a real agent run over the
// showcase repo, keyed by person, which build.ts bakes into data/ as the demo's answers. Nothing here runs an
// agent: `npm run demo:record-summaries` (record-summaries.ts) does, once, and writes the file. Each recording
// holds the sha256 of the rendered input it answered, so a change to the repo or the renderer stops the build
// ("re-record") instead of serving a summary of other diffs. A recording made before any real run is a
// placeholder (`renderedSha256: null`, every bullet starting RECORDING_PLACEHOLDER), which the demo build
// refuses to publish.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROMPT_VERSIONS, type SummaryInput, type SummaryOutcome } from '../../../src/core/contract/agent.js';
import { sha256Hex } from '../../../src/core/hash.js';
import type { PersonId } from '../../../src/core/snapshot/types.js';
import type { AskSummary } from '../../../src/state/teammate-summary.js';
import { RECORDING_PLACEHOLDER } from '../../../web/src/demo/source.js';

export const RECORDED_SUMMARIES = join(import.meta.dirname, 'recorded-summaries.json');

export interface RecordedSummary {
  /** sha256 of `SummaryInput.rendered`, or null for a placeholder. */
  renderedSha256: string | null;
  /** The model that wrote it (`modelUsage`'s key), or 'placeholder'. */
  model: string;
  bullets: string[];
}

export interface RecordedSummaries {
  schemaVersion: 'recorded-summaries.1';
  promptVersion: string;
  summaries: Record<PersonId, RecordedSummary>;
}

export function readRecordedSummaries(file = RECORDED_SUMMARIES): RecordedSummaries {
  const v = JSON.parse(readFileSync(file, 'utf8')) as RecordedSummaries;
  if (v.schemaVersion !== 'recorded-summaries.1') throw new Error('recorded summaries: schemaVersion must be "recorded-summaries.1"');
  if (v.promptVersion !== PROMPT_VERSIONS.summary) throw new Error(`recorded summaries: recorded with ${v.promptVersion}, the prompt is now ${PROMPT_VERSIONS.summary}; re-record`);
  for (const [person, r] of Object.entries(v.summaries)) {
    const marked = r.bullets.filter((b) => b.startsWith(RECORDING_PLACEHOLDER)).length;
    if (marked !== (r.renderedSha256 === null ? r.bullets.length : 0)) throw new Error(`recorded summaries: ${person}'s bullets must all be placeholders (no input hash) or none`);
  }
  return v;
}

/**
 * The bridge's stand-in for the showcase build: the recording of each person, refused when it answered other
 * input than the build renders now. Never counts, caches or spawns anything.
 */
export function recordedAsk(rec: RecordedSummaries): AskSummary {
  return async (input: SummaryInput): Promise<SummaryOutcome> => {
    const r = rec.summaries[input.person];
    if (!r) throw new Error(`recorded summaries: none for ${input.person}; run \`npm run demo:record-summaries\``);
    if (r.renderedSha256 !== null && r.renderedSha256 !== sha256Hex(input.rendered)) {
      throw new Error(`recorded summaries: ${input.person}'s was recorded from other diffs; run \`npm run demo:record-summaries\``);
    }
    return { ok: true, bullets: r.bullets, range: input.range, cached: false, model: r.model };
  };
}
