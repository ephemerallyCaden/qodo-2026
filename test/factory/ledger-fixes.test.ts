// Deferred findings-sweep fixes (factory-ledger-fixes): what a local export, a ledger or a read
// can carry into a post, the ledger or a sweep, each pinned by the issue it closes.
import { readFileSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { LABELS, sameLogin } from '../../factory/config.js';
import { emptyLedger, ingest, parseLedger, parseLocalExport, type Ledger } from '../../factory/ledger.js';
import { ledgerFile, listProposals, PROPOSAL_LIST_LIMIT, sweepsLog } from '../../factory/repeats.js';
import { assertGuardrails, finding, kinded, World, type FakeIssue } from './world.js';

const worlds: World[] = [];
const world = () => {
  const w = new World();
  worlds.push(w);
  return w;
};

afterEach(() => {
  for (const w of worlds.splice(0)) {
    assertGuardrails(w);
    w.cleanup();
  }
});

const ledger = (w: World): Ledger => JSON.parse(readFileSync(ledgerFile(w.config()), 'utf8')) as Ledger;
const proposals = (w: World): FakeIssue[] => [...w.issues.values()].filter((i) => i.labels.has(LABELS.proposal));

describe('posts (#386)', () => {
  it('a local export\'s file name reaches a post only as a safe spelling: no backticks, pipes, newlines or mentions', async () => {
    const w = world();
    w.startLedger();
    const name = 't17-local-r1`](https:__evil)|@bob\nx.json';
    w.writeExport(name, [kinded('c1', 'framing', { category: 'Correctness|@carol' })]);
    w.addOwnerPr(3, [kinded('c2', 'framing')]);
    w.addOwnerPr(20, [kinded('c3', 'framing')], { ticket: 16 });
    await w.sweep();
    const body = proposals(w)[0]!.body;
    const row = body.split('\n').find((l) => l.includes('`c1`'))!;
    expect(row).toBe('| 1 | local review (`t17-local-r1___https___evil___bob_x.json`) | `c1` | [framing] Finding c1 | Correctness\\|@\u200bcarol | `src/scan/repo.ts` |');
    expect(body).not.toContain('@bob');
    expect(body).not.toContain('@carol');
    expect(body).not.toContain('](https:__evil)');
  });
});

describe('local exports (#321)', () => {
  it('an export whose ingest fails is not marked done, so the unchanged file is read again next sweep', async () => {
    const w = world();
    w.startLedger();
    // A title that is no string: ingest can't take it.
    w.writeExport('t16-local-r1.json', [kinded('t1', 'framing', { title: { text: 'x' } as unknown as string })]);
    await w.sweep();
    expect(ledger(w).files['t16-local-r1.json']?.done).not.toBe(true);
  });
});

describe('local export findings (#319, #324, #326)', () => {
  const exp = (findings: unknown[]) => JSON.stringify({
    findings, finding_state: { complete: true }, meta: { coverage: { complete: true }, run: { effort: { effective: 'standard' } } },
  });

  it.each([
    ['an id with path separators (#319)', { id: '../../../../escape' }, 'a finding id is not a plain token'],
    ['an id with white space (#326)', { id: 'a1 a2' }, 'a finding id is not a plain token'],
    ['an object title (#324)', { id: 'x1', title: { t: 1 } }, "a finding's title is not text"],
    ['an array description (#324)', { id: 'x1', description: ['d'] }, "a finding's description is not text"],
    ['a numeric category (sibling)', { id: 'x1', category: 3 }, "a finding's category is not text"],
    ['a location that is no path (sibling)', { id: 'x1', location: { file_path: 7 } }, "a finding's location is not a path"],
  ])('an export with %s is partial: never ingested, read again', (_, f, why) => {
    expect(parseLocalExport(exp([f]))).toEqual({ kind: 'partial', why });
  });

  it('a plain-token id and text fields (or none) are an export', () => {
    expect(parseLocalExport(exp([{ id: 'c1d9bc14-fb75-4b48', title: 't', description: null, location: { file_path: 'src/a.ts' } }]))).toMatchObject({ kind: 'export' });
  });

  it('a sweep keeps such an export out of the ledger and its posts folder, and goes on', async () => {
    const w = world();
    w.startLedger();
    w.writeExport('t16-local-r1.json', [kinded('../../../../escape', 'framing'), kinded('a b', 'framing')]);
    const s = await w.sweep();
    expect(s).toMatchObject({ state: 'ok', exportsPartial: ['t16-local-r1.json'], newFindings: 0 });
    expect(Object.keys(ledger(w).findings)).toEqual([]);
  });

  it('a PR read with a non-text title is taken as an empty title, not a crash (sibling of #324)', async () => {
    const w = world();
    w.startLedger();
    w.addOwnerPr(3, [finding('p1', { title: { t: 1 } as unknown as string, description: 42 as unknown as string })]);
    const s = await w.sweep();
    expect(s.state).toBe('ok');
    expect(ledger(w).findings['p1']).toMatchObject({ title: '', description: '' });
  });
});

describe('a damaged ledger (#357)', () => {
  /** A good ledger: one PR, one export, one finding in one group. */
  const good = (): Ledger => {
    const l = emptyLedger('2000-01-01T00:00:00.000Z');
    l.prs['3'] = { number: 3, head: 'feature/x', tickets: [16], readAt: null, lastReviewAt: null };
    l.files['t16-local-r1.json'] = { size: 1, mtimeMs: 1, done: true };
    ingest(l, 'pr:3', [finding('a1')], () => '2026-11-04T00:00:00.000Z');
    l.groups['g-a1'] = { id: 'g-a1', mistake: 'M.', issue: null, reported: [], draft: null, draftAttempts: 0 };
    l.findings['a1']!.group = 'g-a1';
    return l;
  };
  type Edit = (l: Record<string, Record<string, Record<string, unknown>>>) => void;

  it('a good one parses', () => expect(parseLedger(JSON.stringify(good()))).not.toBeNull());

  it.each<[string, Edit]>([
    ['a group with no reported list', (l) => { delete l['groups']!['g-a1']!['reported']; }],
    ['a group whose issue is no number', (l) => { l['groups']!['g-a1']!['issue'] = '200'; }],
    ['a group filed under another id', (l) => { l['groups']!['g-a1']!['id'] = 'g-b2'; }],
    ['a PR with no tickets list (sibling)', (l) => { delete l['prs']!['3']!['tickets']; }],
    ['a file entry with no done flag (sibling)', (l) => { delete l['files']!['t16-local-r1.json']!['done']; }],
    ['a finding with no title (sibling)', (l) => { delete l['findings']!['a1']!['title']; }],
    ['a finding with a non-numeric attempt count (sibling)', (l) => { l['findings']!['a1']!['judgeAttempts'] = 'x'; }],
  ])('%s is a damaged ledger', (_, edit) => {
    const l = good() as unknown as Record<string, Record<string, Record<string, unknown>>>;
    edit(l);
    expect(parseLedger(JSON.stringify(l))).toBeNull();
  });

  it('a sweep over a group with no reported list stops naming the ledger as damaged, and never resets it', async () => {
    const w = world();
    w.startLedger();
    const l = good() as unknown as Record<string, Record<string, Record<string, unknown>>>;
    delete l['groups']!['g-a1']!['reported'];
    const text = JSON.stringify(l);
    writeFileSync(ledgerFile(w.config()), text);
    const s = await w.sweep();
    expect(s).toMatchObject({ state: 'error', reason: expect.stringContaining('the findings ledger is damaged (unreadable)') });
    expect(readFileSync(ledgerFile(w.config()), 'utf8')).toBe(text);
  });
});

describe('dating (#329)', () => {
  it('a finding first seen undated takes the time a later read gives it, and stops being history', () => {
    const l = emptyLedger('2026-11-05T00:00:00.000Z');
    ingest(l, 'file:t16-local-r1.json', [finding('u1'), finding('old')], () => null);
    expect([l.findings['u1']!.seed, l.findings['old']!.seed]).toEqual([true, true]);
    ingest(l, 'pr:20', [finding('u1'), finding('old')], (f) => (f.id === 'u1' ? '2026-11-08T00:00:00.000Z' : '2026-11-01T00:00:00.000Z'));
    expect(l.findings['u1']).toMatchObject({ reviewedAt: '2026-11-08T00:00:00.000Z', seed: false });
    expect(l.findings['old']).toMatchObject({ reviewedAt: '2026-11-01T00:00:00.000Z', seed: true });
    // A known time is never moved.
    ingest(l, 'pr:21', [finding('u1')], () => '2026-11-30T00:00:00.000Z');
    expect(l.findings['u1']!.reviewedAt).toBe('2026-11-08T00:00:00.000Z');
  });

  it('a group made only of findings first seen undated can be proposed once PR reads date them', async () => {
    const w = world();
    w.startLedger();
    for (const [t, id] of [[16, 'a1'], [17, 'a2'], [18, 'a3']] as const) w.writeExport(`t${t}-local-r1.json`, [kinded(id, 'framing')], { undated: true });
    expect((await w.sweep()).proposed).toEqual([]);
    for (const [n, t, id] of [[20, 16, 'a1'], [21, 17, 'a2'], [22, 18, 'a3']] as const) w.addOwnerPr(n, [kinded(id, 'framing')], { ticket: t, startedAt: '2026-11-08T00:00:00Z' });
    expect((await w.sweep()).proposed).toEqual([200]);
  });
});

describe('the owner\'s login (#322)', () => {
  it('a slug spelled with other capitals than the login still reads, proposes and comments as the owner', async () => {
    const w = world();
    w.startLedger();
    w.addOwnerPr(3, [kinded('a1', 'framing')]);
    w.addOwnerPr(20, [kinded('a2', 'framing'), kinded('a3', 'framing')], { ticket: 16 });
    const cfg = { owner: 'OWNER' };
    expect(await w.sweep({}, cfg)).toMatchObject({ prsRead: 2, proposed: [200] });
    w.addOwnerPr(30, [kinded('a4', 'framing')], { ticket: 25 });
    expect(await w.sweep({}, cfg)).toMatchObject({ commented: [200] });
    // A comment posted but not saved is still found by the case-folded read, so never posted twice.
    const l = ledger(w);
    l.groups['g-a1']!.reported = ['a1', 'a2', 'a3'];
    writeFileSync(ledgerFile(w.config()), JSON.stringify(l));
    expect(await w.sweep({}, cfg)).toMatchObject({ commented: [] });
    expect(w.issues.get(200)!.comments).toHaveLength(1);
  });

  it('logins match ignoring case only', () => {
    expect([sameLogin('ephemerallyCaden', 'ephemerallycaden'), sameLogin('owner', 'owner2'), sameLogin(undefined, 'owner')]).toEqual([true, false, false]);
  });
});

describe('a full proposal list (#332)', () => {
  /** `n` rule proposals by the owner, closed unless `open`. */
  const fill = (w: World, n: number, open = false) => {
    for (let i = 0; i < n; i++) {
      w.addIssue(1000 + i, {
        title: `Rule proposal: R${i}`, labels: new Set([LABELS.proposal]), labeler: null, state: open ? 'OPEN' : 'CLOSED',
        body: `**The shared mistake:** M${i}.\n<!-- commet-rule-proposal g-old${i} -->\n`,
      });
    }
  };

  it('a list at its limit is never taken as every proposal: no issue opens, and the log says why', async () => {
    const w = world();
    w.startLedger();
    fill(w, PROPOSAL_LIST_LIMIT);
    w.addOwnerPr(3, [kinded('a1', 'framing')]);
    w.addOwnerPr(20, [kinded('a2', 'framing'), kinded('a3', 'framing')], { ticket: 16 });
    expect((await w.sweep()).proposed).toEqual([]);
    expect(w.callsTo('gh').filter((c) => c.args[1] === 'create')).toHaveLength(0);
    expect(w.readLog(sweepsLog(w.config())).find((e) => e['event'] === 'findings-post-failed'))
      .toMatchObject({ action: 'list proposals', why: 'the list reached its 1000 limit and may be cut off' });
  });

  it('one short of it, the sweep proceeds', async () => {
    const w = world();
    w.startLedger();
    fill(w, PROPOSAL_LIST_LIMIT - 1);
    w.addOwnerPr(3, [kinded('a1', 'framing')]);
    w.addOwnerPr(20, [kinded('a2', 'framing'), kinded('a3', 'framing')], { ticket: 16 });
    expect((await w.sweep()).proposed).toHaveLength(1);
  });

  it('`factory proposals` refuses to rank a full list (sibling)', async () => {
    const w = world();
    fill(w, PROPOSAL_LIST_LIMIT, true);
    const r = await listProposals(w.config(), { exec: w.exec, clock: w.clock, env: {}, print: () => {} });
    expect(r).toEqual({ ok: false, reason: 'the open rule proposals reached the list\'s 1000 limit, so a ranking would leave some out' });
  });
});
