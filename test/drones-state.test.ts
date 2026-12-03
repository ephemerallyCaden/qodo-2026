// readDrones (#80 AC 3/4): the glue reads the same snapshot/layout pair as the fog, and places a
// session on the planet the fog gives its files. readDroneDetail (#148 AC 2-3): one session's files and
// timeline from the same pair. A throwaway repo and state dir, scanned in-process.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT } from '../src/core/errors.js';
import { fileIdOf, homes } from '../src/core/fog/index.js';
import type { Session, SnapshotV02 } from '../src/core/snapshot/types.js';
import { writeAtomic } from '../src/state/io.js';
import { DETAIL_BUCKETS } from '../src/core/contract/drones.js';
import { sessionKey } from '../src/core/hash.js';
import { openFogSource, readDroneDetail, readDrones, readFog } from '../src/state/chart.js';
import { cli } from './fixtures/cli.js';
import { createResult, miniClaude, miniRepo, session } from './fixtures/mini.js';

const SID = '78787878-7878-4878-8878-787878787878';
const SID2 = '79797979-7979-4979-8979-797979797979';
const at = (t: string) => `2026-10-10T${t}.000Z`;
const L = (tag: string) => [1, 2, 3].map((i) => `export const ${tag}${i} = ${i};`);

function setup() {
  const files = { 'src/a.ts': L('a'), 'src/b.ts': L('b'), 'README.md': ['# Readme', 'A root file.', 'Third line.'] };
  const repo = miniRepo(Object.entries(files).map(([path, lines], i) => ({ id: `c${i}`, at: at(`09:0${i}:00`).replace('.000Z', 'Z'), path, lines })));
  const edit = (s: ReturnType<typeof session>, n: number, t: string, path: string) => [
    s.call(`a${n}`, at(t), 'Write', { file_path: join(repo.dir, path) }),
    s.result(`r${n}`, `a${n}`, at(t.replace(/:(\d\d)$/, (_, x: string) => `:${String(Number(x) + 1).padStart(2, '0')}`)), createResult(join(repo.dir, path), files[path as keyof typeof files])),
  ];
  const s1 = session(SID, repo.dir);
  const s2 = session(SID2, repo.dir);
  const projects = miniClaude({
    [SID]: [s1.user('u1', at('08:00:00')), ...edit(s1, 1, '08:10:10', 'src/a.ts'), ...edit(s1, 2, '08:20:10', 'src/b.ts'), s1.user('u9', at('08:30:00'))],
    [SID2]: [s2.user('v1', at('08:40:00')), ...edit(s2, 3, '08:50:10', 'README.md'), s2.user('v9', at('08:55:00'))],
  });
  const run = (...args: string[]) => cli(args, repo.dir, { CLAUDE_CONFIG_DIR: dirname(projects) });
  return { repo, run, state: join(repo.dir, '.git/commet') };
}

describe('readDroneDetail on a scanned repo (#148)', () => {
  it("lists a session's files with their edits and puts its first and last edit at the ends of its timeline", async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const head = (await readDrones(r.repo.dir)).head;
    const d = await readDroneDetail(r.repo.dir, { key: sessionKey('claude-code', SID), at: head });
    const buckets = new Array<number>(DETAIL_BUCKETS).fill(0);
    buckets[0] = 1;
    buckets[DETAIL_BUCKETS - 1] = 1;
    expect(d).toEqual({
      ok: true, schemaVersion: 'drone-detail.1', head, key: sessionKey('claude-code', SID), startedAt: '2026-10-10T08:10:10Z', endedAt: '2026-10-10T08:20:10Z',
      files: [{ fileId: fileIdOf('src/a.ts'), path: 'src/a.ts', edits: 1 }, { fileId: fileIdOf('src/b.ts'), path: 'src/b.ts', edits: 1 }],
      otherFiles: 0, otherEdits: 0, buckets, spanMs: 600_000, needsRescan: false,
    });
  });

  it('answers unknown-head for another head, and no-such-session for a key the snapshot lacks', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const head = (await readDrones(r.repo.dir)).head;
    expect(await readDroneDetail(r.repo.dir, { key: sessionKey('claude-code', SID), at: 'f'.repeat(40) })).toEqual({ ok: false, error: 'unknown-head', head });
    expect(await readDroneDetail(r.repo.dir, { key: 's_00000000000000', at: head })).toEqual({ ok: false, error: 'no-such-session' });
  });

  it('a session with damaged edit counts is a state error, not an internal one (Qodo 7105505d)', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const file = join(r.state, 'snapshot.json');
    const snap = JSON.parse(readFileSync(file, 'utf8')) as SnapshotV02;
    const key = sessionKey('claude-code', SID);
    snap.sessions.find((s) => s.key === key)!.fileEdits = [null as never];
    writeAtomic(file, JSON.stringify(snap));
    await expect(readDroneDetail(r.repo.dir, { key, at: snap.repo.head })).rejects.toMatchObject({ exitCode: EXIT.state, message: expect.stringMatching(/damaged.*run `commet scan`/) });
  });

  it('a null session entry is a state error for the detail and for the drone list, not an internal one (Qodo PR #167 af483acc)', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const file = join(r.state, 'snapshot.json');
    const snap = JSON.parse(readFileSync(file, 'utf8')) as SnapshotV02;
    (snap.sessions as unknown[]).unshift(null);
    writeAtomic(file, JSON.stringify(snap));
    const damaged = { exitCode: EXIT.state, message: expect.stringMatching(/damaged.*run `commet scan`/) };
    await expect(readDroneDetail(r.repo.dir, { key: sessionKey('claude-code', SID), at: snap.repo.head })).rejects.toMatchObject(damaged);
    await expect(readDrones(r.repo.dir)).rejects.toMatchObject(damaged);
  });

  it('a session the view would refuse, or two with one key, is a state error for the list and the detail, never a 200 (#342, Qodo 9258014d, 893fe401)', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const file = join(r.state, 'snapshot.json');
    const good = readFileSync(file, 'utf8');
    const key = sessionKey('claude-code', SID);
    const damaged = { exitCode: EXIT.state, message: expect.stringMatching(/damaged.*run `commet scan`/) };
    const cases: [string, (snap: SnapshotV02) => void][] = [
      ['no seed', (snap) => { delete (snap.sessions[0] as Partial<Session>).seed; }],
      ['no tool', (snap) => { delete (snap.sessions[0] as Partial<Session>).tool; }],
      ['a bad kind', (snap) => { (snap.sessions[0] as unknown as Record<string, unknown>)['kind'] = 'robot'; }],
      ['an untimed end', (snap) => { snap.sessions[0]!.endedAt = 'yesterday'; }],
      ['two sessions with one key', (snap) => { snap.sessions.push({ ...snap.sessions.find((x) => x.key === key)! }); }],
    ];
    for (const [name, damage] of cases) {
      const snap = JSON.parse(good) as SnapshotV02;
      damage(snap);
      writeAtomic(file, JSON.stringify(snap));
      await expect(readDrones(r.repo.dir), name).rejects.toMatchObject(damaged);
      await expect(readDroneDetail(r.repo.dir, { key, at: snap.repo.head }), name).rejects.toMatchObject(damaged);
    }
    writeAtomic(file, good);
    expect((await readDrones(r.repo.dir)).sessions).toHaveLength(2);
  });

  it('a snapshot without sessions is a state error, as for the drone list', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const file = join(r.state, 'snapshot.json');
    const damaged = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    const head = (damaged['repo'] as { head: string }).head;
    delete damaged['sessions'];
    writeAtomic(file, JSON.stringify(damaged));
    await expect(readDroneDetail(r.repo.dir, { key: sessionKey('claude-code', SID), at: head })).rejects.toMatchObject({ exitCode: EXIT.state });
  });
});

