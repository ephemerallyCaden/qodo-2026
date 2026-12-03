// Deferred findings-sweep fixes (factory-ledger-fixes): what a local export, a ledger or a read
// can carry into a post, the ledger or a sweep, each pinned by the issue it closes.
import { chmodSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findingsDir, LABELS, sameLogin } from '../../factory/config.js';
import { emptyLedger, ingest, membersByGroup, parseLedger, parseLocalExport, type Ledger } from '../../factory/ledger.js';
import { ledgerFile, listProposals, PROPOSAL_LIST_LIMIT, STUCK_AFTER, summaryLines, sweepsLog } from '../../factory/repeats.js';
import { assertGuardrails, fail, finding, judgeOut, kinded, kindJudge, ok, SLUG, World, type FakeIssue } from './world.js';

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
  // The ingest-throws case is test/factory/ledger-ingest-throws.test.ts: since #324 no parsed input makes ingest throw.
  it('a partial export is recorded as not done, and read again', async () => {
    const w = world();
    w.startLedger();
    w.writeExport('t16-local-r1.json', [kinded('t1', 'framing', { title: { text: 'x' } as unknown as string })]);
    await w.sweep();
    expect(ledger(w).files['t16-local-r1.json']).toMatchObject({ done: false });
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

describe('a PR too big for one extended read (#244)', () => {
  const TRUNCATED = ok('{"qar_operation_result_truncated":true,"byte_size":617161,"max_bytes":262144}\ntrace 1\n');
  /** PR #93 as Qodo serves it: the extended read truncated, the compact one whole (no review history, no dismissal reasons). */
  const big = (w: World, compact: () => ReturnType<typeof ok> = () => ok(JSON.stringify({
    pr_url: `https://github.com/${SLUG}/pull/93`, finding_count: 3,
    findings: [
      { ...kinded('g1', 'guard'), attribution_status: 'pending' }, { ...kinded('g2', 'guard'), attribution_status: 'implemented' },
      { ...kinded('g3', 'guard'), attribution_status: 'dismissed' },
    ],
    review_session: { run_id: 9, status: 'completed', commit_sha: 'c'.repeat(40), started_at: '2026-11-27T11:15:01.736295Z', review_complete: true },
  }))) => w.addOwnerPr(93, [], { ticket: 90, over: { review: (args: string[]) => (args.includes('--extended') ? TRUNCATED : compact()) } });
  const events = (w: World, name: string) => w.readLog(sweepsLog(w.config())).filter((e) => e['event'] === name);

  it('still gets its findings into the ledger through the compact read, and never counts that read as whole', async () => {
    const w = world();
    w.startLedger();
    big(w);
    const s = await w.sweep();
    expect(s).toMatchObject({ prsFailed: [], prsRead: 1, newFindings: 2 });
    const l = ledger(w);
    expect(Object.keys(l.findings).sort()).toEqual(['g1', 'g2']);
    // A dismissal of unknown reason waits for a read that says why: never counted as a possible false positive.
    expect(l.findings['g3']).toBeUndefined();
    expect(l.prs['93']).toMatchObject({ readAt: null, stuck: { why: expect.stringContaining('findings read truncated'), sweeps: 1 } });
    // The extended read first, then the compact one.
    expect(w.callsTo('qodo').map((c) => c.args.includes('--extended'))).toEqual([true, false]);
  });

  it('a compact read never resets a known false positive', async () => {
    const w = world();
    w.startLedger();
    const pr = w.addOwnerPr(93, [kinded('g1', 'guard', { dismiss_reason: 'false_positive' })], { ticket: 90 });
    await w.sweep();
    expect(ledger(w).findings['g1']!.falsePositive).toBe(true);
    pr.review = (args: string[]) => (args.includes('--extended') ? TRUNCATED : ok(JSON.stringify({ findings: [{ ...kinded('g1', 'guard'), attribution_status: 'dismissed' }], review_session: null })));
    pr.updatedAt = '2026-11-30T00:00:00Z';
    await w.sweep();
    expect(ledger(w).findings['g1']!.falsePositive).toBe(true);
  });

  it('read in part every sweep, it is logged once with its reason and named in each summary after', async () => {
    const w = world();
    w.startLedger();
    big(w);
    const sums = [];
    for (let i = 0; i < STUCK_AFTER + 1; i++) sums.push(await w.sweep());
    expect(events(w, 'findings-read-stuck')).toEqual([expect.objectContaining({ pr: 93, sweeps: STUCK_AFTER, why: expect.stringContaining('findings read truncated') })]);
    expect(sums.map((x) => x.stuck.length)).toEqual([0, 0, 1, 1]);
    expect(summaryLines(sums[3]!).join('\n')).toContain('PR #93 has been read in part or not at all for 3+ sweeps: findings read truncated');
  });

  it('when the compact read fails too it is a failed read, reported as stuck all the same, and a whole read clears it', async () => {
    const w = world();
    w.startLedger();
    const pr = big(w, () => fail());
    for (let i = 0; i < STUCK_AFTER; i++) expect((await w.sweep()).prsFailed).toEqual([93]);
    expect(events(w, 'findings-read-stuck')).toEqual([expect.objectContaining({ pr: 93, why: 'qodo output truncated; qodo exit 1 (compact read)' })]);
    pr.review = { runs: [{ run_id: 1, commit_sha: pr.headOid, started_at: '2026-11-08T00:00:00Z', status: 'completed', review_effort: 'standard' }], findings: [] };
    expect((await w.sweep()).stuck).toEqual([]);
    expect(ledger(w).prs['93']!.stuck).toBeNull();
  });
});

describe('adoption first (#327, fixed by PR #391)', () => {
  it('adopts the issue a lost ledger write left behind before any model call or rule search, so neither being down blocks it', async () => {
    const w = world();
    w.startLedger();
    w.addOwnerPr(3, [kinded('a1', 'framing')]);
    w.addOwnerPr(20, [kinded('a2', 'framing'), kinded('a3', 'framing')], { ticket: 16 });
    await w.sweep();
    // The create went out; the ledger write after it, draft included, was lost.
    const l = ledger(w);
    Object.assign(l.groups['g-a1']!, { issue: null, reported: [], draft: null });
    writeFileSync(ledgerFile(w.config()), JSON.stringify(l));
    w.rules = null;
    w.judge = () => fail();
    const calls = w.calls.length;
    const s = await w.sweep();
    expect(s.proposed).toEqual([]);
    expect(ledger(w).groups['g-a1']).toMatchObject({ issue: 200, reported: ['a1', 'a2', 'a3'] });
    expect(proposals(w)).toHaveLength(1);
    const after = w.calls.slice(calls);
    expect(after.filter((c) => c.cmd.endsWith('claude'))).toHaveLength(0);
    expect(after.filter((c) => c.cmd.endsWith('qodo') && c.args[1] === 'rules')).toHaveLength(0);
  });
});

describe('the sweep\'s records are private (sibling of #335)', () => {
  const mode = (path: string) => statSync(path).mode & 0o777;

  it('the findings, posts and garbled folders are 0700 and the ledger, posts and samples 0600, also over folders made before', async () => {
    const w = world();
    w.startLedger();
    const dir = findingsDir(w.config());
    // Folders a sweep before this change made with the umask's 0755.
    mkdirSync(join(dir, 'posts'), { recursive: true });
    chmodSync(dir, 0o755);
    chmodSync(join(dir, 'posts'), 0o755);
    w.addOwnerPr(3, [kinded('a1', 'framing')]);
    w.addOwnerPr(20, [kinded('a2', 'framing'), kinded('a3', 'framing')], { ticket: 16 });
    // One garbled answer first, so a sample is kept.
    let first = true;
    w.judge = (wd, call) => {
      if (first && !call.schema.properties?.['rule']) {
        first = false;
        return judgeOut({ assignments: [] });
      }
      return kindJudge(wd, call);
    };
    expect((await w.sweep()).proposed).toEqual([200]);
    for (const d of [dir, join(dir, 'posts'), join(dir, 'garbled')]) expect(mode(d), d).toBe(0o700);
    const files = [ledgerFile(w.config()), ...['posts', 'garbled'].flatMap((d) => readdirSync(join(dir, d)).map((f) => join(dir, d, f)))];
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const f of files) expect(mode(f), f).toBe(0o600);
  });
});

describe('prototype keys (#439)', () => {
  it('a finding id like `constructor` or `toString` is a finding of its own, from an export or a PR read', async () => {
    const w = world();
    w.startLedger();
    w.writeExport('t16-local-r1.json', [kinded('constructor', 'framing')]);
    w.addOwnerPr(3, [kinded('toString', 'framing'), kinded('valueOf', 'framing')]);
    const s = await w.sweep();
    expect(s).toMatchObject({ state: 'ok', exportsPartial: [], newFindings: 3 });
    const l = ledger(w);
    expect(l.files['t16-local-r1.json']).toMatchObject({ done: true });
    expect(Object.keys(l.findings).sort()).toEqual(['constructor', 'toString', 'valueOf']);
    expect(l.findings['constructor']!.origins).toEqual(['file:t16-local-r1.json']);
  });

  it('a finding in a group the ledger lacks is damage, though the group is named like an Object key', () => {
    const l = emptyLedger('2000-01-01T00:00:00.000Z');
    ingest(l, 'pr:3', [finding('a1')], () => null);
    l.findings['a1']!.group = 'toString';
    expect(parseLedger(JSON.stringify(l))).toBeNull();
  });
});

describe('compact-read dismissals are held back, counted, never dropped silently (#439)', () => {
  const TRUNC = ok('{"qar_operation_result_truncated":true,"byte_size":617161,"max_bytes":262144}\n');
  const compact = (findings: object[]) => ok(JSON.stringify({ findings, review_session: { status: 'completed', commit_sha: 'c'.repeat(40), started_at: '2026-11-27T11:15:01Z' } }));

  it('new dismissed findings are counted in the read log and the summary', async () => {
    const w = world();
    w.startLedger();
    w.addOwnerPr(93, [], { ticket: 90, over: { review: (args: string[]) => (args.includes('--extended') ? TRUNC : compact([
      { ...kinded('g1', 'guard'), attribution_status: 'pending' }, { ...kinded('g2', 'guard'), attribution_status: 'dismissed' }, { ...kinded('g3', 'guard'), attribution_status: 'dismissed' },
    ])) } });
    const s = await w.sweep();
    expect(s).toMatchObject({ newFindings: 1, heldBack: 2 });
    expect(w.readLog(sweepsLog(w.config())).find((e) => e['event'] === 'findings-read')).toMatchObject({ pr: 93, new: 1, heldBack: 2 });
    expect(summaryLines(s).join('\n')).toContain('2 finding(s) dismissed with no reason in a compact read, held back from groups until an extended read says why');
  });

  it('a known finding a compact read shows dismissed leaves its group until an extended read gives the reason', async () => {
    const w = world();
    w.startLedger();
    const pr = w.addOwnerPr(93, [kinded('g1', 'guard')], { ticket: 90 });
    w.addOwnerPr(94, [kinded('g2', 'guard'), kinded('g3', 'guard')], { ticket: 91 });
    await w.sweep();
    expect(ledger(w).findings['g1']!.group).toBe('g-g1');
    pr.review = (args: string[]) => (args.includes('--extended') ? TRUNC : compact([{ ...kinded('g1', 'guard'), attribution_status: 'dismissed' }]));
    pr.updatedAt = '2026-11-30T00:00:00Z';
    const s = await w.sweep();
    expect(s.heldBack).toBe(1);
    expect(ledger(w).findings['g1']).toMatchObject({ dismissalUnknown: true, falsePositive: false });
    expect(membersByGroup(ledger(w)).get('g-g1')!.map((f) => f.id)).toEqual(['g2', 'g3']);
    // An extended read says why: an intentional dismissal counts again.
    pr.review = { runs: [{ run_id: 1, commit_sha: pr.headOid, started_at: '2026-11-08T00:00:00Z', status: 'completed', review_effort: 'standard' }],
      findings: [{ ...kinded('g1', 'guard'), git_sha: pr.headOid, dismiss_reason: 'intentional' }] };
    pr.updatedAt = '2026-12-01T00:00:00Z';
    await w.sweep();
    expect(ledger(w).findings['g1']!.dismissalUnknown).toBeUndefined();
  });
});
