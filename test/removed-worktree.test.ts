// #110 (P0, AGENTS.md Rule 1): an agent's edits inside a linked worktree of this clone that was removed
// before the scan must count as evidence for the commit that landed the same file, or make it `unknown`;
// they must never leave it `human`. Invented fixture only: a temp repo, linked worktrees under
// `.sandboxes/<name>/` (as the team's agents use) removed before the scan, and synthetic transcripts.
// No real transcript is read.
//
// Each case is one day: a session edits `<worktree>/src/<case>.ts`, then the human commits the same lines
// at `src/<case>.ts` from the main checkout. The controls must pass before and after a fix, so a broken
// fixture can never make the Rule 1 cases pass vacuously.
import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CommitAttribution, SnapshotV02 } from '../src/core/snapshot/types.js';
import { discoverClaude, parseClaude, type ClaudeIngest } from '../src/attrib/parsers/claude.js';
import { scan } from '../src/scan/index.js';
import { gitIn, SELF } from './fixtures/build/basic.js';
import { createResult, miniClaude, miniRepo, session } from './fixtures/mini.js';
import { realTempDir } from './fixtures/tmp.js';

const KEY = () => new Uint8Array(32).fill(7);

/**
 * Case → [day, worktree (relative to the main checkout, or `@outside/` for one beside it), the session's
 * cwd (relative to that worktree; `@main` is the main checkout), whether the worktree is removed before the scan].
 */
const CASES = {
  // Control: the session's own cwd is the removed worktree root. parseClaude adds a missing cwd as a root.
  ownCwd: ['2026-10-02', '.sandboxes/own', '.', true],
  // A session started in the main checkout edits a worktree by absolute path (a lead, or a teammate whose
  // transcript was opened in the main checkout).
  mainCwd: ['2026-10-03', '.sandboxes/lead', '@main', true],
  // A session whose first records carry the main checkout's cwd and whose later records carry the
  // worktree's (it `cd`s in): discovery keeps the first cwd only.
  cdIn: ['2026-10-04', '.sandboxes/mate', '@main→.', true],
  // The session's cwd is a subfolder of the removed worktree; it edits the worktree above that folder.
  subCwd: ['2026-10-05', '.sandboxes/sub', 'web', true],
  // A worktree beside the main checkout rather than inside it, removed; the session's cwd is its root.
  outside: ['2026-10-06', '@outside/wt', '.', true],
  // Control: the mainCwd shape while the worktree is still registered.
  liveMainCwd: ['2026-10-07', '.sandboxes/live', '@main', false],
} as const;
type Case = keyof typeof CASES;
const IDS = Object.keys(CASES) as Case[];
const PATH = (c: Case) => `src/${c.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}.ts`;
const LINES = (c: Case) => [`export const ${c}WrittenOne = ${IDS.indexOf(c) + 101};`, `export const ${c}WrittenTwo = ${c}WrittenOne + 1;`];
/** Positive control: an idle session in the main checkout while the human types a file → human. */
const CONTROL = { day: '2026-10-08', path: 'docs/control.md', lines: ['# Control', 'Typed by the human while an idle agent session was open.'] };

const sid = (n: number) => `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`;

let root: string;
let repo: string;
let projects: string;
let commonDir: string;
const shas: Record<string, string> = {};
const wtDir: Record<string, string> = {};
let snapshot: SnapshotV02;
let parsed: ClaudeIngest;