describe('readDrones on a scanned repo', () => {
  it('places each session on the planet the fog gives its files, from the fog\'s own pair', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const v = await readDrones(r.repo.dir);
    const snap = JSON.parse(readFileSync(join(r.state, 'snapshot.json'), 'utf8')) as SnapshotV02;
    const fog = await readFog(r.repo.dir);
    const { base } = await openFogSource(r.repo.dir);
    expect(v.head).toBe(fog.head);
    expect(v.head).toBe(snap.repo.head);
    expect(v).toMatchObject({ needsRescan: false, total: snap.sessions.length });
    const planet = base.home.get(fileIdOf('src/a.ts'));
    expect(planet).toBe(base.home.get(fileIdOf('src/b.ts')));
    expect(planet).not.toBeNull();
    expect(base.home.get(fileIdOf('README.md'))).toBeNull();
    expect(base.home).toEqual(homes(snap, []));
    // Each session's home is the fog map's answer for the files it edited.
    const homeOf = (id: string) => v.sessions.find((s) => s.key === snap.sessions.find((x) => x.files.includes(fileIdOf(id)))!.key)!.home;
    expect(homeOf('src/a.ts')).toBe(planet);
    expect(homeOf('src/b.ts')).toBe(planet);
    expect(homeOf('README.md')).toBe('star');
    expect(v.placed).toBe(2);
  });

  it('refuses a snapshot and layout from different scans, as the fog does (#64)', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const snapshotA = readFileSync(join(r.state, 'snapshot.json'));
    writeFileSync(join(r.repo.dir, 'src/c.ts'), L('c').join('\n') + '\n');
    // A second scan at a new head, then the first scan's snapshot put back beside its layout.
    execFileSync('git', ['add', '-A'], { cwd: r.repo.dir });
    execFileSync('git', ['commit', '-q', '-m', 'second'], { cwd: r.repo.dir, env: { ...process.env, GIT_COMMITTER_DATE: '2026-10-11T09:00:00Z', GIT_AUTHOR_DATE: '2026-10-11T09:00:00Z' } });
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    writeFileSync(join(r.state, 'snapshot.json'), snapshotA, { mode: 0o600 });
    const msg = async (f: () => Promise<unknown>) => await f().then(() => 'ok', (e: Error) => e.message);
    const fogMsg = await msg(() => readFog(r.repo.dir));
    expect(fogMsg).toMatch(/come from different scans/);
    expect(await msg(() => readDrones(r.repo.dir))).toBe(fogMsg);
    const head = (JSON.parse(snapshotA.toString('utf8')) as SnapshotV02).repo.head;
    expect(await msg(() => readDroneDetail(r.repo.dir, { key: sessionKey('claude-code', SID), at: head }))).toBe(fogMsg);
  });

  it('a snapshot without sessions is a state error, not an internal one (Qodo r1)', async () => {
    const r = setup();
    expect((await r.run('scan', '--no-root')).code).toBe(0);
    const file = join(r.state, 'snapshot.json');
    const damaged = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    delete damaged['sessions'];
    writeAtomic(file, JSON.stringify(damaged));
    await expect(readDrones(r.repo.dir)).rejects.toMatchObject({ exitCode: EXIT.state, message: expect.stringMatching(/damaged.*run `commet scan`/) });
  });
});
