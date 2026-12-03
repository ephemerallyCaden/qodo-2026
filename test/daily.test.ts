// #205: today's mission. The pick (src/core/daily.ts) is stable for the same day, head and fog, and changes
// with the day or the head; it never picks a clear file. On disk (src/state/daily.ts) the day's pick stays
// put once it's done, a new day picks again, and nothing reaches snapshot.json or layout.json.
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { DAILY_FILE } from '../src/core/contract/daily.js';
import { pickDaily, type DailyBody, type DailyFile } from '../src/core/daily.js';
import { EXIT } from '../src/core/errors.js';
import { fileIdOf } from '../src/core/fog/index.js';
import type { DirId, FileId } from '../src/core/snapshot/types.js';
import { openFogSource, readFog, writeQuizPass } from '../src/state/chart.js';
import { readDaily } from '../src/state/daily.js';
import { cli } from './fixtures/cli.js';
import { realTempDir } from './fixtures/tmp.js';

const f = (n: number, home: string | null, state: DailyFile['state'], newestSeq: number | null = state === 'fogged' ? n : null): DailyFile =>
  ({ fileId: `f_${String(n).padStart(12, '0')}` as FileId, path: `${home ?? ''}/${String.fromCharCode(97 + n)}.ts`, home: home as DirId | null, state, newestSeq });
const FILES = [f(1, 'd_aa', 'fogged'), f(2, 'd_aa', 'clear'), f(3, 'd_bb', 'haze'), f(4, 'd_bb', 'fogged'), f(5, 'd_cc', 'clear'), f(6, 'd_cc', 'haze'), f(7, null, 'fogged'), f(8, 'd_dd', 'clear')];
const id = (n: number) => `f_${String(n).padStart(12, '0')}` as FileId;
/** #210's mastery for FILES: each body's start list is its non-clear files, fogged first (d_dd has none). */
const MASTERY = new Map<DirId | null, DailyBody>([
  ['d_aa' as DirId, { share: 0.5, start: [id(1)] }], ['d_bb' as DirId, { share: 0, start: [id(4), id(3)] }],
  ['d_cc' as DirId, { share: 0.5, start: [id(6)] }], [null, { share: 0, start: [id(7)] }], ['d_dd' as DirId, { share: 1, start: [] }],
]);
const HEAD = 'a'.repeat(40);
const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);

describe('pickDaily', () => {
  it('is the same for the same day, head and fog', () => {
    for (const d of days) expect(pickDaily(d, HEAD, FILES, MASTERY)).toEqual(pickDaily(d, HEAD, [...FILES].reverse(), MASTERY));
  });
  it('changes with the day and with the head', () => {
    const byDay = new Set(days.map((d) => JSON.stringify(pickDaily(d, HEAD, FILES, MASTERY))));
    expect(byDay.size).toBeGreaterThan(1);
    const byHead = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((h) => JSON.stringify(pickDaily(days[0]!, h.repeat(40), FILES, MASTERY))));
    expect(byHead.size).toBeGreaterThan(1);
  });
  it('always picks a body\'s start-here top, never a clear body, and says why', () => {
    for (const d of days) {
      const p = pickDaily(d, HEAD, FILES, MASTERY)!;
      expect(p.fileId).toBe(MASTERY.get(p.home)!.start[0]);
      expect(p.home).not.toBe('d_dd');
      if (p.why === 'changed') expect(p).toMatchObject({ home: null, fileId: id(7) }); // f(7) holds the newest change
    }
    expect(new Set(days.map((d) => pickDaily(d, HEAD, FILES, MASTERY)!.why))).toEqual(new Set(['changed', 'foggiest']));
    expect(pickDaily(days[0]!, HEAD, FILES, new Map([...MASTERY].map(([h, b]) => [h, { ...b, start: [] }])))).toBeNull();
  });
  it('never picks a trivial or undrawn file: a body without a start list is no candidate, even when foggy (Qodo dcaaefad)', () => {
    // d_ee's only file is fogged but not in any start list (trivial, or not drawn): it must never be the mission.
    const files = [...FILES, f(9, 'd_ee', 'fogged', 99)];
    const mastery = new Map([...MASTERY, ['d_ee' as DirId, { share: 0, start: [] }]]);
    for (const d of days) {
      const p = pickDaily(d, HEAD, files, mastery)!;
      expect(p.home).not.toBe('d_ee');
      expect(p.fileId).not.toBe(id(9));
    }
  });
  it('"most recently changed" is the newest unreviewed change, not the oldest (Qodo adf90fc9)', () => {
    // aa's file has the newest change (9) but an old first one; bb's has one change, at 5. Newest wins: aa.
    const files = [f(1, 'd_aa', 'fogged', 9), f(4, 'd_bb', 'fogged', 5)];
    const mastery = new Map<DirId | null, DailyBody>([['d_aa' as DirId, { share: 0, start: [id(1)] }], ['d_bb' as DirId, { share: 0, start: [id(4)] }]]);
    const changed = days.map((d) => pickDaily(d, HEAD, files, mastery)!).filter((p) => p.why === 'changed');
    expect(changed.length).toBeGreaterThan(0);
    for (const p of changed) expect(p.home).toBe('d_aa');
  });
});

