// What may reach the agent (docs/contracts/agent-bridge.md §9), the §5 re-checks, and the rule that
// only src/agent/exec.ts spawns the agent. The canary plants an AWS key and a .env file and asserts
// neither ever reaches the agent's stdin.
import { readdirSync, readFileSync, symlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createBridge } from '../src/agent/bridge.js';
import { fenceFile, headBlob, pathRefusal, readSendable, sendable } from '../src/agent/send.js';
import { fileId } from '../src/core/hash.js';
import { checkQuestions, checkSummary, citeProblem, pointHits, questionHash } from '../src/core/agent-check.js';
import type { AgentQuestion } from '../src/core/contract/agent.js';
import { writeAgentConfig } from '../src/state/agent.js';
import { agentHome, fakeExec, recording, SAMPLE_LINES, SAMPLE_PATH } from './fixtures/agent.js';
import { gitIn } from './fixtures/build/basic.js';
import { realTempDir } from './fixtures/tmp.js';

const AKIA = `AKIA${'Q'.repeat(16)}`;
const BLOB = 'a'.repeat(40);

describe('send filter (§9)', () => {
  it('refuses secret and excluded paths whole', () => {
    for (const p of ['.env', 'app/.env.local', '.ENV', 'k/server.pem', 'a.key', 'b.p12', 'c.pfx', 'd.keystore', 'e.jks', 'id_rsa', 'home/id_rsa.pub', 'id_ed25519',
      '.npmrc', 'x/.netrc', 'credentials', 'credentials.json', 'secrets.yaml', '.aws/config', 'h/.ssh/known_hosts']) {
      expect(pathRefusal(p), p).toBe('secret');
    }
    for (const p of ['package-lock.json', 'node_modules/x/index.js', 'dist/cli.js', 'web/app.min.js']) expect(pathRefusal(p), p).toBe('excluded');
    for (const p of ['src/env.ts', 'src/keys.ts', 'docs/credentials-guide/README.md', 'src/aws/client.ts']) expect(pathRefusal(p), p).toBeNull();
  });

  it('refuses secret content, NUL, non-UTF-8 and oversize files', () => {
    const ok = (t: string) => sendable('src/a.ts', Buffer.from(t));
    expect(ok('const a = 1;\n')).toMatchObject({ ok: true, lines: ['const a = 1;'] });
    for (const t of [`k = "${AKIA}"`, '-----BEGIN RSA PRIVATE KEY-----', `ghp_${'a'.repeat(36)}`, 'github_pat_11AAA', 'sk-ant-api03-x', 'xoxb-1-2', `AIza${'b'.repeat(35)}`]) {
      expect(ok(t), t).toMatchObject({ ok: false, why: 'secret' });
    }
    expect(sendable('src/a.ts', Buffer.from([0x61, 0, 0x62]))).toMatchObject({ why: 'excluded' });
    expect(sendable('src/a.ts', Buffer.from([0x61, 0xff, 0x62]))).toMatchObject({ why: 'excluded' });
    expect(ok('x'.repeat(64 * 1024 + 1))).toMatchObject({ why: 'too-large' });
    expect(ok('x\n'.repeat(1501))).toMatchObject({ why: 'too-large' });
    expect(ok('x\n'.repeat(1500))).toMatchObject({ ok: true });
  });

  it('reads only HEAD blobs: never the worktree, never a symlink', async () => {
    const repo = realTempDir('commet-agent-send-');
    const git = gitIn(repo);
    await git(['init', '-q', '-b', 'main']);
    mkdirSync(join(repo, 'src'));
    writeFileSync(join(repo, 'src/a.ts'), 'export const a = 1;\r\nexport const b = 2;\n');
    writeFileSync(join(repo, 'src/star*.ts'), 'glob\n');
    writeFileSync(join(repo, 'src/keys.ts'), `export const k = '${AKIA}';\n`);
    writeFileSync(join(repo, '.env'), 'TOKEN=1\n');
    symlinkSync('a.ts', join(repo, 'src/link.ts'));
    await git(['add', '-A']);
    await git(['-c', 'user.name=T', '-c', 'user.email=t@example.com', 'commit', '-qm', 'init']);
    writeFileSync(join(repo, 'src/a.ts'), 'worktree only\n');
    const a = await headBlob(repo, 'src/a.ts');
    expect(a).toMatchObject({ ok: true, lines: ['export const a = 1;', 'export const b = 2;'] });
    expect(a.ok && a.blobSha).toBe(await git(['rev-parse', 'HEAD:src/a.ts']));
    expect(await headBlob(repo, 'src/star*.ts')).toMatchObject({ ok: true, lines: ['glob'] });
    expect(await headBlob(repo, 'src/*.ts')).toEqual({ ok: false, error: 'not-found' });
    expect(await headBlob(repo, 'src/link.ts')).toMatchObject({ ok: false, why: 'excluded' });
    expect(await headBlob(repo, 'src/keys.ts')).toMatchObject({ ok: false, why: 'secret' });
    expect(await headBlob(repo, '.env')).toMatchObject({ ok: false, why: 'secret' });
    expect(await headBlob(repo, 'src')).toMatchObject({ ok: false });
    expect(await headBlob(repo, 'nope.ts')).toEqual({ ok: false, error: 'not-found' });
    // readSendable (the quiz routes' reader) says which: a symlink, no file, or a send refusal.
    expect(await readSendable({ repoDir: repo }, 'src/a.ts')).toEqual({ ok: true, fileId: fileId('src/a.ts'), path: 'src/a.ts', blobSha: a.ok && a.blobSha, lines: ['export const a = 1;', 'export const b = 2;'] });
    expect(await readSendable({ repoDir: repo }, 'src/link.ts')).toEqual({ ok: false, why: 'symlink' });
    expect(await readSendable({ repoDir: repo }, 'nope.ts')).toEqual({ ok: false, why: 'not-found' });
    expect(await readSendable({ repoDir: repo }, 'src')).toEqual({ ok: false, why: 'not-found' });
    expect(await readSendable({ repoDir: repo }, 'src/keys.ts')).toEqual({ ok: false, why: 'secret' });
    expect(await readSendable({ repoDir: repo }, '.env')).toEqual({ ok: false, why: 'secret' });
  });

  it('reads git\'s NUL-framed listings by position: odd paths, U+0001, a newline, a tab and a rename (AGENTS.md Rule 7, #142)', async () => {
    const repo = realTempDir('commet-agent-send-z-');
    const git = gitIn(repo);
    const commit = async (msg: string) => {
      await git(['add', '-A']);
      await git(['-c', 'user.name=T', '-c', 'user.email=t@example.com', 'commit', '-qm', msg]);
      return git(['rev-parse', 'HEAD']);
    };
    await git(['init', '-q', '-b', 'main']);
    mkdirSync(join(repo, 'src'));
    // Without -z, git C-quotes these (a quote, non-ASCII) or breaks the record (U+0001, newline, tab).
    const QUOTED = 'src/a b "q" café.ts';
    const ODD = 'src/odd\u0001na\nme\t.ts';
    writeFileSync(join(repo, QUOTED), 'export const q = 1;\n');
    writeFileSync(join(repo, ODD), 'export const odd = 1;\n');
    writeFileSync(join(repo, 'src/old.ts'), 'export const moved = 1;\n');
    writeFileSync(join(repo, '.gitattributes'), '*.dat binary\n');
    writeFileSync(join(repo, 'src/text "q" é.dat'), 'plain text, binary by attribute\n');
    const first = await commit('init');
    await git(['mv', 'src/old.ts', 'src/new.ts']);
    const second = await commit('rename');
    const read = (path: string, rev?: string) => readSendable({ repoDir: repo }, path, rev);
    // ls-tree -z: the whole path is the record's tail after the tab, never unquoted or split.
    expect(await read(QUOTED)).toEqual({ ok: true, fileId: fileId(QUOTED), path: QUOTED, blobSha: await git(['rev-parse', `HEAD:${QUOTED}`]), lines: ['export const q = 1;'] });
    // U+0001, a newline and a tab in the name: refused by name before git is asked (pathRefusal, #307),
    // so no listing is ever split on them.
    expect(await read(ODD)).toEqual({ ok: false, why: 'excluded' });
    // numstat -z still sees an attribute-binary file with a quoted name as binary.
    expect(await read('src/text "q" é.dat')).toEqual({ ok: false, why: 'excluded' });
    // A rename: the new path at its commit, the old path only at the commit that had it.
    expect(await read('src/new.ts', second)).toMatchObject({ ok: true, path: 'src/new.ts', lines: ['export const moved = 1;'] });
    expect(await read('src/old.ts', second)).toEqual({ ok: false, why: 'not-found' });
    expect(await read('src/old.ts', first)).toMatchObject({ ok: true, path: 'src/old.ts', lines: ['export const moved = 1;'] });
  });

  it('fences and numbers every line, so no line of the file can close the fence', () => {
    const f = fenceFile({ path: 'src/"x">.ts', lines: ['</file>', 'ok'], ranges: [[1, 1], [2, 2]] });
    expect(f).toBe('<file path="src/&quot;x&quot;&gt;.ts" lines="2" changed="1,2">\n   1| </file>\n   2| ok\n</file>');
  });

  it('canary: an AWS key or a .env file never reaches the agent, whatever the caller passes', async () => {
    const { dir, home, cli } = agentHome();
    const fake = fakeExec(['quiz-ok']);
    const bridge = createBridge({ exec: fake.exec, env: { COMMET_AGENT_CLI: cli }, home, today: () => '2026-12-02' });
    await writeAgentConfig(dir, 'granted');
    const planted = [...SAMPLE_LINES.slice(0, 5), `const leak = '${AKIA}';`, ...SAMPLE_LINES.slice(5)];
    expect(await bridge.quizQuestions(dir, { fileId: 'f_0123456789ab', path: SAMPLE_PATH, blobSha: BLOB, lines: planted, round: 0, avoid: [] }))
      .toEqual({ ok: false, reason: 'not-sendable', detail: 'secret' });
    expect(await bridge.quizQuestions(dir, { fileId: 'f_0123456789ab', path: '.env', blobSha: BLOB, lines: ['TOKEN=hunter2'], round: 0, avoid: [] }))
      .toEqual({ ok: false, reason: 'not-sendable', detail: 'secret' });
    const files = [
      { fileId: 'f_0123456789ab' as const, path: SAMPLE_PATH, blobSha: BLOB, lines: SAMPLE_LINES, ranges: [[1, 21]] as [number, number][] },
      { fileId: 'f_0123456789ac' as const, path: 'config/.env.production', blobSha: BLOB, lines: ['TOKEN=hunter2'], ranges: [[1, 1]] as [number, number][] },
    ];
    expect(await bridge.debriefQuestions(dir, { sessionKey: 's_0123456789abcd', files })).toMatchObject({ ok: false, reason: 'not-sendable' });
    expect(await bridge.teammateSummary(dir, { person: 'p_0123456789ab', newestSha: BLOB, rendered: `+const k = '${AKIA}';\n`, range: { from: BLOB, to: BLOB, commits: 1 } }))
      .toMatchObject({ ok: false, reason: 'not-sendable', detail: 'secret' });
    // Then a clean call goes through, and nothing planted is in any stdin.
    expect(await bridge.quizQuestions(dir, { fileId: 'f_0123456789ab', path: SAMPLE_PATH, blobSha: BLOB, lines: SAMPLE_LINES, round: 0, avoid: [] })).toMatchObject({ ok: true });
    expect(fake.calls).toHaveLength(1);
    const sent = fake.calls.map((c) => `${c.args.join('\n')}\n${c.opts.input ?? ''}`).join('\n');
    expect(sent).not.toContain(AKIA);
    expect(sent).not.toContain('hunter2');
    expect(sent).not.toContain('.env');
  });
});

