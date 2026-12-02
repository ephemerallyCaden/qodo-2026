// Records the demo's debrief (#213, bridge §10): `npm run demo:record-debrief [-- <session key>]`. Builds the
// showcase repo in a temp dir, turns AI missions on in that repo's own state only, and starts a debrief of one
// agent session exactly as `commet open` would (src/server/quiz.ts: the session's files at HEAD through the
// send filter, their changed ranges since its oldest commit), with the real bridge writing the questions
// (your own agent CLI, `claude -p --safe-mode`, no tools). The checked pool, with the files as they were sent,
// is written to test/fixtures/showcase/quiz/showcase.debrief.<session>.json (DemoDebrief), which the demo bakes
// in. It costs one agent call (two if the first answer can't make a quiz). Nothing is recorded but checked output.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { debriefQuestions, setAgentConsent } from '../../../src/agent/bridge.js';
import { headBlob } from '../../../src/agent/send.js';
import { checkQuestions } from '../../../src/core/agent-check.js';
import type { DebriefInput, QuestionsResult } from '../../../src/core/contract/agent.js';
import type { DemoDebrief } from '../../../src/core/contract/quiz.js';
import { quizRoutes } from '../../../src/server/quiz.js';
import { readDrones } from '../../../src/state/chart.js';
import { stateDir } from '../../../src/state/io.js';
import { realTempDir, removeTempDirs } from '../tmp.js';
import { buildShowcase } from './build.js';

/** Beside the recorded quiz pools (record-quiz.ts, which runs on import, so its constant isn't imported). */
const QUIZ_DIR = join(import.meta.dirname, 'quiz');

try {
  const { repoDir } = await buildShowcase(realTempDir('commet-record-debrief-'));
  const dir = stateDir(join(repoDir, '.git'));
  await setAgentConsent(dir, 'granted'); // this temp repo's own agent.json; nothing of yours changes
  const drones = await readDrones(repoDir);
  // The session the demo offers: the one named, else the newest-ended real one with files at HEAD.
  const wanted = process.argv[2];
  const real = drones.sessions.filter((s) => !s.inferred && s.home !== null).sort((a, b) => (a.endedAt < b.endedAt ? 1 : a.endedAt > b.endedAt ? -1 : a.key < b.key ? -1 : 1));
  const session = wanted ? real.find((s) => s.key === wanted) : real[0];
  if (!session) throw new Error(wanted ? `no real session ${wanted} with files at HEAD in the showcase` : 'the showcase has no real session with files at HEAD');
  // The server's own debrief start, with the bridge's call seen on its way: what was sent, and what came back.
  let sent: DebriefInput | null = null;
  let got: QuestionsResult | null = null;
  const quiz = quizRoutes({
    repoDir, stateDir: dir, readFile: (path) => headBlob(repoDir, path),
    bridge: {
      quizQuestions: () => { throw new Error('a debrief asks for no file quiz'); },
      debriefQuestions: async (input) => { sent = input; got = await debriefQuestions({ repoDir, stateDir: dir }, input); return got; },
    },
  });
  const start = await quiz.start({ mode: 'debrief', at: drones.head, session: session.key });
  const input = sent as DebriefInput | null, answer = got as QuestionsResult | null;
  if (!input || !answer) throw new Error(`the debrief didn't reach the agent: ${JSON.stringify(start)}`);
  if (!answer.ok) throw new Error(`the agent call failed (${answer.reason}${answer.detail ? `: ${answer.detail}` : ''})`);
  // The bridge checked them already; checked once more here, so a recording can't hold what the server would drop.
  const checked = checkQuestions({ questions: answer.questions }, input.files, { change: true });
  if (checked.retry) throw new Error(`the pool can't make a quiz (${checked.questions.length} usable); run it again`);
  const rec: DemoDebrief = { schemaVersion: 'demo-debrief.1', session: session.key, model: answer.model, questions: checked.questions,
    files: input.files.map((f) => ({ fileId: f.fileId, path: f.path, blobSha: f.blobSha, lines: f.lines, ranges: f.ranges })) };
  writeFileSync(join(QUIZ_DIR, `showcase.debrief.${session.key}.json`), `${JSON.stringify(rec, null, 2)}\n`);
  process.stdout.write(`recorded ${checked.questions.length} questions on ${input.files.length} files for ${session.key} (${answer.model}${answer.cached ? ', cached' : ''})\n`);
} finally {
  removeTempDirs();
}