describe('readDaily on a scanned repo', () => {
  const dir = realTempDir('commet-daily205-');
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude-205') };
  const state = join(dir, '.git', 'commet');
  beforeAll(async () => {
    const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
    git('init', '-q', '-b', 'main');
    for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
    for (const p of ['aa/one.ts', 'aa/two.ts', 'bb/three.ts', 'README.md']) {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), `${p}\n`);
    }
    git('add', '-A');
    execFileSync('git', ['commit', '-q', '-m', 'c'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T09:00:00Z' } });
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);
  });

  it('keeps the day\'s pick, says done once it\'s passed, picks again on a new day, and leaves the scan\'s files alone', async () => {
    const snap = readFileSync(join(state, 'snapshot.json'));
    const layout = readFileSync(join(state, 'layout.json'));
    const a = await readDaily(dir, '2026-12-02');
    expect(a.mission).not.toBeNull();
    expect(a.done).toBe(false);
    expect(await readDaily(dir, '2026-12-02')).toEqual(a);
    // #210: the file is its body's "start here" top, the ranking by weight the panel and the mission use.
    const f0 = await readFog(dir);
    const i = f0.planets.findIndex((p) => p.dirId === a.mission!.home);
    const start = a.mission!.home === null ? f0.mastery.star.start : f0.mastery.planets[i]!.start;
    expect(a.mission!.fileId).toBe(start[0]!.fileId);
    expect(lstatSync(join(state, DAILY_FILE)).mode & 0o777).toBe(0o600);
    // Passing it: still today's mission, now done.
    const fog = await readFog(dir);
    expect((await writeQuizPass(await openFogSource(dir), { fileId: a.mission!.fileId, at: fog.head })).ok).toBe(true);
    const b = await readDaily(dir, '2026-12-02');
    expect(b).toEqual({ ...a, done: true });
    // A new day: a mission again, never the cleared file.
    const c = await readDaily(dir, '2026-12-03');
    expect(c.done).toBe(false);
    expect(c.mission?.fileId).not.toBe(a.mission!.fileId);
    expect(readFileSync(join(state, 'snapshot.json')).equals(snap)).toBe(true);
    expect(readFileSync(join(state, 'layout.json')).equals(layout)).toBe(true);
    expect([fileIdOf('aa/one.ts'), fileIdOf('aa/two.ts'), fileIdOf('bb/three.ts'), fileIdOf('README.md')]).toContain(c.mission!.fileId);
  });

  it('refuses a damaged daily.json as a state error, never resets it', async () => {
    writeFileSync(join(state, DAILY_FILE), '{"schemaVersion":"daily-state.1"}');
    await expect(readDaily(dir, '2026-12-04')).rejects.toMatchObject({ exitCode: EXIT.state });
    expect(readFileSync(join(state, DAILY_FILE), 'utf8')).toBe('{"schemaVersion":"daily-state.1"}');
  });

  it('refuses a mission whose path isn\'t its file id\'s as a state error, never serves it (#377)', async () => {
    const head = (await readFog(dir)).head;
    const kept = (path: string) => JSON.stringify({
      schemaVersion: 'daily-state.1', day: '2026-12-05', head, done: true,
      mission: { fileId: fileIdOf('aa/one.ts'), path, home: null, why: 'foggiest' },
    });
    writeFileSync(join(state, DAILY_FILE), kept('bb/three.ts'));
    await expect(readDaily(dir, '2026-12-05')).rejects.toMatchObject({ exitCode: EXIT.state });
    expect(readFileSync(join(state, DAILY_FILE), 'utf8')).toBe(kept('bb/three.ts'));
    // The same record with the id's own path reads.
    writeFileSync(join(state, DAILY_FILE), kept('aa/one.ts'));
    expect(await readDaily(dir, '2026-12-05')).toMatchObject({ mission: { path: 'aa/one.ts' }, done: true });
  });
});

describe('readDaily: "most recently changed" from the scan (Qodo adf90fc9)', () => {
  it('is the file whose newest unreviewed change is newest, not the one whose oldest is', async () => {
    const dir = realTempDir('commet-daily-newest-');
    const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
    git('init', '-q', '-b', 'main');
    for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
    const commit = (path: string, text: string, t: string) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
      git('add', '-A');
      execFileSync('git', ['commit', '-q', '-m', path], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: t, GIT_COMMITTER_DATE: t } });
    };
    // aa/x.ts: changed first and last; bb/y.ts: once, in between. Nothing is reviewed (no logs: all fogged).
    commit('aa/x.ts', 'x1\n', '2026-10-10T09:00:00Z');
    commit('bb/y.ts', 'y1\n', '2026-10-10T10:00:00Z');
    commit('aa/x.ts', 'x2\n', '2026-10-10T11:00:00Z');
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude-205b') })).code).toBe(0);
    const picks = [];
    for (let d = 1; d <= 20; d++) picks.push(await readDaily(dir, `2026-12-${String(d).padStart(2, '0')}`));
    const changed = picks.filter((p) => p.mission?.why === 'changed');
    expect(changed.length).toBeGreaterThan(0);
    for (const p of changed) expect(p.mission!.path).toBe('aa/x.ts');
  });
});

