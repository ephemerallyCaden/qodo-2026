// Records the demo's quiz pools (#203, bridge §10): `npm run demo:record-quiz [-- <path>...]`. Builds the
// showcase repo in a temp dir, turns AI missions on in that repo's own state only, and asks the real bridge
// (your own agent CLI, `claude -p --safe-mode`, no tools) for each file's questions, exactly as
// `commet open` would: the file at HEAD through the send filter, the answer re-checked. Each checked pool is
// written to test/fixtures/showcase/quiz/showcase.quiz.<fileId>.json (DemoQuiz), which the demo bakes in.
// It costs one agent call per file (about $0.001 on Haiku). Nothing is recorded but the checked output.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drillPlan, quizQuestions, setAgentConsent } from '../../../src/agent/bridge.js';
import { headBlob } from '../../../src/agent/send.js';
import { checkQuestions } from '../../../src/core/agent-check.js';
import type { DemoDrill } from '../../../src/core/contract/drill.js';
import type { DemoQuiz } from '../../../src/core/contract/quiz.js';
import { fileIdOf } from '../../../src/core/fog/index.js';
import { stateDir } from '../../../src/state/io.js';
import { realTempDir, removeTempDirs } from '../tmp.js';
import { buildShowcase } from './build.js';

/** The files a planet's "start mission" picks in the showcase today (its start-here top, #210), one planet each. */
export const RECORDED = ['src/sync/queue.ts', 'src/billing/invoice.ts', 'src/api/routes/users.ts'] as const;
export const QUIZ_DIR = join(import.meta.dirname, 'quiz');
/** #206: the file the demo's one recorded incident drill plants its bug in. */
export const DRILLED = 'src/billing/tax.ts';

// `--drill <path>` picks the drill's file, and alone records only the drill; the other arguments are the quiz files.
const argv = process.argv.slice(2);
const at = argv.indexOf('--drill');
const drilled = at >= 0 ? argv[at + 1]! : DRILLED;
const rest = at >= 0 ? [...argv.slice(0, at), ...argv.slice(at + 2)] : argv;
const paths = rest.length > 0 ? rest : at >= 0 ? [] : [...RECORDED];
try {
  const { repoDir } = await buildShowcase(realTempDir('commet-record-quiz-'));
  const dir = stateDir(join(repoDir, '.git'));
  await setAgentConsent(dir, 'granted'); // this temp repo's own agent.json; nothing of yours changes
  mkdirSync(QUIZ_DIR, { recursive: true });
  for (const path of paths) {
    const fileId = fileIdOf(path);
    const blob = await headBlob(repoDir, path);
    if (!blob.ok) throw new Error(`${path} can't be sent (${blob.error === 'not-sendable' ? blob.why : blob.error})`);
    const r = await quizQuestions({ repoDir, stateDir: dir }, { fileId, path, blobSha: blob.blobSha, lines: blob.lines, round: 0, avoid: [] });
    if (!r.ok) throw new Error(`${path}: the agent call failed (${r.reason}${r.detail ? `: ${r.detail}` : ''})`);
    // The bridge checked them already; checked once more here, so a recording can't hold what the server would drop.
    const checked = checkQuestions({ questions: r.questions }, [{ path, lines: blob.lines }], { change: false });
    if (checked.retry) throw new Error(`${path}: the pool can't make a quiz (${checked.questions.length} usable)`);
    const rec: DemoQuiz = { schemaVersion: 'demo-quiz.1', fileId, path, blobSha: blob.blobSha, lines: blob.lines, model: r.model, questions: checked.questions };
    writeFileSync(join(QUIZ_DIR, `showcase.quiz.${fileId}.json`), `${JSON.stringify(rec, null, 2)}\n`);
    process.stdout.write(`recorded ${checked.questions.length} questions for ${path} (${r.model}${r.cached ? ', cached' : ''})\n`);
  }
  // #206: one incident drill, its bug checked by the bridge (checkDrill) before it's kept.
  const blob = await headBlob(repoDir, drilled);
  if (!blob.ok) throw new Error(`${drilled} can't be sent (${blob.error === 'not-sendable' ? blob.why : blob.error})`);
  const fileId = fileIdOf(drilled);
  const d = await drillPlan({ repoDir, stateDir: dir }, { fileId, path: drilled, blobSha: blob.blobSha, lines: blob.lines, round: 0 });
  if (!d.ok) throw new Error(`${drilled}: the drill call failed (${d.reason}${d.detail ? `: ${d.detail}` : ''})`);
  const rec: DemoDrill = { schemaVersion: 'demo-drill.1', fileId, path: drilled, blobSha: blob.blobSha, lines: blob.lines, model: d.model, drill: d.drill };
  writeFileSync(join(QUIZ_DIR, `showcase.drill.${fileId}.json`), `${JSON.stringify(rec, null, 2)}\n`);
  process.stdout.write(`recorded a drill in ${drilled}, lines ${d.drill.bug.startLine}-${d.drill.bug.endLine} (${d.model})\n`);
} finally {
  removeTempDirs();
}
