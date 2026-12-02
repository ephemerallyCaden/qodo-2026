// #205: today's mission. The pick (src/core/daily.ts) is stable for the same day, head and fog, and changes
// with the day or the head; it never picks a clear file. On disk (src/state/daily.ts) the day's pick stays
// put once it's done, a new day picks again, and nothing reaches snapshot.json or layout.json.
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { DAILY_FILE } from '../src/core/contract/daily.js';
import { pickDaily, type DailyFile } from '../src/core/daily.js';
import { EXIT } from '../src/core/errors.js';
import { fileIdOf } from '../src/core/fog/index.js';
import type { DirId, FileId } from '../src/core/snapshot/types.js';
import { openFogSource, readFog, writeQuizPass } from '../src/state/chart.js';
import { readDaily } from '../src/state/daily.js';
import { cli } from './fixtures/cli.js';
import { realTempDir } from './fixtures/tmp.js';

const f = (n: number, home: string | null, state: DailyFile['state'], sinceSeq: number | null = state === 'fogged' ? n : null): DailyFile =>
  ({ fileId: `f_${String(n).padStart(12, '0')}` as FileId, path: `${home ?? ''}/${String.fromCharCode(97 + n)}.ts`, home: home as DirId | null, state, sinceSeq });
const FILES = [f(1, 'd_aa', 'fogged'), f(2, 'd_aa', 'clear'), f(3, 'd_bb', 'haze'), f(4, 'd_bb', 'fogged'), f(5, 'd_cc', 'clear'), f(6, 'd_cc', 'haze'), f(7, null, 'fogged'), f(8, 'd_dd', 'clear')];
const HEAD = 'a'.repeat(40);
const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);

describe('pickDaily', () => {
  it('is the same for the same day, head and fog', () => {
    for (const d of days) expect(pickDaily(d, HEAD, FILES)).toEqual(pickDaily(d, HEAD, [...FILES].reverse()));
  });
  it('changes with the day and with the head', () => {
    const byDay = new Set(days.map((d) => JSON.stringify(pickDaily(d, HEAD, FILES))));
    expect(byDay.size).toBeGreaterThan(1);
    const byHead = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((h) => JSON.stringify(pickDaily(days[0]!, h.repeat(40), FILES))));
    expect(byHead.size).toBeGreaterThan(1);
  });
  it('never picks a clear file or a fully clear body, and says why', () => {
    for (const d of days) {
      const p = pickDaily(d, HEAD, FILES)!;
      expect(FILES.find((x) => x.fileId === p.fileId)!.state).not.toBe('clear');
      expect(p.home).not.toBe('d_dd');
      // changed: the body of the newest fogged change (f(7) on the star); foggiest: fogged before misted within the body.
      if (p.why === 'changed') expect(p).toMatchObject({ home: null, fileId: f(7, null, 'fogged').fileId });
      else expect(['d_aa', 'd_bb', 'd_cc', null]).toContain(p.home);
    }
    expect(new Set(days.map((d) => pickDaily(d, HEAD, FILES)!.why))).toEqual(new Set(['changed', 'foggiest']));
    expect(pickDaily(days[0]!, HEAD, FILES.map((x) => ({ ...x, state: 'clear' as const })))).toBeNull();
  });
  it('takes the body\'s "start here" order when #210 gives one', () => {
    const mastery = new Map<DirId | null, { share: number; start: FileId[] }>([['d_bb' as DirId, { share: 0, start: [f(3, 'd_bb', 'haze').fileId] }],
      ['d_aa' as DirId, { share: 0.9, start: [] }], ['d_cc' as DirId, { share: 0.9, start: [] }], [null, { share: 0.9, start: [] }], ['d_dd' as DirId, { share: 1, start: [] }]]);
    const onlyHaze = FILES.map((x) => (x.state === 'fogged' ? { ...x, state: 'haze' as const, sinceSeq: null } : x)); // nothing fogged: always foggiest
    for (const d of days) {
      const p = pickDaily(d, HEAD, onlyHaze, mastery)!;
      if (p.home === 'd_bb') expect(p.fileId).toBe(f(3, 'd_bb', 'haze').fileId);
    }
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
});
