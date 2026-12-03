// Onboarding O1–O3: `commet` with no command, the guided start. It checks the repo, scans, asks for
// the content roots and the agent hooks once (saving both), says where AI stands, and opens the map;
// --yes takes every default, no terminal asks nothing, and each failure says what to do next.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HookPaths } from '../src/cli/hook.js';
import type { Ask } from '../src/cli/roots.js';
import { AI_QUESTION, NOT_ASKED, offerAi } from '../src/cli/start-ai.js';
import { runStart } from '../src/cli/start.js';
import type { AgentConsent, AgentStatus } from '../src/core/contract/agent.js';
import { CommetError, EXIT } from '../src/core/errors.js';
import { HOOK_MARK } from '../src/hooks/git-hooks.js';
import { cli, scripted } from './fixtures/cli.js';
import { fakeCli, git, hook, tree } from './fixtures/hooks.js';
import { waitFor } from './fixtures/http.js';
import { miniRepo, type MiniCommit } from './fixtures/mini.js';
import { realTempDir } from './fixtures/tmp.js';

const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude') };
const URL_LINE = /^Commet is open at http:\/\/127\.0\.0\.1:(\d+)\/#t=([A-Za-z0-9_-]{43})$/m;
const SETTINGS = '.claude/settings.local.json';
const NOT_SAVED = "; the answer didn't cover every part, so it isn't saved: the next start asks again";
const PATHS = fakeCli();
const WEB = realTempDir('commet-start-web-');
writeFileSync(join(WEB, 'index.html'), '<!doctype html><title>commet view</title>');

const at = (day: number) => `2026-10-${String(day).padStart(2, '0')}T09:00:00Z`;
const file = (id: string, day: number, path: string): MiniCommit => ({ id, at: at(day), path, lines: ['export const a = 1;', 'export const b = 2;'] });
/** src holds most of the code in two subfolders, so the start suggests it as the root (#71 C1). */
const appRepo = () => miniRepo([file('c1', 1, 'src/core/a.ts'), file('c2', 2, 'src/ui/b.ts'), file('c3', 3, 'web/c.ts')]);
const state = (dir: string, name: string) => join(dir, '.git', 'commet', name);
const read = (dir: string, name: string) => readFileSync(state(dir, name), 'utf8');

/**
 * Runs the guided start in-process with `--no-open` (no browser in tests), its hooks pointing at a
 * stand-in CLI and its server stopped as soon as the URL is out. Resolves once it has exited.
 */
async function start(dir: string, args: string[], ask?: Ask, runEnv: NodeJS.ProcessEnv = env, hookPaths: HookPaths = PATHS) {
  let out = '';
  let err = '';
  const ac = new AbortController();
  const done = runStart(['--no-open', ...args], { stdout: (t) => (out += t), stderr: (t) => (err += t), cwd: dir, env: runEnv, ask },
    { open: { signal: ac.signal, webRoot: WEB, rescan: null, pollMs: 100 }, hookPaths });
  let exited = false;
  void done.then(() => (exited = true));
  await waitFor(() => URL_LINE.test(out) || exited, 30_000, 'the URL or an exit');
  ac.abort();
  const code = await done;
  return { code, out, err, opened: URL_LINE.test(out) };
}

/** No absolute path in anything printed (Rule 2): not the repo's, the CLI's or the home dir. */
function expectNoPaths(dir: string, ...texts: string[]) {
  for (const text of texts) for (const leak of [dir, PATHS.cli, tmpdir(), homedir()]) expect(text.includes(leak), leak).toBe(false);
}

