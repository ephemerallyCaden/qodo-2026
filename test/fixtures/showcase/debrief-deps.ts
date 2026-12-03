// The quiz routes' dependencies for the debrief recorder (#213, record-debrief.ts), wired as `commet open` wires
// them (src/cli/open.ts): a file is read at the commit the quiz asks for, never the moving HEAD, so a session whose
// newest commit is older than HEAD records the version it debriefs (Qodo 6a0596bc).
import { headBlob } from '../../../src/agent/send.js';
import type { QuizBridge, QuizDeps } from '../../../src/server/quiz.js';

export const recorderDeps = (repoDir: string, stateDir: string, bridge: QuizBridge): QuizDeps =>
  ({ repoDir, stateDir, bridge, readFile: (path, at) => headBlob(repoDir, path, at) });
