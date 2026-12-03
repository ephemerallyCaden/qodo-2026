// Qodo c65f4aa8: a file's name goes to the agent in its `<file path="…">` tag, so a committed name that could
// forge or spoof a line of the input (a newline, a bidi override) or that holds a key's shape is refused by every
// start that sends a file (a quiz, a debrief, a drill), with its §9 reason, before the agent is ever called; and
// the bridge refuses it from any caller too, as it already does for a summary's diff (Qodo PR #286 0901c2ab).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createBridge } from '../src/agent/bridge.js';
import { headBlob, pathRefusal } from '../src/agent/send.js';
import type { NotSendableWhy } from '../src/core/contract/agent.js';
import { fileIdOf } from '../src/core/fog/index.js';
import { sessionKey } from '../src/core/hash.js';
import type { SnapshotV02 } from '../src/core/snapshot/types.js';
import { drillRoutes } from '../src/server/drill.js';
import { quizRoutes } from '../src/server/quiz.js';
import { writeAgentConfig } from '../src/state/agent.js';
import { writeAtomic } from '../src/state/io.js';
import { agentHome, fakeExec, SAMPLE_LINES } from './fixtures/agent.js';
import { cli } from './fixtures/cli.js';
import { createResult, miniClaude, miniRepo, session } from './fixtures/mini.js';

/** A key's shape, built so no literal key sits in the source (as test/agent-send.test.ts does). */
const AKIA = `AKIA${'Q'.repeat(16)}`;
const NAMES: readonly { name: string; path: string; why: NotSendableWhy }[] = [
  { name: 'a newline', path: 'src/zoom\n.ts', why: 'excluded' },
  { name: 'a bidi override', path: 'src/‮st.zoom', why: 'excluded' },
  { name: 'a token-shaped name', path: `src/${AKIA}.ts`, why: 'secret' },
];
const SID = '91919191-9191-4919-8919-919191919191';
const at = (t: string) => `2026-10-10T${t}.000Z`;

/**
 * A repo whose one source file is `path`, written by one agent session of yours, scanned with that session's
 * log; the agent opted in, its CLI a fake that records every call.
 */
async function repoWith(path: string) {
  const repo = miniRepo([{ id: 'c0', at: '2026-10-10T09:00:00Z', path, lines: SAMPLE_LINES }]);
  const s = session(SID, repo.dir);
  const projects = miniClaude({ [SID]: [s.user('u1', at('08:00:00')), s.call('a1', at('08:10:10'), 'Write', { file_path: join(repo.dir, path) }),
    s.result('r1', 'a1', at('08:10:11'), createResult(join(repo.dir, path), SAMPLE_LINES)), s.user('u9', at('08:30:00'))] });
  expect((await cli(['scan', '--no-root'], repo.dir, { ...process.env, CLAUDE_CONFIG_DIR: dirname(projects) })).code).toBe(0);
  const stateDir = join(repo.dir, '.git', 'commet');
  // The session owns the commit that made its file (its own git record, as the scan would match it).
  const snap = JSON.parse(readFileSync(join(stateDir, 'snapshot.json'), 'utf8')) as SnapshotV02;
  snap.sessions.find((x) => x.key === sessionKey('claude-code', SID))!.commits = snap.commits.map((c) => c.sha);
  writeAtomic(join(stateDir, 'snapshot.json'), JSON.stringify(snap));
  await writeAgentConfig(stateDir, 'granted');
  const { home, cli: agentCli } = agentHome();
  const fake = fakeExec(['quiz-ok']);
  const bridge = createBridge({ exec: fake.exec, env: { PATH: '/nonexistent', HOME: home, COMMET_AGENT_CLI: agentCli }, home, today: () => '2026-12-02' });
  const ctx = { repoDir: repo.dir, stateDir };
  const readFile = (p: string, rev: string) => headBlob(repo.dir, p, rev);
  return {
    dir: repo.dir, head: snap.repo.head, fake, bridge, ctx,
    quiz: quizRoutes({ repoDir: repo.dir, stateDir, readFile,
      bridge: { quizQuestions: (i) => bridge.quizQuestions(ctx, i), debriefQuestions: (i) => bridge.debriefQuestions(ctx, i) } }),
    drill: drillRoutes({ repoDir: repo.dir, readFile, plan: (i) => bridge.drillPlan(ctx, i) }),
  };
}

describe('a committed file name that could forge a line of the agent input, or holds a key, is never sent (Qodo c65f4aa8)', () => {
  for (const { name, path, why } of NAMES) {
    it(`${name}: refused as ${why} for a quiz, a debrief and a drill start, with no agent call`, async () => {
      const r = await repoWith(path);
      expect(execFileSync('git', ['ls-tree', '-z', '--name-only', 'HEAD', 'src/'], { cwd: r.dir, encoding: 'utf8' }).split('\0')).toContain(path); // committed as named
      expect(await r.quiz.start({ mode: 'file', at: r.head, fileId: fileIdOf(path) })).toEqual({ ok: false, error: 'not-sendable', why });
      expect(await r.quiz.start({ mode: 'debrief', at: r.head, session: sessionKey('claude-code', SID) })).toEqual({ ok: false, error: 'not-sendable', why });
      expect(await r.drill.start({ at: r.head })).toEqual({ ok: false, error: 'not-sendable', why });
      expect(r.fake.calls).toEqual([]);
    });
  }

  it('the bridge refuses such a name from any caller, the same way for every kind (one rule, one module)', async () => {
    const r = await repoWith('src/zoom.ts');
    const blobSha = 'a'.repeat(40);
    for (const { path, why } of NAMES) {
      expect(pathRefusal(path), path).toBe(why);
      const refused = { ok: false, reason: 'not-sendable', detail: why };
      expect(await r.bridge.quizQuestions(r.ctx, { fileId: fileIdOf(path), path, blobSha, lines: SAMPLE_LINES, round: 0, avoid: [] })).toEqual(refused);
      expect(await r.bridge.debriefQuestions(r.ctx, { sessionKey: sessionKey('claude-code', SID), files: [{ fileId: fileIdOf(path), path, blobSha, lines: SAMPLE_LINES, ranges: [[1, 3]] }] })).toEqual(refused);
      expect(await r.bridge.drillPlan(r.ctx, { fileId: fileIdOf(path), path, blobSha, lines: SAMPLE_LINES, round: 0 })).toEqual(refused);
    }
    // A summary's diff naming one, too (Qodo PR #286 0901c2ab): its header is a line of the input.
    const rendered = (p: string) => `diff --git a/${p} b/${p}\n@@ -1 +1 @@\n-a\n+b\n`;
    for (const { path, why } of NAMES.filter((n) => !n.path.includes('\n'))) {
      expect(await r.bridge.teammateSummary(r.ctx, { person: 'p_0123456789ab', newestSha: blobSha, rendered: rendered(path), range: { from: blobSha, to: blobSha, commits: 1 } }))
        .toMatchObject({ ok: false, reason: 'not-sendable', detail: why });
    }
    expect(r.fake.calls).toEqual([]);
  });
});
