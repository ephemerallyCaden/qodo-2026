// The findings sweep learning from its own record (factory-learning AC1–AC5): a cap on open
// proposals, one proposal per mistake, a score to rank them by, enforce-as-code-first drafts, and
// a judge whose failures are retried once, named and never counted as a decision.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { defaults, findingsDir, LABELS } from '../../factory/config.js';
import { draftCall, Garbled, groupCall, parseDraft, parseGroupAnswer, parseMatch, type CatalogueGroup } from '../../factory/judge.js';
import type { Ledger, LedgerFinding } from '../../factory/ledger.js';
import { proposalScore } from '../../factory/proposal.js';
import { ledgerFile, listProposals, summaryLines, sweepsLog } from '../../factory/repeats.js';
import { acceptanceCriteria } from '../../factory/ticket.js';
import { assertGuardrails, DRAFT, judgeOut, kinded, kindJudge, World, type FakeIssue, type JudgeSeen } from './world.js';

interface GarbledCase { name: string; finding: { id: string; title: string; category: string; description: string }; answer: unknown; why: string }
/** Real inputs that garbled, with reconstructed answers (see its note). */
const garbledFixture = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures/judge-garbled.json'), 'utf8')) as {
  groups: CatalogueGroup[]; oldGroupSchema: Record<string, unknown>; cases: GarbledCase[];
};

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

const DAY = 24 * 60 * 60_000;
const ledger = (w: World): Ledger => JSON.parse(readFileSync(ledgerFile(w.config()), 'utf8')) as Ledger;
const events = (w: World, name: string) => w.readLog(sweepsLog(w.config())).filter((e) => e['event'] === name);
const kindOfCall = (c: { args: string[] }) => {
  const schema = JSON.parse(c.args[c.args.indexOf('--json-schema') + 1]!) as JudgeSeen['schema'];
  return schema.properties?.['rule'] ? 'draft' : schema.properties?.['match'] ? 'match' : 'group';
};
const judgeKinds = (w: World) => w.callsTo('claude').filter((c) => c.args.includes('--json-schema')).map(kindOfCall);
const creates = (w: World) => w.callsTo('gh').filter((c) => c.args[0] === 'issue' && c.args[1] === 'create');
const proposals = (w: World): FakeIssue[] => [...w.issues.values()].filter((i) => i.labels.has(LABELS.proposal));

/** Framing findings on PR #3 (no ticket) and PR #20 (ticket #16): 3 of them, across 2 sources. */
function framing(w: World): void {
  w.addOwnerPr(3, [kinded('a1', 'framing')], { startedAt: '2026-11-04T11:34:32.697940Z' });
  w.addOwnerPr(20, [kinded('a2', 'framing'), kinded('a3', 'framing')], { ticket: 16, startedAt: '2026-11-06T19:20:00.000000Z' });
}

/** A filed proposal of some other mistake, as the sweep's own body would read. */
function filed(w: World, n: number, over: Partial<FakeIssue> & { mistake?: string } = {}): FakeIssue {
  const { mistake = `Mistake number ${n}.`, ...rest } = over;
  return w.addIssue(n, {
    title: `Rule proposal: Rule ${n}`, labels: new Set([LABELS.proposal]), labeler: null,
    body: `Found.\n\n**The shared mistake:** ${mistake}\n\n## Acceptance criteria\n1. x\n\n<!-- commet-rule-proposal g-filed${n} -->\n`, ...rest,
  });
}

/** A draft as one cached before enforce-as-code-first reads. */
const withoutEnforce = (d: object) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'enforce'));

/** kindJudge, except match calls answer `issue` (or `answer` for anything else). */
const matching = (issue: number | ((call: JudgeSeen) => unknown)) => (w: World, call: JudgeSeen) =>
  call.schema.properties?.['match'] ? judgeOut(typeof issue === 'number' ? { match: issue, why: 'The same rule covers it.' } : issue(call)) : kindJudge(w, call);