// Most cases run the start two or three times, each one a scan and a server.
describe('O1/O2: the guided start', { timeout: 90_000 }, () => {
  it('asks for the root and the hooks once at a terminal and saves both; the next run asks nothing and opens', async () => {
    const { dir } = appRepo();
    const first = scripted(['', 'n', '']);
    const r = await start(dir, [], first);
    expect(r.code).toBe(0);
    expect(r.err).toBe('');
    expect(first.asked).toEqual(['Use src as the system root? [Y/n/other] ', 'Install the agent hooks? [y/N/show] ', AI_QUESTION]);
    // One plain line a step, in order, ending on the map's URL.
    const lines = r.out.split('\n');
    const order = ['Commet maps this repo', 'Scanning main at ', 'roots: src (saved;', 'Scanned 3 files and 3 commits: 3 planets, 0 agent sessions',
      'hooks: not installed; add them with `commet hook install` any time', 'AI features (quizzes, summaries): off; turn them on with `commet agent on`',
      'Your repo is a star system now: opening the map…', 'Commet is open at '];
    const found = order.map((start) => lines.findIndex((l) => l.startsWith(start)));
    expect(found.every((i) => i >= 0), JSON.stringify(found)).toBe(true);
    expect([...found].sort((a, b) => a - b)).toEqual(found);
    expect(r.opened).toBe(true);
    // The token appears once, in the URL; the hooks' plan named files with placeholders.
    expect(r.out.split(URL_LINE.exec(r.out)![2]!).length - 1).toBe(1);
    expect(r.out).toContain('<git-common-dir>/hooks/post-commit: new hook');
    expectNoPaths(dir, r.out, r.err);
    expect(JSON.parse(read(dir, 'config.json'))).toEqual({ roots: ['src'] });
    expect(JSON.parse(read(dir, 'start.json'))).toEqual({ hooks: 'no', start: 1 });
    expect(existsSync(join(dir, '.git/hooks/post-commit')) || existsSync(join(dir, SETTINGS))).toBe(false);

    const again = scripted([]);
    const r2 = await start(dir, [], again);
    expect([r2.code, again.asked]).toEqual([0, []]);
    expect(r2.out).toContain('roots: src (saved;');
    expect(r2.out).toContain('hooks: not installed (you said no); add them with `commet hook install`\n');
    expect(r2.opened).toBe(true);
  });

  it('--yes takes every default as Enter would, showing each: the guessed root (saved) and no hooks (saved)', async () => {
    const { dir } = appRepo();
    const hooksBefore = tree(join(dir, '.git', 'hooks'));
    for (const ask of [undefined, scripted([])]) {
      const r = await start(dir, ['--yes'], ask);
      expect(r.code).toBe(0);
      expect(ask?.asked ?? []).toEqual([]);
      if (ask) continue; // the second run has both answers saved
      expect(r.out).toContain('Use src as the system root? [Y/n/other] (--yes: the default)\n');
      expect(r.out).toContain('Install the agent hooks? [y/N/show] (--yes: the default)\n');
      expect(r.out).not.toContain('No terminal');
    }
    expect(JSON.parse(read(dir, 'config.json'))).toEqual({ roots: ['src'] });
    expect(JSON.parse(read(dir, 'start.json'))).toEqual({ hooks: 'no', start: 1 });
    expect(tree(join(dir, '.git', 'hooks'))).toEqual(hooksBefore);
    expect(existsSync(join(dir, SETTINGS))).toBe(false);
  });

  it('without a terminal asks and saves nothing, and each line says what applied and how to change it', async () => {
    const { dir } = appRepo();
    const r = await start(dir, []);
    expect(r.code).toBe(0);
    expect(r.out).toContain('No terminal, so nothing is asked: the defaults apply, and each line says how to change them.\n');
    expect(r.out).toContain('roots: src (guessed: src holds');
    expect(r.out).toContain('confirm with `commet scan --ask` in a terminal');
    expect(r.out).toContain('hooks: not installed (no terminal to ask); add them with `commet hook install`\n');
    expect(r.opened).toBe(true);
    expect(existsSync(state(dir, 'config.json'))).toBe(false);
    expect(existsSync(state(dir, 'start.json'))).toBe(false);
    expectNoPaths(dir, r.out, r.err);
  });

  it('yes to the hooks installs them after "show" printed their exact text; the next run says they are installed', async () => {
    const { dir } = appRepo();
    const r = await start(dir, [], scripted(['', 'show', 'y', 'n']));
    expect(r.code).toBe(0);
    expect(r.out).toContain(`  | ${HOOK_MARK}`);
    expect(r.out).toContain('hooks: installed; undo with `commet hook remove`\n');
    expect(readFileSync(join(dir, '.git/hooks/post-commit'), 'utf8')).toContain(PATHS.cli);
    expect(readFileSync(join(dir, SETTINGS), 'utf8')).toContain(PATHS.cli);
    expect(JSON.parse(read(dir, 'start.json'))).toEqual({ hooks: 'yes', start: 1 });
    expectNoPaths(dir, r.out, r.err);

    const again = scripted([]);
    const r2 = await start(dir, [], again);
    expect(again.asked).toEqual([]);
    expect(r2.out).toContain('hooks: installed; undo with `commet hook remove`\n');
    // Removed since: said, never asked again or put back without asking.
    expect((await cli(['hook', 'remove'], dir, env)).code).toBe(0);
    const r3 = await start(dir, [], again);
    expect(again.asked).toEqual([]);
    expect(r3.out).toContain('hooks: not installed (changed or removed since you said yes); add them with `commet hook install`\n');
    expect(existsSync(join(dir, '.git/hooks/post-commit'))).toBe(false);
  });

  it('a part that can\'t be installed here is said, and the other part is still offered', async () => {
    const { dir } = appRepo();
    git(dir, ['config', 'core.hooksPath', 'hooks']); // in the work tree: refused (#77)
    const r = await start(dir, [], scripted(['', 'y']));
    expect(r.code).toBe(0);
    expect(r.out).toContain('not here: git hooks: ');
    expect(r.out).not.toContain('post-commit: new hook');
    expect(r.out).toMatch(/hooks: installed; undo with `commet hook remove`\n/);
    expect(readFileSync(join(dir, SETTINGS), 'utf8')).toContain(PATHS.cli);
    expect(existsSync(join(dir, 'hooks'))).toBe(false);
  });

  it('the git hooks refused and the Claude Code hook already in: says which is installed and which isn\'t here, and why (Qodo a0edea35)', async () => {
    const { dir } = appRepo();
    git(dir, ['config', 'core.hooksPath', 'hooks']);
    expect((await hook(['install', '--claude-only', '--yes'], dir, { paths: PATHS })).code).toBe(0);
    const ask = scripted([]);
    const r = await start(dir, ['--no-root'], ask);
    // Only the AI step asks (the hooks are settled): end of input records nothing.
    expect([r.code, ask.asked, r.opened]).toEqual([0, [AI_QUESTION], true]);
    expect(r.out).toMatch(/^hooks: the Claude Code hook is installed \(undo with `commet hook remove`\); not here: git hooks: .+$/m);
    expect(r.out).not.toContain('hooks: installed;');
  });

  it('hooks that point at commet\'s old path (an npx copy, then a checkout) are offered the update, not called removed (Qodo c26019cf)', async () => {
    const { dir } = appRepo();
    expect((await start(dir, [], scripted(['', 'y', 'n']))).code).toBe(0);
    const moved = fakeCli();
    // Without a terminal: said, with how to update; nothing written.
    const quiet = await start(dir, [], undefined, env, moved);
    expect(quiet.out).toContain("hooks: the git hooks and the Claude Code hook are installed but still point at commet's old path; "
      + 'point them at this one with `commet hook install`\n');
    expect(quiet.out).not.toContain('changed or removed');
    expect(readFileSync(join(dir, '.git/hooks/post-commit'), 'utf8')).toContain(PATHS.cli);
    // At a terminal: the update's plan and one question; yes points both parts at this commet.
    const ask = scripted(['y']);
    const r = await start(dir, [], ask, env, moved);
    expect(ask.asked).toEqual(['Point the hooks at this commet? [y/N/show] ']);
    expect(r.out).toContain("<git-common-dir>/hooks/post-commit: Commet's hook updated (the CLI moved)");
    expect(r.out).toContain(`${SETTINGS} (this worktree): Commet's PostToolUse hook updated (the CLI moved)`);
    expect(r.out).toContain('hooks: updated to this commet; undo with `commet hook remove`\n');
    expect(readFileSync(join(dir, '.git/hooks/post-commit'), 'utf8')).toContain(moved.cli);
    expect(readFileSync(join(dir, SETTINGS), 'utf8')).toContain(moved.cli);
    expectNoPaths(dir, quiet.out, r.out, r.err);
  });

  it.skipIf(process.getuid?.() === 0)('a Claude settings file that can\'t be read is said, the git hooks are still offered, and the map opens (#381, Qodo 3dec4c71, 29e7c438)', async () => {
    const { dir } = appRepo();
    mkdirSync(join(dir, '.claude'));
    writeFileSync(join(dir, SETTINGS), '{}\n');
    chmodSync(join(dir, SETTINGS), 0o000);
    const unread = "the Claude Code hook couldn't be checked (EACCES; `COMMET_DEBUG=1 commet hook install` shows why)";
    // End of input: the git hooks' plan and the question, the Claude part said; nothing written.
    const eof = scripted([]);
    const r = await start(dir, ['--no-root'], eof);
    expect([r.code, r.err, r.opened]).toEqual([0, '', true]);
    expect(eof.asked).toEqual(['Install the agent hooks? [y/N/show] ', AI_QUESTION]);
    expect(r.out).toContain('<git-common-dir>/hooks/post-commit: new hook');
    expect(r.out).toContain(`  ${unread}\n`);
    expect(r.out).toContain(`hooks: the git hooks are not installed (no answer); add them with \`commet hook install\`; ${unread}\n`);
    expect(r.out).toContain('AI features (quizzes, summaries): off for now');
    expect(existsSync(join(dir, '.git/hooks/post-commit'))).toBe(false);
    expect(existsSync(state(dir, 'start.json'))).toBe(false);
    // Yes installs the git hooks only and says the Claude part again.
    const r2 = await start(dir, ['--no-root'], scripted(['y']));
    expect([r2.code, r2.err, r2.opened]).toEqual([0, '', true]);
    expect(r2.out).toContain(`hooks: the git hooks are installed; undo with \`commet hook remove\`; ${unread}${NOT_SAVED}\n`);
    expect(readFileSync(join(dir, '.git/hooks/post-commit'), 'utf8')).toContain(PATHS.cli);
    // The answer didn't cover the Claude Code hook, so it isn't saved (#411, Qodo 6c7fc0d8).
    expect(existsSync(state(dir, 'start.json'))).toBe(false);
    // Next time: never asked again, and never "installed" for the part that couldn't be read.
    const again = scripted([]);
    const r3 = await start(dir, ['--no-root'], again);
    expect(again.asked).toEqual([AI_QUESTION]);
    expect(r3.out).toContain(`hooks: the git hooks are installed (undo with \`commet hook remove\`); ${unread}\n`);
    expectNoPaths(dir, r.out, r2.out, r3.out);
    chmodSync(join(dir, SETTINGS), 0o600);
    expect(readFileSync(join(dir, SETTINGS), 'utf8')).toBe('{}\n');
  });

  it.skipIf(process.getuid?.() === 0)('a Claude settings file that can\'t be read, with no question asked (no terminal) or answered: the line names the git hooks and says the Claude part (#381)', async () => {
    const { dir } = appRepo();
    mkdirSync(join(dir, '.claude'));
    writeFileSync(join(dir, SETTINGS), '{}\n');
    chmodSync(join(dir, SETTINGS), 0o000);
    const unread = "the Claude Code hook couldn't be checked (EACCES; `COMMET_DEBUG=1 commet hook install` shows why)";
    const quiet = await start(dir, ['--no-root']);
    expect([quiet.code, quiet.err, quiet.opened]).toEqual([0, '', true]);
    expect(quiet.out).toContain(`hooks: the git hooks are not installed (no terminal to ask); add them with \`commet hook install\`; ${unread}\n`);
    expect((await start(dir, ['--no-root'], scripted(['n']))).out).toContain(`hooks: the git hooks are not installed; add them with \`commet hook install\` any time; ${unread}${NOT_SAVED}\n`);
    // That no covered only the git hooks, so it wasn't saved: asked again, never "you said no" (#411, Qodo 6c7fc0d8).
    const again = scripted([]);
    const next = await start(dir, ['--no-root'], again);
    expect(again.asked).toEqual(['Install the agent hooks? [y/N/show] ', AI_QUESTION]);
    expect(next.out).not.toContain('you said no');
    expectNoPaths(dir, quiet.out, next.out);
    expect(existsSync(join(dir, '.git/hooks/post-commit'))).toBe(false);
    chmodSync(join(dir, SETTINGS), 0o600);
  });

  it.skipIf(process.getuid?.() === 0)('an answer given while a hook part was unread covers only what was offered: once it reads, it is offered (#411, Qodo 6c7fc0d8)', async () => {
    for (const answer of ['y', 'n']) {
      const { dir } = appRepo();
      mkdirSync(join(dir, '.claude'));
      writeFileSync(join(dir, SETTINGS), '{}\n');
      chmodSync(join(dir, SETTINGS), 0o000);
      const first = scripted([answer]);
      const r = await start(dir, ['--no-root'], first);
      expect([r.code, first.asked[0]], answer).toEqual([0, 'Install the agent hooks? [y/N/show] ']);
      // Nothing saved: the answer never covered the Claude Code hook.
      expect(existsSync(state(dir, 'start.json')), answer).toBe(false);
      expect(r.out, answer).toContain(NOT_SAVED);
      // The settings read now: the Claude Code hook is offered, never called declined or removed.
      chmodSync(join(dir, SETTINGS), 0o600);
      const again = scripted(['n']);
      const r2 = await start(dir, ['--no-root'], again);
      expect(again.asked[0], answer).toBe('Install the agent hooks? [y/N/show] ');
      expect(r2.out, answer).toContain(`${SETTINGS} (this worktree): adds one PostToolUse hook`);
      expect(r2.out, answer).not.toMatch(/you said no|changed or removed since you said yes/);
    }
  });

  it.skipIf(process.getuid?.() === 0)('neither hook part readable: one line, and the map still opens (Qodo 29e7c438)', async () => {
    const { dir } = appRepo();
    mkdirSync(join(dir, '.claude'));
    writeFileSync(join(dir, SETTINGS), '{}\n');
    chmodSync(join(dir, SETTINGS), 0o000);
    chmodSync(join(dir, '.git', 'hooks'), 0o000);
    let r;
    try {
      r = await start(dir, ['--no-root'], scripted([]));
    } finally {
      chmodSync(join(dir, '.git', 'hooks'), 0o755);
    }
    expect([r.code, r.err, r.opened]).toEqual([0, '', true]);
    expect(r.out).toContain("hooks: couldn't be checked or set up (EACCES); the map opens without them. `COMMET_DEBUG=1 commet hook install` shows why\n");
    expectNoPaths(dir, r.out);
    expect(existsSync(state(dir, 'start.json'))).toBe(false);
  });

  it.skipIf(process.getuid?.() === 0)('an answer that can\'t be saved is one line, and the map still opens (#380, Qodo cb9049f5)', async () => {
    const { dir } = appRepo();
    const commet = join(dir, '.git', 'commet');
    const asked: string[] = [];
    // The state dir turns read-only while the hooks question is open, so start.json can't be written.
    const ask: Ask = async (q) => {
      asked.push(q);
      if (q.startsWith('Install the agent hooks?')) { chmodSync(commet, 0o500); return 'n'; }
      chmodSync(commet, 0o700);
      return null;
    };
    let r;
    try {
      r = await start(dir, ['--no-root'], ask);
    } finally {
      chmodSync(commet, 0o700);
    }
    expect(asked).toEqual(['Install the agent hooks? [y/N/show] ', AI_QUESTION]);
    expect([r.code, r.err, r.opened]).toEqual([0, '', true]);
    expect(r.out).toContain("hooks: your answer couldn't be saved (EACCES), so the next start asks again; the map opens all the same\n");
    expect(r.out).toContain('Your repo is a star system now: opening the map…');
    expectNoPaths(dir, r.out);
    expect(existsSync(state(dir, 'start.json'))).toBe(false);
  });

  it('a damaged answers file stops the start before anything is asked (exit 5) and is left as it is', async () => {
    const { dir } = appRepo();
    await start(dir, ['--yes']);
    for (const bad of ['{', '{"start":2}', '{"hooks":"maybe","start":1}', '{"hooks":"no","start":1,"ai":true}']) {
      writeFileSync(state(dir, 'start.json'), bad);
      const ask = scripted(['', 'y']);
      const r = await start(dir, ['--ask'], ask);
      expect(r.code, bad).toBe(EXIT.state);
      expect(r.err).toContain('state error: .git/commet/start.json is unreadable');
      expect(r.err).toContain('fix or delete it');
      expect([ask.asked, r.opened, read(dir, 'start.json')]).toEqual([[], false, bad]);
    }
  });
});