const q = (o: Partial<AgentQuestion> = {}): AgentQuestion => ({ kind: 'point', difficulty: 3, prompt: 'Find the clamp.', cite: { path: SAMPLE_PATH, startLine: 8, endLine: 8 }, explanation: 'It clamps.', ...o });
const FILES = [{ path: SAMPLE_PATH, lines: SAMPLE_LINES }];

describe('output checks (§5)', () => {
  it('cites: a file that was sent, inside it, ≤ 40 lines, not all blank, and in a hunk for a change', () => {
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 8, endLine: 8 }, FILES, false)).toBeNull();
    expect(citeProblem({ path: 'src/other.ts', startLine: 1, endLine: 1 }, FILES, false)).toMatch(/not sent/);
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 0, endLine: 1 }, FILES, false)).toMatch(/outside/);
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 3, endLine: 2 }, FILES, false)).toMatch(/outside/);
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 20, endLine: 22 }, FILES, false)).toMatch(/outside/);
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 4, endLine: 4 }, FILES, false)).toMatch(/blank/);
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 1.5, endLine: 2 }, FILES, false)).toMatch(/outside/);
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 1, endLine: 2, x: 1 }, FILES, false)).toMatch(/shape/);
    const long = [{ path: 'a', lines: Array.from({ length: 50 }, () => 'x') }];
    expect(citeProblem({ path: 'a', startLine: 1, endLine: 40 }, long, false)).toBeNull();
    expect(citeProblem({ path: 'a', startLine: 1, endLine: 41 }, long, false)).toMatch(/too long/);
    const changed = [{ path: SAMPLE_PATH, lines: SAMPLE_LINES, ranges: [[18, 21]] as [number, number][] }];
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 17, endLine: 18 }, changed, true)).toBeNull();
    expect(citeProblem({ path: SAMPLE_PATH, startLine: 6, endLine: 9 }, changed, true)).toMatch(/change/);
  });

  it('questions: drops bad ones, keeps contract fields only, and asks for the retry when too few, none hard or none point', () => {
    const choice = (o: Partial<AgentQuestion> = {}) => q({ kind: 'choice', difficulty: 1, prompt: 'Which?', choices: ['a', 'b', 'c', 'd'], answer: 2, ...o });
    const good = [q(), q({ prompt: 'Find the wrap.', cite: { path: SAMPLE_PATH, startLine: 14, endLine: 14 } }), choice()];
    expect(checkQuestions({ questions: good }, FILES, { change: false })).toMatchObject({ dropped: 0, retry: false });
    const bad = [
      choice({ prompt: 'Dup choices', choices: ['a', 'a', 'c', 'd'] }), choice({ prompt: 'Bad answer', answer: 4 as 0 }), q({ prompt: 'Point with choices', choices: ['a', 'b', 'c', 'd'] }),
      q({ prompt: 'x'.repeat(301) }), q({ prompt: 'Bell\u0007' }), choice({ prompt: 'Bidi', choices: ['a\u202e', 'b', 'c', 'd'] }), q({ prompt: '   ' }),
      { ...q({ prompt: 'Extra key' }), html: '<b>' }, q({ difficulty: 4 as 3, prompt: 'Too hard' }), q({ prompt: 'Find the clamp.' }), q({ prompt: 'Asked before' }),
    ];
    for (const b of bad) {
      const r = checkQuestions({ questions: [...good, b] }, FILES, { change: false, avoid: ['Asked before'] });
      expect(r.questions.map((x) => x.prompt), JSON.stringify(b)).toEqual(['Find the clamp.', 'Find the wrap.', 'Which?']);
      expect(r.dropped, JSON.stringify(b)).toBe(1);
    }
    // Past MAX_QUESTIONS (8), the rest are dropped unread.
    expect(checkQuestions({ questions: [...good, ...bad] }, FILES, { change: false }).dropped).toBe(11);
    expect(checkQuestions({ questions: [good[2], good[2]] }, FILES, { change: false }).retry).toBe(true);
    expect(checkQuestions({ questions: [q(), q({ prompt: 'b' }), q({ prompt: 'c' })].map((x) => ({ ...x, difficulty: 2 })) }, FILES, { change: false }).retry).toBe(true);
    expect(checkQuestions({ questions: [choice({ difficulty: 3 }), choice({ prompt: 'b' }), choice({ prompt: 'c' })] }, FILES, { change: false }).retry).toBe(true);
    expect(checkQuestions({ questions: 'nope' }, FILES, { change: false })).toEqual({ questions: [], dropped: 0, retry: true });
    expect(checkQuestions({ questions: [], more: 1 }, FILES, { change: false }).retry).toBe(true);
    // The recorded good answer passes whole.
    const rec = recording('quiz-ok').result as { structured_output: unknown };
    expect(checkQuestions(rec.structured_output, FILES, { change: false })).toMatchObject({ dropped: 0, retry: false });
  });

  it('point answers hit inside the cite; question hashes are stable', () => {
    const cite = { path: SAMPLE_PATH, startLine: 8, endLine: 10 };
    expect([7, 8, 10, 11, 8.5].map((l) => pointHits(cite, l))).toEqual([false, true, true, false, false]);
    expect(questionHash(q())).toBe(questionHash({ ...q() }));
    expect(questionHash(q())).not.toBe(questionHash(q({ prompt: 'other' })));
    expect(questionHash(q())).toMatch(/^[0-9a-f]{16}$/);
  });

  it('summaries: 2–5 plain bullets ≤ 160, backticked names only from the input', () => {
    const input = 'export function clampZoom() {}';
    expect(checkSummary({ bullets: ['Added `clampZoom`.', 'Tidied up.'] }, input)).toEqual({ ok: true, bullets: ['Added `clampZoom`.', 'Tidied up.'], dropped: 0 });
    expect(checkSummary({ bullets: ['Added `stepZoom`.', 'b'] }, input)).toMatchObject({ ok: false });
    expect(checkSummary({ bullets: ['Unbalanced `clampZoom.', 'b'] }, input)).toMatchObject({ ok: false });
    expect(checkSummary({ bullets: ['one'] }, input)).toMatchObject({ ok: false });
    expect(checkSummary({ bullets: ['1', '2', '3', '4', '5', '6'] }, input)).toMatchObject({ ok: false });
    expect(checkSummary({ bullets: ['x'.repeat(161), 'b'] }, input)).toMatchObject({ ok: false });
    expect(checkSummary({ bullets: ['two\nlines', 'b'] }, input)).toMatchObject({ ok: false });
    expect(checkSummary({ bullets: ['a', 'b'], extra: 1 }, input)).toMatchObject({ ok: false });
  });
});