describe('the proposal cap (AC1)', () => {
  it('defaults: 10 open proposals, 3 findings to follow up a closed one, a 14-day half-life', () => {
    expect(defaults('/h', '/r', '/r/.git', 'o/r')).toMatchObject({ proposalCap: 10, reproposeAfter: 3, scoreHalfLifeDays: 14 });
  });

  it('at the cap no issue opens and no draft is paid for: it logs proposal: capped, holds the group, and opens it once a slot frees', async () => {
    const w = world();
    w.startLedger();
    for (let n = 101; n <= 110; n++) filed(w, n);
    framing(w);
    const s = await w.sweep();
    expect(s).toMatchObject({ proposed: [], commented: [], queued: [{ group: 'g-a1', why: 'capped' }] });
    expect(creates(w)).toHaveLength(0);
    // The grouping and one match: no draft while capped.
    expect(judgeKinds(w)).toEqual(['group', 'match']);
    expect(events(w, 'findings-proposal')).toEqual([expect.objectContaining({ proposal: 'capped', group: 'g-a1', open: 10, cap: 10, retry: 'next sweep' })]);
    expect((ledger(w).groups['g-a1'] as { queued?: unknown }).queued).toMatchObject({ why: 'capped' });
    expect(summaryLines(s).join('\n')).toContain('held in the ledger: g-a1 (proposal cap)');
    // Nothing changed: still capped, and the kept match answer means no LLM call.
    expect(await w.sweep()).toMatchObject({ calls: 0, proposed: [], queued: [{ group: 'g-a1', why: 'capped' }] });
    // The human closes one: the list changed, so it is matched again, then drafted and opened.
    Object.assign(w.issues.get(101)!, { state: 'CLOSED', closedAt: '2026-11-09T06:00:00Z' });
    const s3 = await w.sweep();
    expect(s3).toMatchObject({ proposed: [200], queued: [] });
    expect(judgeKinds(w)).toEqual(['group', 'match', 'match', 'draft']);
    expect((ledger(w).groups['g-a1'] as { queued?: unknown }).queued).toBeNull();
  });

  it('holds within one sweep, and the higher-scored group gets the last slot', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    // A stronger mistake: more findings, more tickets, newer.
    w.addOwnerPr(30, [kinded('g1', 'gate'), kinded('g2', 'gate')], { ticket: 25, startedAt: '2026-11-08T10:00:00Z' });
    w.addOwnerPr(31, [kinded('g3', 'gate')], { ticket: 26, startedAt: '2026-11-08T11:00:00Z' });
    w.addOwnerPr(32, [kinded('g4', 'gate')], { ticket: 27, startedAt: '2026-11-08T12:00:00Z' });
    const s = await w.sweep({}, { proposalCap: 1 });
    expect(s.proposed).toEqual([200]);
    expect(s.queued).toEqual([{ group: 'g-a1', why: 'capped' }]);
    expect(ledger(w).groups['g-g1']!.issue).toBe(200);
    expect(ledger(w).groups['g-a1']!.issue).toBeNull();
  });
});