describe('O3: every failure says what to do next', () => {
  it('outside a repository: exit 4, run it inside a clone; nothing written', async () => {
    const dir = realTempDir('commet-start-norepo-');
    const r = await start(dir, [], undefined, { ...env, GIT_CEILING_DIRECTORIES: tmpdir() });
    expect(r.code).toBe(EXIT.noRepo);
    expect(r.err).toBe('commet: not inside a git repository.\n  Run `commet` inside a git clone: cd into one (or `git clone` one), then run it again.\n');
    expect(tree(dir)).toEqual({});
  });

  it('no commits yet: exit 4, commit first; no state created', async () => {
    const { dir } = miniRepo([]);
    const r = await start(dir, []);
    expect(r.code).toBe(EXIT.noRepo);
    expect(r.err).toContain('no commits yet');
    expect(r.err).toContain('Commit something first');
    expect(existsSync(join(dir, '.git', 'commet'))).toBe(false);
  });

  it('a shallow clone: exit 3, `git fetch --unshallow`; no state created', async () => {
    const { dir } = appRepo();
    const shallow = join(realTempDir('commet-start-shallow-'), 'clone');
    execFileSync('git', ['clone', '-q', '--depth', '1', `file://${dir}`, shallow]);
    const r = await start(shallow, []);
    expect(r.code).toBe(EXIT.shallow);
    expect(r.err).toContain('Run `git fetch --unshallow`, then run `commet` again.');
    expect(existsSync(join(shallow, '.git', 'commet'))).toBe(false);
  });

  it('a port in use: exit 6, pick another --port', async () => {
    const { dir } = appRepo();
    const busy = createServer();
    await new Promise<void>((resolve) => busy.listen(0, '127.0.0.1', resolve));
    try {
      const r = await start(dir, ['--yes', '--port', String((busy.address() as AddressInfo).port)]);
      expect(r.code).toBe(EXIT.bind);
      expect(r.err).toContain('is already in use: pick another --port');
    } finally {
      busy.close();
    }
  });

  it('bad options: exit 2 with the usage, before anything is scanned', async () => {
    const { dir } = appRepo();
    for (const args of [['--out', 'x.json'], ['--port'], ['--port', '0'], ['--window', '0'], ['--root'], ['--bogus']]) {
      const r = await start(dir, args);
      expect(r.code, args.join(' ')).toBe(EXIT.usage);
      expect(r.err).toContain('usage: commet [--yes]');
    }
    expect(existsSync(join(dir, '.git', 'commet'))).toBe(false);
    // A root that isn't a folder is found once HEAD is read: said, exit 2, the map not opened.
    const r = await start(dir, ['--root', 'nope']);
    expect([r.code, r.err, r.opened]).toEqual([EXIT.usage, 'commet: --root: no folder "nope" at HEAD\n', false]);
  });

  it('is what `commet` with no command, or only options, runs', async () => {
    const dir = realTempDir('commet-start-cli-');
    const noRepo = { ...env, GIT_CEILING_DIRECTORIES: tmpdir() };
    for (const args of [[], ['--yes']]) {
      const r = await cli(args, dir, noRepo);
      expect(r.code, args.join(' ')).toBe(EXIT.noRepo);
      expect(r.err).toContain('Run `commet` inside a git clone');
    }
    expect((await cli(['--bogus'], dir, noRepo)).err).toContain('usage: commet [--yes]');
    expect((await cli(['--help'], dir, noRepo)).out).toMatch(/^usage: commet \[--yes\] .*\n {7}commet scan /);
  });
});