beforeAll(async () => {
  root = realTempDir('commet-110-');
  repo = join(root, 'repo');
  mkdirSync(repo);
  const git = gitIn(repo);
  await git(['init', '-q', '-b', 'main']);
  for (const [k, v] of [['user.name', SELF.name], ['user.email', SELF.email], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) {
    await git(['config', k!, v!]);
  }
  // As in this repo: agent worktrees live under .sandboxes/, kept out of git by info/exclude.
  writeFileSync(join(repo, '.git/info/exclude'), '.sandboxes/\n');
  const write = (dir: string, path: string, lines: string[]) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), lines.join('\n') + '\n');
  };
  const commit = async (day: string, path: string, lines: string[], subject: string) => {
    write(repo, path, lines);
    await git(['add', path]);
    const date = `${day}T10:00:00Z`;
    await git(['commit', '-q', '-m', subject], { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
    return git(['rev-parse', 'HEAD']);
  };
  shas['base'] = await commit('2026-10-01', 'README.md', ['# Fixture repo for issue 110'], 'chore: base');

  // The linked worktrees the agents worked in, each on its own branch.
  for (const c of IDS) {
    const [, wt] = CASES[c];
    wtDir[c] = wt.startsWith('@outside/') ? join(root, wt.slice('@outside/'.length)) : join(repo, wt);
    await git(['worktree', 'add', '-q', '-b', `agent/${c}`, wtDir[c]!, 'main']);
  }

  // One synthetic transcript per case: opened 09:00, the Write at 09:30, closed 10:30, around the human's
  // 10:00 commit of the same lines from the main checkout.
  projects = join(realTempDir('commet-110-claude-'), 'projects');
  const transcript = (n: number, rows: object[]) => {
    const dir = join(projects, `-fixture-${n}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${sid(n)}.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  };
  for (const [n, c] of IDS.entries()) {
    const [day, , cwdSpec] = CASES[c];
    const wt = wtDir[c]!;
    const headCwd = cwdSpec.startsWith('@main') ? repo : join(wt, cwdSpec);
    const editCwd = cwdSpec === '@main→.' ? wt : headCwd;
    const base = (cwd: string) => ({ sessionId: sid(n + 1), cwd, gitBranch: `agent/${c}`, version: '2.1.31', userType: 'external', isSidechain: false });
    const filePath = join(wt, PATH(c));
    const at = (hhmmss: string) => `${day}T${hhmmss}.000Z`;
    transcript(n + 1, [
      { ...base(headCwd), type: 'user', uuid: 'u1', timestamp: at('09:00:00'), message: { role: 'user', content: 'synthetic prompt' } },
      { ...base(editCwd), type: 'assistant', uuid: 'a2', timestamp: at('09:30:00'),
        message: { role: 'assistant', model: 'claude-opus-4-1', content: [{ type: 'tool_use', id: 't-a2', name: 'Write', input: { file_path: filePath } }] } },
      { ...base(editCwd), type: 'user', uuid: 'u3', parentUuid: 'a2', sourceToolAssistantUUID: 'a2', timestamp: at('09:30:01'),
        toolUseResult: { type: 'create', filePath, content: LINES(c).join('\n') + '\n', structuredPatch: [], originalFile: null },
        message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't-a2', content: 'ok' }] } },
      { ...base(editCwd), type: 'user', uuid: 'u4', timestamp: at('10:30:00'), message: { role: 'user', content: 'synthetic prompt' } },
    ]);
    // The agent's file really was written in its worktree; the human lands the same lines from the main checkout.
    write(wt, PATH(c), LINES(c));
    shas[c] = await commit(day, PATH(c), LINES(c), `feat: ${c}`);
  }
  const idle = { sessionId: sid(9), cwd: repo, gitBranch: 'main', version: '2.1.31', userType: 'external', isSidechain: false };
  transcript(9, [
    { ...idle, type: 'user', uuid: 'i1', timestamp: `${CONTROL.day}T09:00:00.000Z`, message: { role: 'user', content: 'synthetic prompt' } },
    { ...idle, type: 'user', uuid: 'i2', timestamp: `${CONTROL.day}T10:30:00.000Z`, message: { role: 'user', content: 'synthetic prompt' } },
  ]);
  shas['control'] = await commit(CONTROL.day, CONTROL.path, CONTROL.lines, 'docs: control');
  // An idle session in the main checkout covers the outside case's day too: a transcript discovery sets
  // aside as another repo's gives no coverage, which would make that commit unknown for the wrong reason.
  const cover = { ...idle, sessionId: sid(8) };
  transcript(8, [
    { ...cover, type: 'user', uuid: 'c1', timestamp: `${CASES.outside[0]}T09:00:00.000Z`, message: { role: 'user', content: 'synthetic prompt' } },
    { ...cover, type: 'user', uuid: 'c2', timestamp: `${CASES.outside[0]}T10:30:00.000Z`, message: { role: 'user', content: 'synthetic prompt' } },
  ]);

  // The worktrees are removed before the scan (the live control's stays registered).
  for (const c of IDS) if (CASES[c][3]) await git(['worktree', 'remove', '--force', wtDir[c]!]);
  commonDir = await git(['rev-parse', '--path-format=absolute', '--git-common-dir']);

  ({ snapshot } = await scan({ repoDir: repo, windowMonths: 24, ingest: true, claudeProjectsDir: projects, keyFor: KEY }));
  const live = (await git(['worktree', 'list', '--porcelain'])).split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9));
  const known = new Set([...IDS.map(PATH), CONTROL.path, 'README.md']);
  parsed = await parseClaude(await discoverClaude(projects, commonDir, live), known, (l) => l);
}, 120_000);

const attr = (id: string): CommitAttribution => {
  const c = snapshot.commits.find((x) => x.sha === shas[id]);
  if (!c) throw new Error(`fixture commit ${id} missing from snapshot`);
  return c.attribution;
};

describe('#110 fixture preconditions (must pass before and after the fix)', () => {
  it('every case commit is self-authored, inside log coverage, and adds its lines at src/<case>.ts', () => {
    const self = new Set(snapshot.repo.selfPersonIds);
    const covered = (iso: string) => snapshot.coverage.some((s) => iso >= s.from && iso <= s.to);
    for (const id of [...IDS, 'control']) {
      const c = snapshot.commits.find((x) => x.sha === shas[id]);
      expect(c, id).toBeDefined();
      expect(self.has(c!.author), `${id} author is self`).toBe(true);
      expect(covered(c!.date), `${id} inside coverage`).toBe(true);
      expect(c!.files.some((f) => f[1] > 0), `${id} adds lines`).toBe(true);
    }
  });

  it('positive control: an idle session while the human commits gives human, so the setup can produce human at all', () => {
    expect(attr('control').class).toBe('human');
  });

  it('control: a session whose own cwd is the removed worktree matches the commit (a missing cwd is a root)', () => {
    expect(attr('ownCwd')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
  });

  it('control: a session in the main checkout editing a still-registered worktree matches the commit', () => {
    expect(attr('liveMainCwd')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
  });
});

describe('#110 Rule 1: an agent edit in a since-removed worktree of this clone never leaves its commit human', () => {
  for (const c of ['mainCwd', 'cdIn', 'subCwd'] as const) {
    it(`${c}: the commit that landed the edited file is agent, mixed or unknown, never human`, () => {
      expect(attr(c).class, `${c}: ${JSON.stringify(attr(c))}`).not.toBe('human');
    });
  }
  // Option D, split out as #468: a removed worktree beside the checkout (not under a live root) isn't placed
  // as this repo's yet. This flips to failing once #468 lands; then make it a plain `it` in the loop above.
  it.fails('outside: the commit is still human until #468', () => {
    expect(attr('outside').class).not.toBe('human');
  });

  it('no edit event is keyed by a path inside a worktree folder (such a key can never match a commit)', () => {
    const keys = parsed.events.map((e) => e.path).filter((p) => p.startsWith('.sandboxes/'));
    expect(keys).toEqual([]);
  });
});

describe('#110 fix, through parseClaude', () => {
  const inPartial = (iso: string) => parsed.partial.some((s) => Date.parse(iso) >= s.from && Date.parse(iso) <= s.to);

  it('A: a session that cd\'d into a removed worktree, or opened in a subfolder of one, keys its edit as the repo path: agent', () => {
    for (const c of ['cdIn', 'subCwd'] as const) {
      const name = PATH(c).slice('src/'.length);
      expect(parsed.events.filter((e) => e.path.split('/').pop() === name).map((e) => e.path), c).toEqual([PATH(c)]);
      expect(attr(c), c).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
    }
  });

  it('B: an edit in a removed worktree no record cwd names (mainCwd) gives no event but a drop and a partial span', () => {
    expect(parsed.events.filter((e) => e.path.split('/').pop() === 'main-cwd.ts')).toEqual([]);
    expect(parsed.dropped).toBeGreaterThanOrEqual(1);
    expect(inPartial(`${CASES.mainCwd[0]}T09:30:00.000Z`)).toBe(true);
    expect(attr('mainCwd')).toMatchObject({ class: 'unknown', tier: 'none' });
  });
});

describe('#110 B stays narrow: an unknown path is still its own key unless a removed checkout explains it', () => {
  /** A session in a mini repo's main checkout that writes `rel` (absolute under the checkout), parsed. */
  const parseWrite = async (rel: string, setup?: (dir: string) => void) => {
    const repo = miniRepo([{ id: 'root', at: '2026-10-10T08:00:00Z', path: 'src/x.ts', lines: ['export const keptLineOne = 1;'] }], setup);
    const s = session('56565656-5656-4565-8565-565656565656', repo.dir);
    const file = join(repo.dir, rel);
    const projects = miniClaude({ ['56565656-5656-4565-8565-565656565656']: [s.user('u1', '2026-10-10T09:00:00.000Z'),
      s.call('a2', '2026-10-10T09:30:00.000Z', 'Write', { file_path: file }),
      s.result('u3', 'a2', '2026-10-10T09:30:01.000Z', createResult(file, ['export const scratchLine = 2;'])), s.user('u4', '2026-10-10T10:30:00.000Z')] });
    return parseClaude(await discoverClaude(projects, `${repo.dir}/.git`, [repo.dir]), new Set(['src/x.ts']), (l) => l);
  };

  it.each([
    ['a deleted scratch file (no known rest)', 'scratch/gone/notes.txt', undefined],
    ['a known rest under a folder that still exists', 'vendor/src/x.ts', (dir: string) => mkdirSync(join(dir, 'vendor/src'), { recursive: true })],
  ] as const)('%s: one event under its own key, no drop', async (_name, rel, setup) => {
    const parsedWrite = await parseWrite(rel, setup);
    expect(parsedWrite.events.map((e) => e.path)).toEqual([rel]);
    expect(parsedWrite.dropped).toBe(0);
    expect(parsedWrite.partial).toEqual([]);
  });

  it('a known rest under a folder that is gone is a drop (the removed-checkout shape)', async () => {
    const parsedWrite = await parseWrite('gone/src/x.ts');
    expect(parsedWrite.events).toEqual([]);
    expect(parsedWrite.dropped).toBe(1);
  });
});

describe('#110 A: a missing cwd implies the removed checkout\'s own folder as a root, never a tracked folder (br-110 on PR #472)', () => {
  const SID = '78787878-7878-4787-8787-787878787878';
  type S = ReturnType<typeof session>;
  /** One session in a fresh mini repo, parsed with `known`: `rows` gets the checkout and a record builder for a cwd. */
  const parseRows = async (rows: (dir: string, s: (cwd: string) => S) => object[], known: string[], setup?: (dir: string) => void) => {
    const repo = miniRepo([{ id: 'root', at: '2026-10-10T08:00:00Z', path: 'README.md', lines: ['# Mini'] }], setup);
    const projects = miniClaude({ [SID]: rows(repo.dir, (cwd) => session(SID, cwd)) });
    const ing = await parseClaude(await discoverClaude(projects, `${repo.dir}/.git`, [repo.dir]), new Set(known), (l) => l);
    return { paths: ing.events.map((e) => e.path), dropped: ing.dropped };
  };
  /** A Write of `file` whose call and result records carry `s`'s cwd, at minute `m`. */
  const write = (s: S, file: string, m: number) => [s.call(`a${m}`, `2026-10-10T09:${m}:00.000Z`, 'Write', { file_path: file }),
    s.result(`u${m}`, `a${m}`, `2026-10-10T09:${m}:01.000Z`, createResult(file, [`export const writtenLine${m} = ${m};`]))];
  /** Opened in `head` (default: the checkout), then one Write of `file` from records whose cwd is `cwd` (joined as given: no normalising). */
  const writeFrom = (cwd: string, file: string, head?: string) => (dir: string, s: (cwd: string) => S) =>
    [s(head === undefined ? dir : `${dir}/${head}`).user('u0', '2026-10-10T09:00:00.000Z'), ...write(s(`${dir}/${cwd}`), `${dir}/${file}`, 30)];
  const mk = (...rels: string[]) => (dir: string) => { for (const r of rels) mkdirSync(join(dir, r), { recursive: true }); };

  it('a session that cd\'d into a tracked folder deleted since keeps its edit\'s repo path, not the folder-relative one', async () => {
    const got = await parseRows(writeFrom('pkgs/foo', 'pkgs/foo/package.json'), ['package.json', 'pkgs/foo/package.json'], mk('pkgs/bar'));
    expect(got).toEqual({ paths: ['pkgs/foo/package.json'], dropped: 0 });
  });

  it('…so the commit that landed the file is agent, never human', async () => {
    const LINES = ['{ "name": "foo-package-written-by-the-agent",', '  "version": "1.0.0-agent-written" }'];
    const repo = miniRepo([
      { id: 'root', at: '2026-10-10T08:00:00Z', path: 'package.json', lines: ['{ "name": "the-root-package-of-this-repo" }'] },
      { id: 'target', at: '2026-10-10T10:00:00Z', path: 'pkgs/foo/package.json', lines: LINES },
    ]);
    const git = gitIn(repo.dir);
    await git(['rm', '-r', '-q', 'pkgs/foo']);
    await git(['commit', '-q', '-m', 'chore: drop foo'], { GIT_AUTHOR_DATE: '2026-10-10T11:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T11:00:00Z' });
    const s = (cwd: string) => session(SID, cwd);
    const file = join(repo.dir, 'pkgs/foo/package.json');
    const projects = miniClaude({ [SID]: [s(repo.dir).user('u0', '2026-10-10T09:00:00.000Z'),
      s(join(repo.dir, 'pkgs/foo')).call('a2', '2026-10-10T09:30:00.000Z', 'Write', { file_path: file }),
      s(join(repo.dir, 'pkgs/foo')).result('u3', 'a2', '2026-10-10T09:30:01.000Z', createResult(file, LINES)),
      s(repo.dir).user('u4', '2026-10-10T10:30:00.000Z')] });
    const { snapshot: snap } = await scan({ repoDir: repo.dir, windowMonths: 24, ingest: true, claudeProjectsDir: projects, keyFor: KEY });
    expect(snap.commits.find((c) => c.sha === repo.sha['target'])!.attribution).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
  });

  it.each([['its own cwd', true], ['a later record\'s cwd', false]] as const)(
    'a cwd in a subfolder of a removed worktree (%s) roots at the worktree, so the edit keeps its repo path', async (_name, own) => {
      const cwd = '.sandboxes/n/monitoring/checkly';
      const got = await parseRows(writeFrom(cwd, `${cwd}/package.json`, own ? cwd : undefined), ['package.json', 'monitoring/checkly/package.json'], mk('.sandboxes'));
      expect(got).toEqual({ paths: ['monitoring/checkly/package.json'], dropped: 0 });
    });

  it('a cwd that exists is never a root: a new file under it keeps its repo path', async () => {
    const got = await parseRows(writeFrom('src', 'src/new.ts'), ['README.md'], mk('src'));
    expect(got).toEqual({ paths: ['src/new.ts'], dropped: 0 });
  });

  it('a deleted tracked folder is never a root: an unknown file in it is a drop, never the root\'s known file', async () => {
    const got = await parseRows(writeFrom('pkgs/foo', 'pkgs/foo/README.md'), ['README.md', 'pkgs/foo/package.json'], mk('pkgs'));
    expect(got).toEqual({ paths: [], dropped: 1 });
  });

  it('a cwd with a `.` segment is never a root, so it can\'t slip past the tracked-folder check', async () => {
    const got = await parseRows(writeFrom('./gone', './gone/README.md'), ['README.md', 'gone/a.ts']);
    expect(got).toEqual({ paths: [], dropped: 1 });
  });

  it.each([['a `..` segment', 'sub/../gone'], ['an empty segment', 'sub//gone']])('a cwd with %s is never a root, though its parent is in the repo', async (_name, cwd) => {
    const got = await parseRows(writeFrom(cwd, `${cwd}/README.md`), ['README.md', 'gone/a.ts'], mk('sub'));
    expect(got).toEqual({ paths: [], dropped: 1 });
  });

  it('a missing folder reached through a symlink out of the repo is never a root', async () => {
    const outside = realTempDir('commet-110-out-');
    const got = await parseRows(writeFrom('link/gone', 'link/gone/src/x.ts'), ['src/x.ts'], (dir) => symlinkSync(outside, join(dir, 'link')));
    expect(got).toEqual({ paths: [], dropped: 1 });
  });

  it('a root a later record implies places earlier edits too (order-free)', async () => {
    const got = await parseRows((dir, s) => [s(dir).user('u0', '2026-10-10T09:00:00.000Z'),
      ...write(s(dir), join(dir, '.sandboxes/n/src/x.ts'), 10), ...write(s(join(dir, '.sandboxes/n')), join(dir, '.sandboxes/n/src/y.ts'), 20)],
    ['src/x.ts', 'src/y.ts'], mk('.sandboxes'));
    expect(got).toEqual({ paths: ['src/x.ts', 'src/y.ts'], dropped: 0 });
  });
});