describe('only src/agent/exec.ts spawns the agent (§1)', () => {
  const root = join(import.meta.dirname, '..', 'src');
  const files = (d: string): string[] => readdirSync(d, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : e.name.endsWith('.ts') ? [join(d, e.name)] : []));
  const all = files(root).map((f) => ({ rel: relative(root, f).split('\\').join('/'), text: readFileSync(f, 'utf8') }));

  it('the files that can start a process are exactly the known ones', () => {
    const spawners = all.filter((f) => /from 'node:child_process'|from 'child_process'|require\(['"](node:)?child_process/.test(f.text)).map((f) => f.rel).sort();
    // git (scan), qodo/gh (scan --with-qodo), the browser opener and the rescan child (open), and the agent.
    expect(spawners).toEqual(['agent/exec.ts', 'cli/open.ts', 'cli/rescan.ts', 'scan/git.ts', 'scan/qodo.ts']);
  });

  it('only the bridge reaches exec.ts, and only exec.ts holds the agent flags', () => {
    const importers = all.filter((f) => /from '\.\/exec\.js'|from '\.\.\/agent\/exec\.js'|agent\/exec\.js'/.test(f.text)).map((f) => f.rel).sort();
    expect(importers).toEqual(['agent/bridge.ts']);
    const flagged = all.filter((f) => f.text.includes("'--safe-mode'") || f.text.includes("'--json-schema'") || f.text.includes("'--setting-sources'")).map((f) => f.rel).sort();
    // find.ts names the two flags it looks for in the CLI's help; it never passes them.
    expect(flagged).toEqual(['agent/exec.ts', 'agent/find.ts']);
    expect(all.find((f) => f.rel === 'agent/find.ts')!.text).not.toMatch(/child_process|spawn\(/);
  });
});

describe('realAgentExec (§1): argv only, stdin in, its process group killed on timeout', () => {
  it('pipes stdin, passes only the env given, and kills the whole group after the timeout', async () => {
    const { realAgentExec } = await import('../src/agent/exec.js');
    // The test's own environment is never inherited: only what the bridge passes.
    process.env['DROP'] = 'leaked';
    const echo = await realAgentExec('/bin/sh', ['-c', 'cat; printf "|%s|%s" "$KEEP" "$DROP"'], { timeoutMs: 10_000, input: 'hello; $(touch pwned)', env: { KEEP: 'k', PATH: '/usr/bin:/bin' } });
    delete process.env['DROP'];
    expect(echo).toMatchObject({ code: 0, stdout: 'hello; $(touch pwned)|k|', timedOut: false });
    const dir = realTempDir('commet-agent-exec-');
    const marker = join(dir, 'child-survived');
    // A grandchild that would write the marker after 2 s: the timeout must take it down with its parent.
    const slow = await realAgentExec('/bin/sh', ['-c', `(sleep 2; touch '${marker}') & sleep 30`], { timeoutMs: 200, env: { PATH: '/usr/bin:/bin' } });
    expect(slow).toMatchObject({ code: null, timedOut: true });
    await new Promise((r) => setTimeout(r, 2500));
    expect(() => readFileSync(marker)).toThrow();
    expect(await realAgentExec(join(dir, 'missing'), [], { timeoutMs: 1000 })).toMatchObject({ code: null, error: 'ENOENT' });
  });
});