describe('the AI step (#202, U11): asked once at a real terminal, never under --yes or without one', { timeout: 90_000 }, () => {
  const status = (o: Partial<AgentStatus> = {}): AgentStatus => ({ ok: true, consent: 'unasked', available: false, reason: 'unasked', capLeft: 40, dailyCap: 40, model: 'haiku', recorded: false, ...o });
  /** offerAi over a fake bridge: what it said, asked and recorded. */
  async function offer(start: AgentStatus, answers: (string | null)[] | undefined) {
    const lines: string[] = [];
    const recorded: AgentConsent[] = [];
    const asked: string[] = [];
    const ask: Ask | undefined = answers && (async (q) => (asked.push(q), answers.shift() ?? null));
    await offerAi({
      dir: '/state', ask, say: (l) => lines.push(l),
      bridge: {
        agentStatus: async () => start,
        setAgentConsent: async (_d, consent) => (recorded.push(consent), status({ consent, available: consent === 'granted', ...(consent === 'granted' ? {} : { reason: 'declined' }) })),
      },
    });
    return { lines, recorded, asked, text: lines.join('\n') };
  }

  it('unasked at a terminal: says what is sent, never sent, to whom and the cap, then asks once; only y or yes turns it on', async () => {
    const on = await offer(status({ model: 'haiku', dailyCap: 25 }), ['yes']);
    expect(on.asked).toEqual([AI_QUESTION]);
    expect(on.text).toContain("Sent, only when you start one: the chosen file's committed text, or a teammate's diffs, to your agent CLI under your own login.");
    expect(on.text).toContain("Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats, files the scan leaves out, and commit authors' names, emails and commit messages.");
    expect(on.text).toContain("Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data.");
    expect(on.text).toContain('Model haiku, at most 25 calls a day. Everything else works without it');
    expect(on.recorded).toEqual(['granted']);
    expect(on.lines.at(-1)).toMatch(/^AI features \(quizzes, summaries\): on, through your own agent CLI \(model haiku, at most 40 calls a day\)/);
    for (const a of ['y', 'Y', ' yes ']) expect((await offer(status(), [a])).recorded, a).toEqual(['granted']);
    for (const a of ['', 'n', 'no', 'maybe', 'yess']) expect((await offer(status(), [a])).recorded, JSON.stringify(a)).toEqual(['declined']);
  });

  it('end of input, --yes or no terminal: nothing is recorded, and it says how to turn them on', async () => {
    const eof = await offer(status(), [null]);
    expect([eof.asked, eof.recorded]).toEqual([[AI_QUESTION], []]);
    expect(eof.lines.at(-1)).toBe('AI features (quizzes, summaries): off for now; turn them on with `commet agent on`, or in the view');
    const none = await offer(status(), undefined);
    expect([none.asked, none.recorded, none.lines]).toEqual([[], [], [NOT_ASKED]]);
  });

  it('already answered: never asked again; on says whether it is ready', async () => {
    const declined = await offer(status({ consent: 'declined', reason: 'declined' }), ['y']);
    expect([declined.asked, declined.recorded, declined.lines]).toEqual([[], [], ['AI features (quizzes, summaries): off, as you chose; turn them on with `commet agent on`, or in the view']]);
    const on = status({ consent: 'granted', available: true });
    delete on.reason;
    const ready = await offer(on, ['n']);
    expect([ready.asked, ready.recorded]).toEqual([[], []]);
    expect(ready.lines).toEqual(['AI features (quizzes, summaries): on, through your own agent CLI (model haiku, at most 40 calls a day); `commet agent off` turns them off']);
    const notReady = await offer(status({ consent: 'granted', available: false, reason: 'not-logged-in' }), []);
    expect(notReady.text).toContain('; not ready: your agent CLI is not logged in: run `claude` and log in;');
  });

  it('Qodo 8aee7f85: without someone to answer, the AI state is never read; when it is read and fails, one line, and the step goes on', async () => {
    const throwing = { agentStatus: async (): Promise<AgentStatus> => { throw new CommetError('state error: .git/commet/agent.json is unreadable (not JSON)', 5); },
      setAgentConsent: async (): Promise<AgentStatus> => { throw new Error('not reached'); } };
    let reads = 0;
    const counted = { ...throwing, agentStatus: () => (reads++, throwing.agentStatus()) };
    const lines: string[] = [];
    await offerAi({ dir: '/state', ask: undefined, say: (l) => lines.push(l), bridge: counted });
    expect(reads).toBe(0);
    expect(lines).toEqual([NOT_ASKED]);
    // Nothing was read, so it claims neither on nor off.
    expect(NOT_ASKED).toBe("AI features (quizzes, summaries): not asked here; `commet agent status` says whether they're on, and turn them on with `commet agent on`, or in the view");
    const asked: string[] = [];
    const seen: string[] = [];
    await offerAi({ dir: '/state', ask: async (q) => (asked.push(q), 'y'), say: (l) => seen.push(l), bridge: throwing });
    expect(asked).toEqual([]);
    expect(seen).toEqual(["AI settings couldn't be read: state error: .git/commet/agent.json is unreadable (not JSON); the map opens without them"]);
    // A failed write after the answer is said the same way; anything that isn't a CommetError says no more than that.
    const said: string[] = [];
    await offerAi({ dir: '/state', ask: async () => 'y', say: (l) => said.push(l),
      bridge: { agentStatus: async () => status(), setAgentConsent: async () => { throw new Error('EACCES: /Users/someone/.git/commet/agent.json'); } } });
    expect(said.at(-1)).toBe("AI settings couldn't be read or saved; the map opens without them (`COMMET_DEBUG=1 commet agent status` shows why)");
  });

  it('Qodo 8aee7f85: a damaged agent.json never stops the start: --yes, no terminal, or a terminal all open the map', async () => {
    const { dir } = appRepo();
    mkdirSync(join(dir, '.git', 'commet'), { recursive: true });
    writeFileSync(state(dir, 'agent.json'), '{damaged');
    for (const [args, ask] of [[['--yes'], scripted([])], [[], undefined]] as const) {
      const r = await start(dir, ['--no-root', ...args], ask);
      expect([r.code, r.err, r.opened]).toEqual([0, '', true]);
      expect(r.out).toContain(`${NOT_ASKED}\n`);
    }
    const ask = scripted(['y']);
    const r = await start(dir, ['--no-root'], ask);
    expect([r.code, r.err, r.opened, ask.asked]).toEqual([0, '', true, []]);
    expect(r.out).toContain("AI settings couldn't be read: state error: .git/commet/agent.json is unreadable (not JSON); fix or delete it");
    expect(r.out).toContain('; the map opens without them\n');
    expectNoPaths(dir, r.out, r.err);
    expect(read(dir, 'agent.json')).toBe('{damaged');
  });

  it('the start: yes at a terminal records granted in agent.json; --yes and no terminal write nothing', async () => {
    const { dir } = appRepo();
    for (const [args, ask] of [[['--yes'], scripted([])], [[], undefined]] as const) {
      const r = await start(dir, ['--no-root', ...args], ask);
      expect(r.code).toBe(0);
      expect(r.out).toContain(`${NOT_ASKED}\n`);
      expect(r.out).not.toContain(AI_QUESTION);
      expect(existsSync(state(dir, 'agent.json'))).toBe(false);
    }
    // (--yes saved the hooks' default, so only the AI step asks now.)
    const ask = scripted(['y']);
    const r = await start(dir, ['--no-root'], ask);
    expect(ask.asked).toEqual([AI_QUESTION]);
    expect(r.out).toContain('AI features (quizzes, summaries): on, through your own agent CLI (model haiku, at most 40 calls a day)');
    expect(JSON.parse(read(dir, 'agent.json'))).toEqual({ schemaVersion: 'agent.1', consent: 'granted', dailyCap: 40, model: 'haiku' });
    expectNoPaths(dir, r.out, r.err);
    const again = scripted([]);
    await start(dir, ['--no-root'], again);
    expect(again.asked).toEqual([]);
  });
});