describe('one proposal per mistake (AC2)', () => {
  /** A second mistake, 'other', at the threshold: 3 findings from tickets #41 and #43. */
  const other = (w: World, startedAt = '2026-11-08T00:00:00Z') => {
    w.addOwnerPr(40, [kinded('o1', 'other'), kinded('o2', 'other')], { ticket: 41, startedAt });
    w.addOwnerPr(42, [kinded('o3', 'other')], { ticket: 43, startedAt });
  };

  it('a mistake the judge matches to an open proposal comments there instead of opening a second; later findings follow it', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    other(w);
    w.judge = matching(200);
    const s = await w.sweep();
    expect(s).toMatchObject({ proposed: [], commented: [200], matched: [{ group: 'g-o1', issue: 200 }] });
    expect(proposals(w)).toHaveLength(1);
    const comment = w.issues.get(200)!.comments.at(-1)!;
    expect(comment).toMatch(/^\*\*Same mistake, found separately\.\*\* The agent runner grouped 3 Qodo finding\(s\) as "Mistake: other\.", and the judge matched/);
    expect(comment).toContain('The proposal now has 6 findings from 4 different tickets, score ');
    for (const id of ['o1', 'o2', 'o3']) expect(comment).toContain(`\`${id}\``);
    // No draft for the matched group: only the first sweep's.
    expect(judgeKinds(w).filter((k) => k === 'draft')).toHaveLength(1);
    expect(ledger(w).groups['g-o1']).toMatchObject({ issue: 200, reported: ['o1', 'o2', 'o3'] });
    w.addOwnerPr(44, [kinded('o4', 'other')], { ticket: 45 });
    expect((await w.sweep()).commented).toEqual([200]);
    expect(w.issues.get(200)!.comments.at(-1)).toMatch(/^\*\*Seen again\.\*\*/);
    // The ranked list counts both groups on the issue.
    const r = await listProposals(w.config(), { exec: w.exec, clock: w.clock, env: {}, print: () => {} });
    expect(r.ok && r.text).toMatch(/\| 1 \| \[#200\]\([^)]*\) \| [0-9.]+ \| 7 \| 5 \|/);
  });

  it('a garbled match decides nothing: no issue, no comment; it is retried once, and asked again next sweep', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    other(w);
    w.judge = matching(() => ({ match: 999, why: 'Looks the same.' }));
    const s = await w.sweep();
    expect(s).toMatchObject({ proposed: [], commented: [], matched: [], queued: [], garbled: 2 });
    expect(proposals(w)).toHaveLength(1);
    expect(w.issues.get(200)!.comments).toEqual([]);
    expect(events(w, 'findings-judge-garbled').map((e) => [e['kind'], e['attempt'], e['why'], e['retry'], e['decided']])).toEqual([
      ['match', 1, 'the match #999 is not one of the proposals it was given', 'now', 'nothing'],
      ['match', 2, 'the match #999 is not one of the proposals it was given', 'next sweep', 'nothing'],
    ]);
    const matchPrompts = w.callsTo('claude').filter((c) => kindOfCall(c) === 'match').map((c) => c.input!);
    expect(matchPrompts[1]).toContain('Your previous answer was rejected: the match #999 is not one of the proposals it was given.');
    expect(ledger(w).groups['g-o1']).toMatchObject({ issue: null, matchAttempts: { key: expect.any(String), n: 1 } });
    w.judge = kindJudge;
    expect((await w.sweep()).proposed).toEqual([201]);
  });

  it('a match with a rejected proposal waits for enough findings after the close, then proposes again citing it', async () => {
    const w = world();
    w.startLedger();
    filed(w, 150, { state: 'CLOSED', closedAt: '2026-11-07T00:00:00Z', stateReason: 'NOT_PLANNED' });
    framing(w);
    w.judge = matching(150);
    const s = await w.sweep();
    expect(s).toMatchObject({ proposed: [], queued: [{ group: 'g-a1', why: 'closed' }] });
    expect(events(w, 'findings-proposal')).toEqual([expect.objectContaining({ proposal: 'waiting', group: 'g-a1', issue: 150, since: 0, needs: 3 })]);
    expect(judgeKinds(w)).toEqual(['group', 'match']);
    // Two findings after the close: not yet.
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing')], { ticket: 25, startedAt: '2026-11-08T00:00:00Z' });
    expect(await w.sweep()).toMatchObject({ proposed: [], queued: [{ group: 'g-a1', why: 'closed' }] });
    // The third: proposed again. Each sweep asked the match again, since the findings it is shown changed (Qodo PR #391 391b7519).
    w.addOwnerPr(31, [kinded('a6', 'framing')], { ticket: 26, startedAt: '2026-11-08T01:00:00Z' });
    const s3 = await w.sweep();
    expect(s3.proposed).toEqual([200]);
    expect(judgeKinds(w).filter((k) => k === 'match')).toHaveLength(3);
    const body = w.issues.get(200)!.body;
    expect(body).toMatch(/^> Follows up #150, closed on 2026-11-07 \(rejected\): 3 finding\(s\) of this mistake arrived after it was closed, at least the 3/);
    expect(w.issues.get(150)!.state).toBe('CLOSED');
  });

  it('the group\'s own proposal closed: later findings are only recorded until enough arrive, then it is proposed again', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    Object.assign(w.issues.get(200)!, { state: 'CLOSED', closedAt: '2026-11-08T12:00:00Z', stateReason: 'NOT_PLANNED' });
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing')], { ticket: 25, startedAt: '2026-11-09T00:00:00Z' });
    expect(await w.sweep()).toMatchObject({ proposed: [], commented: [] });
    expect(w.issues.get(200)!.comments).toEqual([]);
    w.addOwnerPr(31, [kinded('a6', 'framing')], { ticket: 26, startedAt: '2026-11-09T01:00:00Z' });
    const s = await w.sweep();
    expect(s.proposed).toEqual([201]);
    expect(w.issues.get(201)!.body).toContain('> Follows up #200, closed on 2026-11-08 (rejected): 3 finding(s)');
    expect(w.issues.get(201)!.body).toContain('**6 Qodo findings from 4 different tickets**');
    expect(ledger(w).groups['g-a1']).toMatchObject({ issue: 201, reported: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'] });
  });

  it('a follow-up that fails to open is tried again next sweep, with nothing new (Qodo PR #391 9eb30cd3)', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    Object.assign(w.issues.get(200)!, { state: 'CLOSED', closedAt: '2026-11-08T12:00:00Z', stateReason: 'NOT_PLANNED' });
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing'), kinded('a6', 'framing')], { ticket: 25, startedAt: '2026-11-09T00:00:00Z' });
    // Due, but the rule search is down: no issue, and the new findings are now reported.
    w.rules = null;
    expect((await w.sweep()).proposed).toEqual([]);
    expect(ledger(w).groups['g-a1']).toMatchObject({ issue: 200, reported: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'], queued: { why: 'follow-up' } });
    w.rules = [];
    expect((await w.sweep()).proposed).toEqual([201]);
    expect(ledger(w).groups['g-a1']).toMatchObject({ issue: 201, queued: null });
  });

  it('a follow-up is drafted afresh, told what was turned down, not re-filed word for word (Qodo PR #391 6f969fc8)', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    Object.assign(w.issues.get(200)!, { state: 'CLOSED', closedAt: '2026-11-08T12:00:00Z', stateReason: 'NOT_PLANNED' });
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing'), kinded('a6', 'framing')], { ticket: 25, startedAt: '2026-11-09T00:00:00Z' });
    w.judge = (wd, call) => (call.schema.properties?.['rule'] ? judgeOut({ ...DRAFT, rule: { ...DRAFT.rule, name: 'Refuse malformed git records outright' } }) : kindJudge(wd, call));
    expect((await w.sweep()).proposed).toEqual([201]);
    const drafts = w.callsTo('claude').filter((c) => kindOfCall(c) === 'draft');
    expect(drafts).toHaveLength(2);
    expect(drafts[1]!.input).toContain('An earlier proposal of this mistake, #200 ("Rule proposal: Frame path-listing git output on NUL"), was closed without being adopted, and 3 of these findings came after that.');
    expect(w.issues.get(201)!.title).toBe('Rule proposal: Refuse malformed git records outright');
  });

  it('two groups of one closed mistake open one follow-up between them; the other comments on it (Qodo PR #391 74f51a4c)', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    Object.assign(w.issues.get(200)!, { state: 'CLOSED', closedAt: '2026-11-08T12:00:00Z', stateReason: 'NOT_PLANNED' });
    // The owner of #200 and a second group the judge matches to it, each with 3 findings after the close.
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing'), kinded('a6', 'framing')], { ticket: 25, startedAt: '2026-11-09T00:00:00Z' });
    other(w, '2026-11-09T01:00:00Z');
    w.judge = matching(200);
    const s = await w.sweep();
    expect(s.proposed).toHaveLength(1);
    expect(proposals(w).filter((i) => i.state === 'OPEN')).toHaveLength(1);
    const followUp = s.proposed[0]!;
    expect(w.issues.get(followUp)!.body).toContain('<!-- commet-rule-proposal-follows 200 -->');
    expect(w.issues.get(followUp)!.comments.at(-1)).toMatch(/^\*\*Same mistake, found separately\.\*\*/);
    expect(s.matched).toEqual([{ group: expect.stringMatching(/^g-(a1|o1)$/), issue: followUp }]);
  });

  it('when the other group opens the follow-up first, the closed proposal\'s own group still posts every finding there (Qodo PR #391 54460034)', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    Object.assign(w.issues.get(200)!, { state: 'CLOSED', closedAt: '2026-11-08T12:00:00Z', stateReason: 'NOT_PLANNED' });
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing'), kinded('a6', 'framing')], { ticket: 25, startedAt: '2026-11-09T00:00:00Z' });
    // A stronger group the judge also matches to #200: it ranks first and opens the follow-up.
    for (let i = 0; i < 6; i++) w.addOwnerPr(40 + i, [kinded(`o${i}a`, 'other'), kinded(`o${i}b`, 'other')], { ticket: 60 + i, startedAt: '2026-11-09T06:00:00Z' });
    w.judge = matching(200);
    const s = await w.sweep();
    expect(s.proposed).toEqual([201]);
    expect(ledger(w).groups['g-o0a']!.issue).toBe(201);
    expect(s.matched).toEqual([{ group: 'g-a1', issue: 201 }]);
    const comment = w.issues.get(201)!.comments.at(-1)!;
    for (const id of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6']) expect(comment).toContain(`\`${id}\``);
    expect(ledger(w).groups['g-a1']).toMatchObject({ issue: 201, reported: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'] });
  });

  it('adopting a follow-up a lost write left behind keeps as reported only what that issue lists (sibling of Qodo PR #391 54460034)', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    Object.assign(w.issues.get(200)!, { state: 'CLOSED', closedAt: '2026-11-08T12:00:00Z', stateReason: 'NOT_PLANNED' });
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing'), kinded('a6', 'framing'), kinded('a7', 'framing')], { ticket: 25, startedAt: '2026-11-09T00:00:00Z' });
    await w.sweep();
    // The follow-up #201 was opened listing a1-a6, and its ledger write lost: the group still points at
    // closed #200 with a7 recorded there too, its follow-up due.
    const body = w.issues.get(201)!.body.replace(/<!-- commet-rule-proposal-findings [^>]* -->/, '<!-- commet-rule-proposal-findings a1 a2 a3 a4 a5 a6 -->');
    w.issues.get(201)!.body = body;
    const l = ledger(w);
    Object.assign(l.groups['g-a1']!, { issue: 200, reported: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'], queued: { why: 'follow-up', at: '2026-11-09T12:00:00.000Z' } });
    writeFileSync(ledgerFile(w.config()), JSON.stringify(l));
    const s = await w.sweep();
    expect(s.proposed).toEqual([]);
    expect(ledger(w).groups['g-a1']).toMatchObject({ issue: 201, reported: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'] });
    expect(w.issues.get(201)!.comments.at(-1)).toContain('`a7`');
  });

  it('a follow-up ranks with new proposals: a higher-scored new mistake takes the slot first (Qodo PR #391 88be7751)', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    Object.assign(w.issues.get(200)!, { state: 'CLOSED', closedAt: '2026-11-08T12:00:00Z', stateReason: 'NOT_PLANNED' });
    w.addOwnerPr(30, [kinded('a4', 'framing'), kinded('a5', 'framing'), kinded('a6', 'framing')], { ticket: 25, startedAt: '2026-11-09T00:00:00Z' });
    // A bigger, newer mistake across more tickets.
    for (let i = 0; i < 6; i++) w.addOwnerPr(40 + i, [kinded(`g${i}a`, 'gate'), kinded(`g${i}b`, 'gate')], { ticket: 60 + i, startedAt: '2026-11-09T06:00:00Z' });
    const s = await w.sweep({}, { proposalCap: 1 });
    expect(s.proposed).toEqual([201]);
    expect(ledger(w).groups['g-g0a']!.issue).toBe(201);
    expect(s.queued).toEqual([{ group: 'g-a1', why: 'capped' }]);
  });

  it('a renamed mistake is matched again, though the list of proposals is unchanged (Qodo PR #391 391b7519)', async () => {
    const w = world();
    w.startLedger();
    for (let n = 101; n <= 110; n++) filed(w, n);
    framing(w);
    await w.sweep();
    expect(await w.sweep()).toMatchObject({ calls: 0 });
    const l = ledger(w);
    l.groups['g-a1']!.mistake = 'Tool output is parsed on framing assumptions the tool can break.';
    writeFileSync(ledgerFile(w.config()), JSON.stringify(l));
    await w.sweep();
    expect(judgeKinds(w)).toEqual(['group', 'match', 'match']);
  });

  it('a match set aside after garbled answers is asked again once its question changes (Qodo PR #391 66a2a3a6)', async () => {
    const w = world();
    w.startLedger();
    filed(w, 150);
    framing(w);
    w.judge = matching(() => ({ match: 999, why: 'x' }));
    for (let i = 0; i < 3; i++) await w.sweep();
    expect(ledger(w).groups['g-a1']).toMatchObject({ matchAttempts: { n: 3 } });
    // Set aside: the same question isn't asked a fourth time.
    expect(await w.sweep()).toMatchObject({ calls: 0 });
    // The proposals change: a new question.
    filed(w, 151);
    w.judge = kindJudge;
    expect((await w.sweep()).proposed).toEqual([200]);
  });

  it('a draft set aside after garbled answers is drafted again once more findings change its question (sibling of Qodo PR #391 66a2a3a6)', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    w.judge = (wd, call) => (call.schema.properties?.['rule'] ? judgeOut({ ...DRAFT, criteria: [] }) : kindJudge(wd, call));
    for (let i = 0; i < 3; i++) await w.sweep();
    expect(ledger(w).groups['g-a1']).toMatchObject({ draftAttempts: 3, draft: null });
    expect(await w.sweep()).toMatchObject({ calls: 0 });
    w.addOwnerPr(30, [kinded('a4', 'framing')], { ticket: 25 });
    w.judge = kindJudge;
    expect((await w.sweep()).proposed).toEqual([200]);
  });

  it('parses a match: an issue it was given or 0, nothing else', () => {
    const c = [{ issue: 7, state: 'open' as const, title: 't', mistake: 'm' }];
    expect(parseMatch({ match: 7, why: 'same' }, c)).toBe(7);
    expect(parseMatch({ match: 0, why: 'none' }, c)).toBe(0);
    expect(parseMatch({ match: 8 }, c)).toEqual(new Garbled('the match #8 is not one of the proposals it was given'));
    expect(parseMatch({ match: '7' }, c)).toBeInstanceOf(Garbled);
    expect(parseMatch(null, c)).toBeInstanceOf(Garbled);
  });
});

describe('rank (AC3)', () => {
  it('scores recency-weighted findings times distinct tickets', () => {
    const now = Date.parse('2026-12-01T00:00:00Z');
    const at = (days: number) => ({ reviewedAt: new Date(now - days * DAY).toISOString() });
    // 1 + 0.5 + 0.25, and an unknown time weighs nothing.
    expect(proposalScore([at(0), at(14), at(28), { reviewedAt: null }], 2, now, 14))
      .toEqual({ score: 3.5, findings: 4, weighted: 1.8, sources: 2, newest: '2026-12-01T00:00:00.000Z' });
    expect(proposalScore([], 0, now, 14).score).toBe(0);
  });

  it('a new proposal carries its score; `proposals` ranks the open ones, read-only', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    await w.sweep();
    const members = Object.values(ledger(w).findings) as LedgerFinding[];
    const expected = proposalScore(members, 2, w.now, 14);
    const body = w.issues.get(200)!.body;
    expect(body).toContain(`**Score ${expected.score}**: ${expected.weighted} recency-weighted findings × 2 tickets (a finding's weight halves every 14 days; scored 2026-11-09).`);
    expect(body).toContain(`<!-- commet-rule-proposal-score ${expected.score} 3 ${expected.weighted} 2 2026-11-09 -->`);
    // Its marker stays the last line, so adoption still finds it.
    expect(body.trimEnd().split('\n').at(-1)).toBe('<!-- commet-rule-proposal g-a1 -->');
    // A proposal filed with a score but no ledger group, and one with neither.
    filed(w, 150, { body: 'Old.\n<!-- commet-rule-proposal-score 99.9 12 33.3 3 2026-11-01 -->\n<!-- commet-rule-proposal g-gone -->\n' });
    filed(w, 151);
    filed(w, 152, { author: 'stranger' });
    const before = readFileSync(ledgerFile(w.config()), 'utf8');
    const calls = w.calls.length;
    const r = await listProposals(w.config(), { exec: w.exec, clock: w.clock, env: {}, print: () => {} });
    expect(r.ok).toBe(true);
    const rows = (r.ok ? r.text : '').split('\n').filter((l) => /^\| \d+ \|/.test(l));
    expect(rows.map((l) => /\[#(\d+)\]/.exec(l)![1])).toEqual(['150', '200', '151']);
    expect(rows[0]).toContain('| 99.9 | 12 (when filed) | 3 |');
    expect(rows[1]).toContain(`| ${expected.score} | 3 | 2 | 2026-11-06 | No check | Frame path-listing git output on NUL |`);
    expect(rows[2]).toContain('| unscored | ? | ? |');
    expect(r.ok && r.text).toContain('1 unscored');
    // Read-only: one gh list, no LLM, no qodo, and the ledger untouched.
    expect(w.calls.slice(calls).map((c) => [c.cmd.split('/').at(-1), ...c.args.slice(0, 2)])).toEqual([['gh', 'issue', 'list']]);
    expect(readFileSync(ledgerFile(w.config()), 'utf8')).toBe(before);
  });

  it('a failed list is an error, not an empty ranking', async () => {
    const w = world();
    w.proposalListOk = false;
    const r = await listProposals(w.config(), { exec: w.exec, clock: w.clock, env: {}, print: () => {} });
    expect(r).toEqual({ ok: false, reason: 'listing the rule proposals failed (gh exit 1)' });
  });
});

describe('enforce as code first (AC4)', () => {
  const ESLINT = { kind: 'eslint', why: 'A U+0001 split is visible in one file.', check: "no-restricted-syntax: CallExpression[callee.property.name='split'] with a '\\u0001' argument, in src/scan/** and src/attrib/**" };

  it('a draft asks for the check first; one that picks an ESLint rule shows it before the prose rule and makes it the first change', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    w.judge = (wd, call) => (call.schema.properties?.['rule'] ? judgeOut({ ...DRAFT, enforce: ESLINT }) : kindJudge(wd, call));
    await w.sweep();
    const draftCall = w.callsTo('claude').find((c) => kindOfCall(c) === 'draft')!;
    const schema = JSON.parse(draftCall.args[draftCall.args.indexOf('--json-schema') + 1]!) as { required: string[]; properties: Record<string, { anyOf?: { properties: Record<string, { enum?: string[] }> }[] }> };
    expect(schema.required[0]).toBe('enforce');
    expect(schema.properties['enforce']!.anyOf!.map((b) => b.properties['kind']!.enum)).toEqual([['eslint', 'test', 'hook'], ['none']]);
    expect(draftCall.args[draftCall.args.indexOf('--system-prompt') + 1]).toContain('Enforce as code first.');
    const body = w.issues.get(200)!.body;
    expect(body.indexOf('## Enforce as code first: ESLint rule')).toBeGreaterThan(0);
    expect(body.indexOf('## Enforce as code first: ESLint rule')).toBeLessThan(body.indexOf('## Draft rule'));
    expect(body).toContain(`**The check:** no-restricted-syntax: CallExpression[callee.property.name='split'] with a '\\u0001' argument`);
    expect(acceptanceCriteria(body)!.at(-1)).toBe('The check above (ESLint rule) lands first, with a test that fails without it, and the AGENTS.md rule names it; no other code or docs change.');
  });

  it('a draft with no enforce decision, an unknown kind or a check kind without its check is no decision', () => {
    expect(parseDraft(withoutEnforce(DRAFT))).toEqual(new Garbled('the draft has no "enforce" decision'));
    expect(parseDraft({ ...DRAFT, enforce: { ...ESLINT, kind: 'lint' } })).toEqual(new Garbled('the draft\'s enforce kind "lint" is not one of eslint, test, hook, none'));
    expect(parseDraft({ ...DRAFT, enforce: { kind: 'test', why: 'Pinnable.', check: '' } })).toEqual(new Garbled('the draft picks a test check but drafts none'));
    expect(parseDraft({ ...DRAFT, enforce: { kind: 'none', why: 'No.', check: 'ignored' } })).toMatchObject({ enforce: { kind: 'none', check: '' } });
  });

  it('a draft cached from before enforce-first is drafted again before it is posted', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    w.rules = null;
    await w.sweep();
    const l = ledger(w);
    l.groups['g-a1']!.draft = withoutEnforce(l.groups['g-a1']!.draft as typeof DRAFT) as typeof DRAFT;
    writeFileSync(ledgerFile(w.config()), JSON.stringify(l));
    w.rules = [];
    expect((await w.sweep()).proposed).toEqual([200]);
    expect(judgeKinds(w).filter((k) => k === 'draft')).toHaveLength(2);
    expect(w.issues.get(200)!.body).toContain('## Enforce as code first: No check');
  });
});

/** Enough of JSON Schema for these schemas: type, enum, pattern, anyOf, required, additionalProperties false, item counts, maxLength. */
function valid(schema: Record<string, unknown>, v: unknown): boolean {
  const s = schema as {
    type?: string; enum?: unknown[]; pattern?: string; anyOf?: Record<string, unknown>[]; properties?: Record<string, Record<string, unknown>>;
    required?: string[]; additionalProperties?: boolean; items?: Record<string, unknown>; minItems?: number; maxItems?: number; maxLength?: number;
  };
  if (s.anyOf && !s.anyOf.some((x) => valid(x, v))) return false;
  if (s.enum && !s.enum.includes(v)) return false;
  if (s.type === 'string') {
    if (typeof v !== 'string') return false;
    if (s.pattern && !new RegExp(s.pattern).test(v)) return false;
    if (s.maxLength !== undefined && v.length > s.maxLength) return false;
  }
  if (s.type === 'array') {
    if (!Array.isArray(v)) return false;
    if ((s.minItems !== undefined && v.length < s.minItems) || (s.maxItems !== undefined && v.length > s.maxItems)) return false;
    if (s.items && !v.every((x) => valid(s.items!, x))) return false;
  }
  if (s.type === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
    const o = v as Record<string, unknown>;
    if ((s.required ?? []).some((k) => !(k in o))) return false;
    if (s.additionalProperties === false && Object.keys(o).some((k) => !(k in (s.properties ?? {})))) return false;
    for (const [k, sub] of Object.entries(s.properties ?? {})) if (k in o && !valid(sub, o[k])) return false;
  }
  return true;
}

describe('judge reliability (AC5)', () => {
  const groups = garbledFixture.groups;
  const asLedger = (f: { id: string; title: string; category: string; description: string }) =>
    ({ ...f, file: null, reviewedAt: null, origins: ['pr:1'], seed: false, falsePositive: false, group: null, judgeAttempts: 0, unjudgeable: false }) as LedgerFinding;

  it('the grouping schema states every check the parser makes', () => {
    type Item = { properties: Record<string, Record<string, unknown>>; required: string[]; additionalProperties: boolean };
    const batch = [asLedger(garbledFixture.cases[0]!.finding), asLedger(garbledFixture.cases[1]!.finding)];
    const schema = groupCall(groups, batch).schema as { additionalProperties: boolean; properties: { assignments: Record<string, unknown> & { items: { anyOf: [Item, Item] } } } };
    const list = schema.properties.assignments;
    expect([list['minItems'], list['maxItems'], schema.additionalProperties]).toEqual([2, 2, false]);
    const [known, fresh] = list.items.anyOf;
    for (const item of [known, fresh]) {
      expect([item.required, item.additionalProperties]).toEqual([['finding', 'group', 'mistake'], false]);
      expect(item.properties['finding']!['enum']).toEqual(batch.map((f) => f.id));
      expect(item.properties['mistake']!['maxLength']).toBe(500);
    }
    expect(known.properties['group']).toMatchObject({ type: 'string', enum: ['g-0a0a0a0a', 'g-0b0b0b0b'] });
    // A new group's mistake can't be blank (Qodo PR #391 22d65d1d's sibling: the parser needs one).
    expect(fresh.properties['group']).toMatchObject({ type: 'string', pattern: '^new:([A-Za-z0-9_-]{1,80})$' });
    expect(fresh.properties['mistake']).toMatchObject({ pattern: '\\S' });
    // No groups yet: a new label is the only choice (an empty enum is no schema).
    expect((groupCall([], batch).schema as { properties: { assignments: { items: Item } } }).properties.assignments.items.properties['group']).toMatchObject({ pattern: '^new:([A-Za-z0-9_-]{1,80})$' });
    expect(valid(groupCall(groups, [batch[0]!]).schema as Record<string, unknown>, { assignments: [{ finding: batch[0]!.id, group: 'new:x', mistake: '  ' }] })).toBe(false);
  });

  it('the draft schema states the parser\'s checks: a check kind needs its check, none needs none, and every cap (Qodo PR #391 22d65d1d)', () => {
    const schema = draftCallFor().schema as Record<string, unknown>;
    const ok = { ...DRAFT, enforce: { kind: 'test', why: 'Pinnable.', check: 'A fixture with a U+0001 path; assert every row is kept.' } };
    expect(valid(schema, ok)).toBe(true);
    expect(valid(schema, DRAFT)).toBe(true);
    // What the schema let through before and the parser refused, so three sweeps set the group aside.
    expect(valid(schema, { ...ok, enforce: { ...ok.enforce, check: '' } })).toBe(false);
    expect(parseDraft({ ...ok, enforce: { ...ok.enforce, check: '' } })).toBeInstanceOf(Garbled);
    expect(valid(schema, { ...DRAFT, enforce: { ...DRAFT.enforce, check: 'something' } })).toBe(false);
    // Siblings: the parser's length caps and its non-blank text.
    expect(valid(schema, { ...DRAFT, rule: { ...DRAFT.rule, name: 'n'.repeat(101) } })).toBe(false);
    expect(parseDraft({ ...DRAFT, rule: { ...DRAFT.rule, name: 'n'.repeat(101) } })).toBeInstanceOf(Garbled);
    expect(valid(schema, { ...DRAFT, mistake: '   ' })).toBe(false);
    expect(valid(schema, { ...DRAFT, criteria: ['ok', 'c'.repeat(801)] })).toBe(false);
    expect(valid(schema, { ...ok, enforce: { ...ok.enforce, check: 'c'.repeat(2001) } })).toBe(false);
  });

  it.each(garbledFixture.cases.map((c) => [c.name, c] as const))('a real garbled input (%s): the old schema let its answer through, the new one refuses it, and the parser says why', (_, c) => {
    const ids = [c.finding.id];
    const schema = groupCall(groups, [asLedger(c.finding)]).schema as Record<string, unknown>;
    expect(valid(garbledFixture.oldGroupSchema, c.answer), 'passed the old schema').toBe(true);
    expect(valid(schema, c.answer), 'fails the new schema').toBe(false);
    expect(parseGroupAnswer(c.answer, ids, new Set(groups.map((g) => g.group)))).toEqual(new Garbled(c.why));
  });

  it('a good answer passes the new schema', () => {
    const c = garbledFixture.cases[0]!;
    const schema = groupCall(groups, [asLedger(c.finding)]).schema as Record<string, unknown>;
    expect(valid(schema, { assignments: [{ finding: c.finding.id, group: 'new:posix-path-forms', mistake: 'Path checks assume POSIX path forms.' }] })).toBe(true);
    expect(valid(schema, { assignments: [{ finding: c.finding.id, group: 'g-0a0a0a0a', mistake: '' }] })).toBe(true);
  });

  it('a garbled answer is retried once at once, told why; the retry decides, and the failure is logged and kept', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    w.judge = (wd, call) => (!call.schema.properties?.['rule'] && !call.prompt.includes('previous answer was rejected')
      ? judgeOut({ assignments: tagged(call.prompt).map((id) => ({ finding: id, group: 'new:git framing', mistake: 'Frames output badly.' })) })
      : kindJudge(wd, call));
    const s = await w.sweep();
    expect(s).toMatchObject({ garbled: 1, judged: 3, proposed: [200] });
    const why = 'assignment 1\'s group "new:git framing" is neither a listed group nor "new:<label>" (letters, digits, - and _, at most 80)';
    expect(events(w, 'findings-judge-garbled')).toEqual([expect.objectContaining({ kind: 'group', attempt: 1, why, retry: 'now', decided: 'nothing', findings: ['a1', 'a2', 'a3'] })]);
    expect(Object.values(ledger(w).findings).every((f) => f.judgeAttempts === 0)).toBe(true);
    expect(summaryLines(s).join('\n')).toContain('1 judge answer(s) garbled: each logged with the check it failed, none decided anything');
    const dir = join(findingsDir(w.config()), 'garbled');
    const [file, ...more] = readdirSync(dir);
    expect(more).toEqual([]);
    expect(file).toMatch(/^\d{8}T\d{6}Z-\d{2}-group-a1\.json$/);
    expect(statSync(join(dir, file!)).mode & 0o777).toBe(0o600);
    const kept = JSON.parse(readFileSync(join(dir, file!), 'utf8')) as { why: string; answer: { assignments: { group: string }[] } };
    expect(kept.why).toBe(why);
    expect(kept.answer.assignments[0]!.group).toBe('new:git framing');
  });

  it('garbled twice: no decision, one attempt counted against the batch, and the second failure logged too', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    w.judge = (_w, call) => (call.schema.properties?.['rule'] ? judgeOut(DRAFT) : judgeOut({ assignments: [] }));
    const s = await w.sweep();
    expect(s).toMatchObject({ garbled: 2, judged: 0, proposed: [], calls: 2 });
    expect(events(w, 'findings-judge-garbled').map((e) => [e['attempt'], e['why'], e['retry']])).toEqual([
      [1, '0 assignment(s) for 3 finding(s)', 'now'], [2, '0 assignment(s) for 3 finding(s)', 'next sweep'],
    ]);
    expect(Object.values(ledger(w).findings).map((f) => [f.group, f.judgeAttempts])).toEqual([[null, 1], [null, 1], [null, 1]]);
  });

  it('no retry past the call cap; a dry run keeps no sample', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    w.judge = () => judgeOut({ assignments: [] });
    const s = await w.sweep({}, { sweepMaxCalls: 1, dryRun: true });
    expect(s).toMatchObject({ calls: 1, garbled: 1, capped: true });
    expect(() => readdirSync(join(findingsDir(w.config()), 'garbled'))).toThrow();
  });

  it('a garbled draft is retried once too, and a draft the CLI gave up on is a garbled one', async () => {
    const w = world();
    w.startLedger();
    framing(w);
    let drafts = 0;
    w.judge = (wd, call) => {
      if (!call.schema.properties?.['rule']) return kindJudge(wd, call);
      return ++drafts === 1 ? judgeOut({}, { subtype: 'error_max_structured_output_retries', code: 1, cost: 0.2 }) : judgeOut(DRAFT);
    };
    const s = await w.sweep();
    expect(s).toMatchObject({ garbled: 1, proposed: [200] });
    expect(events(w, 'findings-judge-garbled')[0]).toMatchObject({ kind: 'draft', why: 'judge call failed: error_max_structured_output_retries, exit 1', retry: 'now' });
  });
});

/** A draft call for one finding, for its schema. */
const draftCallFor = () => draftCall('A mistake.', [{ id: 'x', title: 't', description: 'd', category: 'Correctness', file: null, source: '#1' }]);

/** The finding ids in a grouping prompt. */
const tagged = (prompt: string) => (JSON.parse(/<findings>\n([\s\S]*?)\n<\/findings>/.exec(prompt)![1]!) as { id: string }[]).map((f) => f.id);