describe('readDaily: a done mission and a newer pick stand (Qodo d3f136c7, 6e38be61)', () => {
  const setup = async () => {
    const dir = realTempDir('commet-daily-keep-');
    const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
    git('init', '-q', '-b', 'main');
    for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
    let t = 9;
    const commit = (files: Record<string, string>) => {
      for (const [p, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), text); }
      git('add', '-A');
      const at = `2026-10-10T${String(t++).padStart(2, '0')}:00:00Z`;
      execFileSync('git', ['commit', '-q', '-m', 'c'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
      return git('rev-parse', 'HEAD');
    };
    const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude-205c') };
    const rescan = async () => expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);
    return { dir, git, commit, rescan, state: join(dir, '.git', 'commet') };
  };

  it('stays done for the day after its file mists again (Qodo d3f136c7)', async () => {
    const r = await setup();
    r.commit({ 'aa/one.ts': 'one\n', 'bb/two.ts': 'two\n' });
    await r.rescan();
    const a = await readDaily(r.dir, '2026-12-02');
    const fog = await readFog(r.dir);
    expect((await writeQuizPass(await openFogSource(r.dir), { fileId: a.mission!.fileId, at: fog.head })).ok).toBe(true);
    expect((await readDaily(r.dir, '2026-12-02')).done).toBe(true);
    // A later change mists it again the same day.
    r.commit({ [a.mission!.path]: 'changed\n' });
    await r.rescan();
    const later = await readDaily(r.dir, '2026-12-02');
    expect(later).toMatchObject({ mission: a.mission, done: true });
  });

  it('stays done for the day after its file is deleted, and a deleted file that wasn\'t done is picked again (#376)', async () => {
    const r = await setup();
    r.commit({ 'aa/one.ts': 'one\n', 'bb/two.ts': 'two\n', 'cc/three.ts': 'three\n' });
    await r.rescan();
    const a = await readDaily(r.dir, '2026-12-02');
    const fog = await readFog(r.dir);
    expect((await writeQuizPass(await openFogSource(r.dir), { fileId: a.mission!.fileId, at: fog.head })).ok).toBe(true);
    expect((await readDaily(r.dir, '2026-12-02')).done).toBe(true);
    // The done mission's file is deleted the same day: still today's mission, still done.
    r.git('rm', '-q', a.mission!.path);
    r.commit({});
    await r.rescan();
    expect(await readDaily(r.dir, '2026-12-02')).toMatchObject({ mission: a.mission, done: true });
    // A new day's mission, not done, whose file is then deleted: picked again, never the gone file.
    const b = await readDaily(r.dir, '2026-12-03');
    expect(b).toMatchObject({ done: false });
    r.git('rm', '-q', b.mission!.path);
    r.commit({});
    await r.rescan();
    const c = await readDaily(r.dir, '2026-12-03');
    expect(c.done).toBe(false);
    expect(c.mission).not.toBeNull();
    expect([a.mission!.fileId, b.mission!.fileId]).not.toContain(c.mission!.fileId);
  });

  it('a server still on an older head never overwrites the pick made at a newer one (Qodo 6e38be61)', async () => {
    const r = await setup();
    const older = r.commit({ 'aa/one.ts': 'one\n', 'bb/two.ts': 'two\n' });
    r.commit({ 'aa/three.ts': 'three\n' });
    await r.rescan();
    await readDaily(r.dir, '2026-12-02');
    const stored = readFileSync(join(r.state, DAILY_FILE), 'utf8');
    // The same repo as a server that hasn't caught up sees it: its snapshot is of the older commit.
    r.git('checkout', '-q', older);
    await r.rescan();
    await readDaily(r.dir, '2026-12-02');
    expect(readFileSync(join(r.state, DAILY_FILE), 'utf8')).toBe(stored);
  });

  it('keeps a newer pick on a file this older scan doesn\'t have, showing none until it reads that scan (Qodo b9a2c9ef, #304)', async () => {
    const r = await setup();
    const older = r.commit({ 'aa/one.ts': 'one\n', 'bb/two.ts': 'two\n' });
    const newer = r.commit({ 'aa/three.ts': 'three\n' });
    await r.rescan();
    // the day's pick, made at the newer head, is the file only that head has
    const picked = { schemaVersion: 'daily-state.1', day: '2026-12-02', head: newer, mission: { fileId: fileIdOf('aa/three.ts'), path: 'aa/three.ts', home: null, why: 'foggiest' } };
    writeFileSync(join(r.state, DAILY_FILE), JSON.stringify(picked));
    const stored = readFileSync(join(r.state, DAILY_FILE), 'utf8');
    r.git('checkout', '-q', older);
    await r.rescan();
    const view = await readDaily(r.dir, '2026-12-02');
    expect(readFileSync(join(r.state, DAILY_FILE), 'utf8'), 'the newer pick stands').toBe(stored);
    expect(view).toMatchObject({ head: older, mission: null, done: false }); // nothing on this map to start
  });
});
