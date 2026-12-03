// #304 (Qodo a1f02e4f): "this question is wrong" writes the flag to disk before the quiz moves on (Rule 8), so
// while that write is out the quiz must hold: an answer to the same question can't win the race, or the flag
// would be stored and then refused. Through quizRoutes on a real scanned repo, with the real flag store; the
// write is only delayed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeadBlob } from '../../src/agent/send.js';
import { questionHash } from '../../src/core/agent-check.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import { quizRoutes } from '../../src/server/quiz.js';
import * as agentState from '../../src/state/agent.js';
import { cli } from '../fixtures/cli.js';
import { fakeBridge, poolFor, RIGHT_CHOICE } from '../fixtures/quiz.js';
import { realTempDir } from '../fixtures/tmp.js';

// The real flag store; a test can hold the next write back.
vi.mock('../../src/state/agent.js', async (orig) => {
  const real = await orig<typeof import('../../src/state/agent.js')>();
  return { ...real, addQuizFlag: vi.fn(real.addQuizFlag) };
});
const addFlag = vi.mocked(agentState.addQuizFlag);

const LINES = ['export function main() {', '  const a = 1;', '', '  return a + 1;', '}', '// tail', 'export const b = 2;', 'export const c = 3;'];
const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude-304') };

describe('a flag holds its quiz while the flag is written (Qodo a1f02e4f, #304)', () => {
  const dir = realTempDir('commet-quiz304-');
  const state = join(dir, '.git', 'commet');
  let head = '';
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  const readFile = async (path: string): Promise<HeadBlob> => {
    const lines = execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).split('\n');
    if (lines.at(-1) === '') lines.pop();
    return { ok: true, blobSha: git('rev-parse', `HEAD:${path}`), lines };
  };

  beforeAll(async () => {
    git('init', '-q', '-b', 'main');
    for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
    mkdirSync(dirname(join(dir, 'src/a.ts')), { recursive: true });
    writeFileSync(join(dir, 'src/a.ts'), `${LINES.join('\n')}\n`);
    git('add', '-A');
    execFileSync('git', ['commit', '-q', '-m', 'one'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T09:00:00Z' } });
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);
    head = git('rev-parse', 'HEAD');
  });

  it('refuses an answer to the question while its flag is being written, and the flag stands once written', async () => {
    const quiz = quizRoutes({ repoDir: dir, stateDir: state, bridge: fakeBridge(), readFile });
    const s = await quiz.start({ mode: 'file', at: head, fileId: fileIdOf('src/a.ts') });
    if (!s.ok) throw new Error(JSON.stringify(s));
    const pool = poolFor('src/a.ts', LINES);
    const asked = pool.find((p) => p.prompt === s.question.prompt)!;
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    const real = (await vi.importActual<typeof import('../../src/state/agent.js')>('../../src/state/agent.js')).addQuizFlag;
    addFlag.mockImplementationOnce(async (...a) => { await held; return real(...a); });
    const flagging = quiz.flag({ quizId: s.quizId, questionId: s.question.questionId });
    await vi.waitFor(() => expect(addFlag).toHaveBeenCalledTimes(1)); // the write is out
    // an answer to the same question while it is out is refused: it never wins the race
    const reply = asked.kind === 'choice' ? { choice: RIGHT_CHOICE } : { line: asked.cite.startLine };
    expect(await quiz.answer({ quizId: s.quizId, questionId: s.question.questionId, ...reply })).toEqual({ ok: false, error: 'not-found' });
    // and so is a second flag, before anything else is written
    expect(await quiz.flag({ quizId: s.quizId, questionId: s.question.questionId })).toEqual({ ok: false, error: 'not-found' });
    expect(addFlag).toHaveBeenCalledTimes(1);
    release();
    const f = await flagging;
    expect(f.ok).toBe(true); // the flag that was written is the one that counts
    const blob = git('rev-parse', 'HEAD:src/a.ts');
    expect((await agentState.readQuizFlags(state))[blob]).toEqual([questionHash(asked)]);
  });

  it('a flag whose write fails leaves the quiz where it was, its question still answerable', async () => {
    const quiz = quizRoutes({ repoDir: dir, stateDir: state, bridge: fakeBridge(), readFile });
    const s = await quiz.start({ mode: 'file', at: head, fileId: fileIdOf('src/a.ts') });
    if (!s.ok) throw new Error(JSON.stringify(s));
    addFlag.mockImplementationOnce(async () => { throw new Error('disk full'); });
    await expect(quiz.flag({ quizId: s.quizId, questionId: s.question.questionId })).rejects.toThrow('disk full');
    const asked = poolFor('src/a.ts', LINES).find((p) => p.prompt === s.question.prompt)!;
    const reply = asked.kind === 'choice' ? { choice: RIGHT_CHOICE } : { line: asked.cite.startLine };
    expect(await quiz.answer({ quizId: s.quizId, questionId: s.question.questionId, ...reply })).toMatchObject({ ok: true, correct: true });
  });
});
