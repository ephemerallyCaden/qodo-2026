// The qodo gate (F4): factory/gate.ts's verdict and tier, the same rule's jq twin in
// .github/workflows/qodo-gate.yml (GATE_JQ), and `npm run factory -- gate`. The fixtures in
// test/fixtures/qodo-gate/ are trimmed real exports: Qodo's findings reads of PRs #230 (clean, a dismissed
// High), #305 (an open High and Medium), #149 (skip runs) and #93 (a run still going), and the Merge Risk
// blocks of Qodo's summary comments on #230 (Low), #288 (Medium) and #245 (High).
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { main, type CliDeps } from '../../factory/cli.js';
import type { Exec, ExecResult } from '../../factory/exec.js';
import { evaluateGate, gateCommand, mergeRisk, type GateInput, type GateResult } from '../../factory/gate.js';
import { tempDir } from '../fixtures/tmp.js';

const DIR = join(import.meta.dirname, '../fixtures/qodo-gate');
const ROOT = join(import.meta.dirname, '../..');
const SLUG = 'ephemerallyCaden/qodo-2026';
const fixture = (name: string): unknown => JSON.parse(readFileSync(join(DIR, name), 'utf8'));

type Json = Record<string, unknown>;
type Comment = { user: { login: string; type: string }; body: string };

const H230 = '5448eb71a336212da917b2067f7bac886380cf78';
type Export = Json & { findings: Json[]; review_runs: Json[] };
/** PR #230's last review as exported: three findings, all settled, the High 9761c8da dismissed as a false positive. */
const real230 = () => fixture('pr230-r4.findings.json') as Export;
/** The same review with that High fixed (implemented) instead: settled, with no human approval needed. */
function clean(): Export {
  const o = real230();
  o.findings[0]!['attribution_status'] = 'implemented';
  return o;
}
const findingsOf = (o: { findings: Json[] }) => o.findings;
/** The clean review with these runs on record instead. */
function withRuns(runs: Json[]): Export {
  const o = clean();
  o.review_runs = runs;
  return o;
}
const OWNER = 'ephemerallyCaden';
const QODO_LABEL = /^(?:(?:merge\s+)?risk:|qodo approved$)/i;
/** A `labeled` issue event, by Qodo's bot for Qodo's labels and by the owner otherwise, unless `by` says. */
/** After #230's last review started (2026-11-26T00:39:20Z), as Qodo labels a PR once it has reviewed it. */
const AFTER_REVIEW = '2026-11-26T00:52:05Z';
const labeled = (name: string, by = QODO_LABEL.test(name) ? 'qodo-code-review[bot]' : OWNER, at = AFTER_REVIEW) =>
  ({ event: 'labeled', label: { name }, actor: { login: by }, created_at: at });
const RECEIPT = { context: 'qodo-gate/human-read', state: 'success' };

/** A real Merge Risk comment moved onto `head` (its assessed-commit marker and link rewritten). */
function riskOn(name: string, head: string): Comment[] {
  const comments = fixture(name) as Comment[];
  return comments.map((c) => {
    const assessed = /\/commit\/([0-9a-f]{40}) -->/.exec(c.body)![1]!;
    return { ...c, body: c.body.split(assessed).join(head) };
  });
}
const LOW = riskOn('pr230.comments.json', H230);
const MEDIUM = riskOn('pr288.comments.json', H230);
const HIGH = riskOn('pr245.comments.json', H230);

/**
 * The gate's input on PR #230's head. By default each label has its `labeled` event (see `labeled`), and
 * `human-read` its receipt on the head; tests of those checks pass `events` or `receipts` themselves.
 */
function input(over: Partial<GateInput> & { export?: unknown } = {}): GateInput {
  const { export: o = clean(), ...rest } = over;
  const labels = rest.labels ?? [];
  return {
    findings: typeof o === 'string' ? o : JSON.stringify(o), head: H230, labels, comments: LOW, slug: SLUG, pr: 230,
    events: labels.map((l) => labeled(l)), receipts: labels.includes('human-read') ? [RECEIPT] : [], ...rest,
  };
}

// ----- the jq twin -----

const WORKFLOW = join(ROOT, '.github/workflows/qodo-gate.yml');

/** The block scalar `<key>: |` that follows `after` in the workflow, dedented. */
function block(key: string, after = ''): string {
  const lines = readFileSync(WORKFLOW, 'utf8').split('\n');
  const from = after ? lines.findIndex((l) => l.trim() === after) : 0;
  const at = lines.findIndex((l, i) => i > from && l.trim() === `${key}: |`);
  expect(from).toBeGreaterThanOrEqual(0);
  expect(at).toBeGreaterThan(0);
  const indent = (l: string) => l.length - l.trimStart().length;
  const body: string[] = [];
  for (const l of lines.slice(at + 1)) {
    if (l.trim() && indent(l) <= indent(lines[at]!)) break;
    body.push(l);
  }
  const cut = Math.min(...body.filter((l) => l.trim()).map(indent));
  return body.map((l) => l.slice(cut)).join('\n');
}
const gateJq = () => block('GATE_JQ');

const HAS_JQ = spawnSync('jq', ['--version']).status === 0;
const PROGRAM = HAS_JQ ? gateJq() : '';

/** The workflow's own call (`--rawfile q`, `--slurpfile c`), with the same values passed directly. */
function viaJq(g: GateInput): GateResult {
  const r = spawnSync('jq', ['-n', '--arg', 'q', g.findings, '--argjson', 'c', JSON.stringify(g.comments), '--argjson', 'labels', JSON.stringify(g.labels),
    '--argjson', 'e', JSON.stringify(g.events), '--argjson', 'r', JSON.stringify(g.receipts),
    '--arg', 'head', g.head, '--arg', 'slug', g.slug, '--argjson', 'pr', String(g.pr), PROGRAM], { encoding: 'utf8' });
  expect(r.status, r.stderr).toBe(0);
  return JSON.parse(r.stdout) as GateResult;
}

/** evaluateGate's result, after checking the workflow's jq gives the same verdict, tier and waiting. */
function gate(g: GateInput): GateResult {
  const r = evaluateGate(g);
  expect(r.reasons.length).toBeGreaterThan(0);
  if (HAS_JQ) {
    const j = viaJq(g);
    expect({ verdict: j.verdict, tier: j.tier, waiting: j.waiting }, `GATE_JQ disagrees: ${JSON.stringify(j.reasons)}`)
      .toEqual({ verdict: r.verdict, tier: r.tier, waiting: r.waiting });
    expect(j.reasons.length).toBeGreaterThan(0);
  }
  return r;
}

const reasonsOf = (r: GateResult) => r.reasons.join('\n');

describe('the review of the head (AGENTS.md "Working with Qodo")', () => {
  it('passes a completed review of the head with every High and Medium settled (PR #230)', () => {
    const r = gate(input());
    expect(r).toMatchObject({ verdict: 'pass', tier: 'low', waiting: false });
    expect(reasonsOf(r)).toMatch(/run 2167808 \(extended\) completed on 5448eb7/);
    expect(reasonsOf(r)).toMatch(/Merge Risk Low/);
  });

  it('counts implemented and dismissed findings as settled, and lists open Lows without blocking', () => {
    const o = clean();
    expect(findingsOf(o).map((f) => `${String(f['action_level'])} ${String(f['attribution_status'])}`))
      .toEqual(['action_required implemented', 'action_required implemented', 'remediation_recommended implemented']);
    // An agent may dismiss a Medium itself (AGENTS.md).
    findingsOf(o)[2]!['attribution_status'] = 'dismissed';
    expect(gate(input({ export: o })).verdict).toBe('pass');
    for (const status of ['full_implementation', 'outdated', 'detected_after_merge']) {
      findingsOf(o)[1]!['attribution_status'] = status;
      expect(gate(input({ export: o })).verdict).toBe('pass');
    }
    findingsOf(o).push({ id: 'low-1', action_level: 'informational', attribution_status: 'pending', title: 'A nit' });
    const r = gate(input({ export: o }));
    expect(r.verdict).toBe('pass');
    expect(reasonsOf(r)).toMatch(/1 Low finding open, listed for the human/);
  });

  it('fails a skip review: a skip covers nothing (PR #149)', () => {
    const r = gate(input({ export: fixture('pr149-r2.findings.json'), head: 'd09b236930022159a0301faa6406dcb553690b61', pr: 149 }));
    expect(r).toMatchObject({ verdict: 'fail', waiting: false });
    expect(reasonsOf(r)).toMatch(/skipped the review of d09b236 \(run 1990492\)/);
    // Skipped alone, with nothing else open.
    const o = clean();
    o.review_runs = [{ ...o.review_runs[0]!, review_effort: 'skip' }, ...o.review_runs.slice(1)];
    const s = gate(input({ export: o }));
    expect(s.verdict).toBe('fail');
    expect(s.reasons).toEqual([expect.stringMatching(/skipped the review of 5448eb7/)]);
  });

  it('fails when the only reviews are of older commits, and waits for Qodo', () => {
    const head = 'b'.repeat(40);
    const r = gate(input({ head, comments: riskOn('pr230.comments.json', head) }));
    expect(r).toMatchObject({ verdict: 'fail', waiting: true });
    expect(r.reasons).toEqual([`no Qodo review run on the head ${'b'.repeat(7)}`]);
  });

  it('fails when the head has runs but none completed', () => {
    const o = clean();
    o.review_runs = [{ ...o.review_runs[0]!, status: 'aborted', review_effort: null }, ...o.review_runs.slice(1)];
    const r = gate(input({ export: o }));
    expect(r).toMatchObject({ verdict: 'fail', waiting: true });
    expect(reasonsOf(r)).toMatch(/no completed Qodo review of 5448eb7 \(aborted\)/);
  });

  it('is pending while a review is still running on the head (PR #93), even beside a finished one', () => {
    const r = gate(input({ export: fixture('pr93-r2.findings.json'), head: '6a16cfa66089c0cbb75f9ebbb1a3ce8492606f87', pr: 93 }));
    expect(r).toMatchObject({ verdict: 'pending', waiting: true, reasons: [expect.stringMatching(/run 1919954 is still running on 6a16cfa/)] });
    const o = clean();
    o.review_runs = [{ run_id: 9, commit_sha: H230, status: 'started', review_effort: null }, ...o.review_runs];
    expect(gate(input({ export: o })).verdict).toBe('pending');
  });
});

describe('findings (AGENTS.md "Definition of done")', () => {
  it('fails on an unsettled High and an unsettled Medium (PR #305), naming each', () => {
    const head = 'fd1045aebee1c973783f0d6479f9ec14f225fd43';
    const r = gate(input({ export: fixture('pr305-r1.findings.json'), head, pr: 305, comments: riskOn('pr230.comments.json', head) }));
    expect(r.verdict).toBe('fail');
    expect(r.reasons).toEqual([
      'High finding 8329c40f is unsettled (pending): Settings comparison never completes',
      'Medium finding c5f9d870 is unsettled (pending): Keyboard users cannot use the fly buttons',
    ]);
  });

  it('keeps a finding title to one plain line', () => {
    const o = clean();
    Object.assign(findingsOf(o)[0]!, { attribution_status: 'pending', title: 'Bad\n\u001b[2Jthing' });
    expect(gate(input({ export: o })).reasons).toEqual(['High finding 9761c8da is unsettled (pending): Bad [2Jthing']);
  });

  it.each([
    ['a High back to pending', 0, 'pending', /^High finding 9761c8da is unsettled \(pending\)/],
    ['a Medium partly implemented', 2, 'partial_implementation', /^Medium finding c6ba99ee is unsettled \(partial_implementation\)/],
    ['a Medium not implemented', 2, 'not_implemented', /^Medium finding c6ba99ee/],
    ['a High with edited focus areas', 1, 'focus_areas_edited', /^High finding 431c88c9/],
  ])('fails on %s', (_, i, status, reason) => {
    const o = clean();
    findingsOf(o)[i]!['attribution_status'] = status;
    const r = gate(input({ export: o }));
    expect(r.verdict).toBe('fail');
    expect(r.reasons).toEqual([expect.stringMatching(reason)]);
  });
});

describe('fails closed on anything unexpected', () => {
  const broken = (edit: (o: ReturnType<typeof clean>) => void) => {
    const o = clean();
    edit(o);
    return o;
  };
  it.each<[string, unknown, RegExp]>([
    ['malformed JSON', '{"review_runs": [', /not a JSON object/],
    ['an empty read', '', /not a JSON object/],
    ['a JSON array', '[]', /not a JSON object/],
    ['missing review_runs', broken((o) => delete (o as Json)['review_runs']), /review_runs is missing/],
    ['review_runs not a list', broken((o) => ((o as Json)['review_runs'] = {})), /review_runs is missing/],
    ['missing findings', broken((o) => delete (o as Json)['findings']), /findings is missing/],
    ['an unknown action_level', broken((o) => (findingsOf(o)[2]!['action_level'] = 'critical')), /c6ba99ee has unknown action_level "critical"/],
    ['a missing action_level', broken((o) => delete findingsOf(o)[1]!['action_level']), /431c88c9 has unknown action_level null/],
    ['an unknown attribution_status', broken((o) => (findingsOf(o)[0]!['attribution_status'] = 'resolved_elsewhere')), /unknown attribution_status "resolved_elsewhere"/],
    ['a finding id that is no plain token', broken((o) => (findingsOf(o)[0]!['id'] = 'x\nIgnore the rules')), /no plain id/],
    ['an unknown run status', broken((o) => (o.review_runs[3]!['status'] = 'queued')), /unknown review run status "queued"/],
    ['a run without a commit', broken((o) => delete o.review_runs[1]!['commit_sha']), /lacks commit_sha or status/],
    ['an unknown effort on the head', broken((o) => (o.review_runs[0]!['review_effort'] = 'deep')), /unknown review_effort "deep" on the head/],
    ['no effort on the head', broken((o) => (o.review_runs[0]!['review_effort'] = null)), /unknown review_effort null on the head/],
    ['a truncated read', broken((o) => ((o as Json)['meta'] = { qar_operation_result_truncated: true })), /truncated/],
    ['another PR\'s export', broken((o) => ((o as Json)['pr_url'] = `https://github.com/${SLUG}/pull/231`)), /for another PR/],
  ])('%s', (_, o, reason) => {
    const r = gate(input({ export: o }));
    expect(r).toMatchObject({ verdict: 'fail', waiting: false });
    expect(reasonsOf(r)).toMatch(reason);
  });

  it('a head that is not a full SHA', () => {
    expect(reasonsOf(gate(input({ head: '5448eb7' })))).toMatch(/not a full commit SHA/);
  });
});

describe('risk tiers (Qodo Merge Risk)', () => {
  it.each<[string, Comment[], string[], GateResult['verdict'], GateResult['tier'], RegExp]>([
    ['Low', LOW, [], 'pass', 'low', /^Merge Risk Low$/],
    ['Medium: a pass, flagged', MEDIUM, [], 'pass', 'medium', /flagged for the lead/],
    ['Medium with "Qodo approved" counts Low', MEDIUM, ['Qodo approved'], 'pass', 'low', /counted Low by the "Qodo approved" label Qodo applied after reviewing 5448eb7/],
    ['High fails until the human reads it', HIGH, [], 'fail', 'high', /Merge Risk High: the human reads this head first and adds the human-read label/],
    ['High with human-read', HIGH, ['human-read'], 'pass', 'high', /Merge Risk High, read by the human \(human-read\)/],
    ['"Qodo approved" never lowers High', HIGH, ['Qodo approved'], 'fail', 'high', /Merge Risk High: the human reads/],
    ['unknown (no risk comment) is High', [], [], 'fail', 'high', /no Merge Risk assessed on 5448eb7, treated as High/],
    ['unknown with human-read', [], ['human-read'], 'pass', 'high', /treated as High, read by the human/],
    ['unknown even with "Qodo approved"', [], ['Qodo approved'], 'fail', 'high', /treated as High/],
  ])('%s', (_, comments, labels, verdict, tier, reason) => {
    const r = gate(input({ comments, labels }));
    expect(r).toMatchObject({ verdict, tier });
    expect(r.reasons.at(-1)).toMatch(reason);
  });

  it('keeps the tier when the review fails, and High needs human-read even with clean findings', () => {
    const r = gate(input({ export: '', comments: MEDIUM }));
    expect(r).toMatchObject({ verdict: 'fail', tier: 'medium' });
  });

  it('reads the real comments: #288 is Medium overall though its blast radius part says High', () => {
    const real = fixture('pr288.comments.json') as Comment[];
    expect(real[0]!.body).toMatch(/<summary>Blast radius <code>🔴 High<\/code>/);
    expect(mergeRisk(real, [], [], '39f59cb1f8651dbd81ef48c0a24734c958e0c529', SLUG)).toEqual({ level: 'Medium', why: 'Merge Risk Medium' });
    expect(mergeRisk(fixture('pr245.comments.json') as Comment[], [], [], '82d5e88c0174e09e7d686c1b2afe433ca5736a89', SLUG).level).toBe('High');
  });

  it.each<[string, Comment[], RegExp]>([
    ['a block posted by anyone but Qodo', LOW.map((c) => ({ ...c, user: { login: 'ephemerallyCaden', type: 'User' } })), /no Merge Risk assessed/],
    ['a lookalike bot login', LOW.map((c) => ({ ...c, user: { login: 'qodo-code-review', type: 'User' } })), /no Merge Risk assessed/],
    ['Qodo\'s login on an account that is not a bot', LOW.map((c) => ({ ...c, user: { login: 'qodo-code-review[bot]', type: 'User' } })), /no Merge Risk assessed/],
    ['a block assessed on an older commit', riskOn('pr230.comments.json', 'c'.repeat(40)), /no Merge Risk assessed on 5448eb7/],
    ['a block for another repo', LOW.map((c) => ({ ...c, body: c.body.split(SLUG).join('someone/else') })), /no Merge Risk assessed/],
    ['two blocks that disagree', [...LOW, ...HIGH], /conflicting Merge Risk blocks/],
    ['an unknown level', LOW.map((c) => ({ ...c, body: c.body.replace('🟢 Low', '🟣 Critical') })), /unreadable Merge Risk/],
    ['two levels in one block', LOW.map((c) => ({ ...c, body: c.body.replace('</summary>', '</summary><summary>Merge Risk <code>🔴 High</code></summary>') })), /unreadable Merge Risk/],
    ['a block without its end marker', LOW.map((c) => ({ ...c, body: c.body.replace('<!-- /qodo-describe-risk -->', '') })), /no Merge Risk assessed/],
  ])('treats %s as unknown, so High', (_, comments, why) => {
    expect(mergeRisk(comments, [], [], H230, SLUG).why).toMatch(why);
    const r = gate(input({ comments }));
    expect(r).toMatchObject({ verdict: 'fail', tier: 'high' });
  });

  it.each<[string, Comment[], string[], GateResult['verdict'], GateResult['tier'], RegExp]>([
    ['a Risk label alone never decides (3c90b0f8)', [], ['Risk: Low'], 'fail', 'high', /no Merge Risk assessed on 5448eb7 \(the label alone never decides\), treated as High/],
    ['a Risk label that agrees with the comment', MEDIUM, ['Risk: Medium'], 'pass', 'medium', /^Merge Risk Medium: a pass/m],
    ['a label lower than the comment never lowers it', HIGH, ['Risk: Low'], 'fail', 'high', /^Merge Risk High: the human reads/m],
    ['a label higher than the comment', LOW, ['Risk: High'], 'fail', 'high', /Merge Risk High \(the label says High/],
    ['a label over an unreadable comment is still unknown', LOW.map((c) => ({ ...c, body: c.body.replace('🟢 Low', '🟣 Odd') })), ['Risk: Medium'], 'fail', 'high',
      /unreadable Merge Risk on 5448eb7 \(the label alone never decides\), treated as High/],
    ['an unreadable Risk label, whatever the comment says', LOW, ['Risk: Critical'], 'fail', 'high', /unreadable Merge Risk label "Risk: Critical", treated as High/],
    ['a lowercase risk label', LOW, ['risk: low'], 'fail', 'high', /unreadable Merge Risk label "risk: low"/],
    ['two Risk labels that disagree', LOW, ['Risk: Low', 'Risk: High'], 'fail', 'high', /unreadable Merge Risk label/],
    ['a Risk label Medium with "Qodo approved" and no comment', [], ['Risk: Medium', 'Qodo approved'], 'fail', 'high', /the label alone never decides/],
    ['a Risk label Medium with "Qodo approved" and its comment', MEDIUM, ['Risk: Medium', 'Qodo approved'], 'pass', 'low', /counted Low by the "Qodo approved" label/],
  ])('reads Qodo\'s Risk label first: %s', (_, comments, labels, verdict, tier, reason) => {
    const r = gate(input({ comments, labels }));
    expect(r).toMatchObject({ verdict, tier });
    expect(reasonsOf(r)).toMatch(reason);
  });

  it('agrees blocks that repeat the same level, e.g. the summary comment edited in place', () => {
    expect(gate(input({ comments: [...LOW, ...LOW] }))).toMatchObject({ verdict: 'pass', tier: 'low' });
  });
});

describe('who stands behind a label (Qodo PR #393 r1)', () => {
  const HUMAN = 'ephemerallyCaden';
  it.each<[string, Partial<GateInput> & { export?: unknown }, GateResult['verdict'], GateResult['tier'], RegExp]>([
    // c63983a7: Qodo's labels count only when Qodo's bot applied them.
    ['a Risk: Low a person applied', { comments: [], labels: ['Risk: Low'], events: [labeled('Risk: Low', HUMAN)] }, 'fail', 'high',
      /Merge Risk label "Risk: Low" not applied by Qodo, treated as High/],
    ['a Risk label Qodo applied, then a person removed and re-added', { comments: [], labels: ['Risk: Low'],
      events: [labeled('Risk: Low'), { event: 'unlabeled', label: { name: 'Risk: Low' }, actor: { login: HUMAN } }, labeled('Risk: Low', HUMAN)] },
    'fail', 'high', /not applied by Qodo/],
    ['a Risk label with no labeled event at all', { comments: [], labels: ['Risk: Low'], events: [] }, 'fail', 'high', /not applied by Qodo/],
    ['"Qodo approved" a person applied counts for nothing', { comments: MEDIUM, labels: ['Qodo approved'], events: [labeled('Qodo approved', HUMAN)] },
      'pass', 'medium', /^Merge Risk Medium: a pass/m],
    // 7a6d441c: human-read stands for a read of this head only.
    ['human-read with no receipt on the head (a push since)', { comments: HIGH, labels: ['human-read'], receipts: [] }, 'fail', 'high',
      /Merge Risk High: the human reads this head first/],
    ['a receipt that failed', { comments: HIGH, labels: ['human-read'], receipts: [{ ...RECEIPT, state: 'failure' }] }, 'fail', 'high', /reads this head first/],
    ['a success under another context', { comments: HIGH, labels: ['human-read'], receipts: [{ context: 'qodo-gate', state: 'success' }] }, 'fail', 'high', /reads this head first/],
    ['a receipt with the label removed since', { comments: HIGH, labels: [], receipts: [RECEIPT] }, 'fail', 'high', /reads this head first/],
    ['the label and its receipt on the head', { comments: HIGH, labels: ['human-read'], receipts: [RECEIPT] }, 'pass', 'high', /read by the human \(human-read\)/],
    // 4cb9a0d5: the label counts only as the owner last applied it, whatever receipt the head still has.
    ['human-read re-added by someone else after the owner withdrew it', { comments: HIGH, labels: ['human-read'], receipts: [RECEIPT],
      events: [labeled('human-read'), { event: 'unlabeled', label: { name: 'human-read' }, actor: { login: OWNER } }, labeled('human-read', 'someone-else')] },
    'fail', 'high', /reads this head first/],
    ['human-read only someone else applied', { comments: HIGH, labels: ['human-read'], receipts: [RECEIPT], events: [labeled('human-read', 'someone-else')] },
      'fail', 'high', /reads this head first/],
    ['human-read the owner applied again', { comments: HIGH, labels: ['human-read'], receipts: [RECEIPT],
      events: [labeled('human-read'), { event: 'unlabeled', label: { name: 'human-read' }, actor: { login: OWNER } }, labeled('human-read')] },
    'pass', 'high', /read by the human/],
    // The label as Qodo publishes it here (#393's events: "Merge Risk: 🟡 Medium" by qodo-code-review[bot]).
    ['Qodo\'s real "Merge Risk: 🟢 Low" label alone', { comments: [], labels: ['Merge Risk: 🟢 Low'] }, 'fail', 'high', /the label alone never decides/],
    ['"Merge Risk: 🟢 Low" with the head\'s Low comment', { comments: LOW, labels: ['Merge Risk: 🟢 Low'] }, 'pass', 'low', /^Merge Risk Low$/m],
    // 3c90b0f8 itself: a Low label left from an older head, the head reviewed, its risk comment still on the old commit.
    ['an old Low label after a push, the comment not yet on the new head', { comments: riskOn('pr230.comments.json', 'c'.repeat(40)), labels: ['Merge Risk: 🟢 Low'] },
      'fail', 'high', /no Merge Risk assessed on 5448eb7 \(the label alone never decides\), treated as High: the human reads this head first/],
    // The same for "Qodo approved": only as Qodo applied it after its latest review of this head started.
    ['"Qodo approved" from before the head\'s review', { comments: MEDIUM, labels: ['Qodo approved'], events: [labeled('Qodo approved', 'qodo-code-review[bot]', '2026-11-26T00:39:19Z')] },
      'pass', 'medium', /^Merge Risk Medium: a pass, flagged/m],
    ['"Qodo approved" in the second the review started', { comments: MEDIUM, labels: ['Qodo approved'], events: [labeled('Qodo approved', 'qodo-code-review[bot]', '2026-11-26T00:39:20Z')] },
      'pass', 'low', /counted Low/],
    ['"Qodo approved" with no time', { comments: MEDIUM, labels: ['Qodo approved'], events: [{ event: 'labeled', label: { name: 'Qodo approved' }, actor: { login: 'qodo-code-review[bot]' } }] },
      'pass', 'medium', /flagged/],
    // 5732d4b7: an undated newer review of the head could follow the label, so none vouches.
    ['"Qodo approved" after the dated review, beside an undated one on the head', {
      export: withRuns([{ run_id: 2, commit_sha: H230, status: 'completed', review_effort: 'standard', started_at: null },
        { run_id: 1, commit_sha: H230, status: 'completed', review_effort: 'extended', started_at: '2026-11-26T00:39:20.260352Z' }]),
      comments: MEDIUM, labels: ['Qodo approved'] }, 'pass', 'medium', /flagged/],
    ['"Qodo approved" beside a review with an unreadable start', {
      export: withRuns([{ run_id: 2, commit_sha: H230, status: 'completed', review_effort: 'standard', started_at: '26 Nov 2026' },
        { run_id: 1, commit_sha: H230, status: 'completed', review_effort: 'extended', started_at: '2026-11-26T00:39:20.260352Z' }]),
      comments: MEDIUM, labels: ['Qodo approved'] }, 'pass', 'medium', /flagged/],
    ['"Qodo approved" after both dated reviews of the head', {
      export: withRuns([{ run_id: 2, commit_sha: H230, status: 'completed', review_effort: 'standard', started_at: '2026-11-26T00:45:00Z' },
        { run_id: 1, commit_sha: H230, status: 'completed', review_effort: 'extended', started_at: '2026-11-26T00:39:20.260352Z' }]),
      comments: MEDIUM, labels: ['Qodo approved'] }, 'pass', 'low', /counted Low/],
    ['"Qodo approved" between two dated reviews of the head', {
      export: withRuns([{ run_id: 2, commit_sha: H230, status: 'completed', review_effort: 'standard', started_at: '2026-11-26T01:00:00Z' },
        { run_id: 1, commit_sha: H230, status: 'completed', review_effort: 'extended', started_at: '2026-11-26T00:39:20.260352Z' }]),
      comments: MEDIUM, labels: ['Qodo approved'] }, 'pass', 'medium', /flagged/],
    ['Qodo\'s real "Merge Risk: 🟡 Medium" label', { comments: LOW, labels: ['Merge Risk: 🟡 Medium'] }, 'pass', 'medium',
      /Merge Risk Medium \(the label says Medium, Qodo's comment on 5448eb7 Low; the higher counts\)/],
    ['"Merge Risk: 🔴 High"', { comments: LOW, labels: ['Merge Risk: 🔴 High'] }, 'fail', 'high', /^Merge Risk High \(the label says High/m],
    ['a "Merge Risk: 🟢 Low" a person applied', { comments: [], labels: ['Merge Risk: 🟢 Low'], events: [labeled('Merge Risk: 🟢 Low', HUMAN)] },
      'fail', 'high', /"Merge Risk: 🟢 Low" not applied by Qodo/],
    ['an unreadable "Merge Risk:" label', { comments: LOW, labels: ['Merge Risk: 🟣 Critical'] }, 'fail', 'high', /unreadable Merge Risk label/],
  ])('%s', (_, over, verdict, tier, reason) => {
    const r = gate(input(over));
    expect(r).toMatchObject({ verdict, tier });
    expect(reasonsOf(r)).toMatch(reason);
  });

  it('a dismissed High needs the human\'s read of the head (988ae540): the real #230 export', () => {
    const r = gate(input({ export: real230() }));
    expect(r).toMatchObject({ verdict: 'fail', tier: 'low' });
    expect(r.reasons).toEqual(['High finding 9761c8da was dismissed: the human approves that by reading this head and adding the human-read label']);
    const read = gate(input({ export: real230(), labels: ['human-read'] }));
    expect(read.verdict).toBe('pass');
    expect(reasonsOf(read)).toMatch(/1 dismissed High finding, approved by the human's read/);
    expect(gate(input({ export: real230(), labels: ['human-read'], receipts: [] })).verdict).toBe('fail');
  });
});

describe('GATE_JQ', () => {
  // Every gate() call above also runs the workflow's jq; CI must not skip that silently.
  it.runIf(process.env['CI'])('has jq to check against in CI', () => expect(HAS_JQ).toBe(true));
  it('the workflow runs only read commands on the PR, never its code (AGENTS.md security, the lead\'s 2026-12-02 brief)', () => {
    const yml = readFileSync(WORKFLOW, 'utf8');
    const code = yml.split('\n').filter((l) => !l.trimStart().startsWith('#')).join('\n');
    expect(code).toMatch(/^ {2}pull_request_target:\n {4}types: \[opened, synchronize, reopened, edited, labeled, unlabeled\]\n {4}branches: \[session\/week1, main\]$/m);
    expect(code).not.toMatch(/^ {2}pull_request:|actions\/checkout|^\s*-?\s*uses:|\bref:/m);
    // Same repository only: a fork's PR never spends the key.
    expect(code).toMatch(/github\.event_name == 'pull_request_target' &&\s+github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
    // A retarget runs again (1967fe4a); other edits (title, body) don't.
    expect(code).toMatch(/\(github\.event\.action != 'edited' \|\| github\.event\.changes\.base\.ref\.from\)/);
    // The job's own limit covers the wait; a cancel never strands a pending head (d4219877).
    expect(Number(/timeout-minutes: (\d+)/.exec(code)![1])).toBeGreaterThanOrEqual(Number(/POLL_MINUTES: '(\d+)'/.exec(code)![1]) + 5);
    expect(code).toMatch(/if: \(failure\(\) \|\| cancelled\(\)\) && steps\.pr\.outputs\.head != ''/);
    // The mark counts only replacements for this PR (61edbbd0, b8ff1d35): each run names its PR.
    expect(code).toMatch(/^run-name: "qodo-gate #\$\{\{ github\.event\.pull_request\.number \|\| github\.event\.issue\.number \}\}"$/m);
    expect(code).toMatch(/runs\?status=\$st&event=pull_request_target&per_page=100/);
    expect(code).toMatch(/\.display_title == \\"qodo-gate #\$PR\\" or any\(\.pull_requests\[\]\?; \.number == \$PR\)/);
    expect(code).toMatch(/^permissions: \{\}$/m);
    expect(code).toMatch(/ {6}statuses: write\n {6}pull-requests: read\n {6}contents: read\n {6}actions: read\n/);
    expect(code).toMatch(/--max-time 120/);
    expect(code).toMatch(/timeout 300 sh "\$dir\/install\.sh"/);
    expect(code).toMatch(/vars\.QODO_GATE == 'on'/);
    expect(code).toMatch(/cancel-in-progress: true/);
    expect(code.match(/secrets\.QODO_API_KEY/g)).toHaveLength(1);
    expect(code).not.toMatch(/set -x|--api-key|echo "?\$\{?QODO_API_KEY/);
    const qodoCalls = [...code.matchAll(/"\$HOME\/\.qodo\/bin\/qodo" (\S+)/g)].map((m) => m[1]);
    expect(new Set(qodoCalls)).toEqual(new Set(['read', '--version)"']));
  });

  it('is self-contained on main: no repo file, script or action at run time', () => {
    const code = readFileSync(WORKFLOW, 'utf8').split('\n').filter((l) => !l.trimStart().startsWith('#')).join('\n');
    expect(code).not.toMatch(/factory\/|test\/|\.github\/|\bnpm\b|GITHUB_WORKSPACE|checkout|^\s*-?\s*uses:|(?:^|\s)\.\/|^\s*(?:source|\.)\s+\S/m);
  });

  it('names the Actions policy pull_request_target needs on a public repo, scoped to this workflow', () => {
    const header = readFileSync(WORKFLOW, 'utf8').split('\non:')[0]!;
    expect(header).toMatch(/Since 2026-12-02 GitHub blocks\n#\s+pull_request_target in public repositories by default/);
    expect(header).toMatch(/target the workflow \.github\/workflows\/qodo-gate\.yml only, and\n#\s+allow both pull_request_target and issue_comment/);
  });

  it('says it runs only from the default branch (d3cceeb2)', () => {
    const header = readFileSync(WORKFLOW, 'utf8').split('\non:')[0]!;
    expect(header).toMatch(/Runs only once this file is on the default branch \(main\)/);
    expect(header).not.toMatch(/runs this file as the base branch has it/);
  });

  it.runIf(HAS_JQ)('is the program the workflow passes to jq', () => {
    const yml = readFileSync(WORKFLOW, 'utf8');
    expect(yml).toMatch(/--slurpfile e "\$work\/events\.ndjson" --slurpfile r "\$work\/receipts\.ndjson"/);
    expect(yml).toMatch(/--arg head "\$HEAD_SHA" --arg slug "\$REPO" --argjson pr "\$PR" "\$GATE_JQ"/);
    expect(PROGRAM).toMatch(/^# The jq twin of factory\/gate\.ts evaluateGate/);
  });
});

// ----- `npm run factory -- gate` -----

const ok = (stdout: string): ExecResult => ({ code: 0, stdout, stderr: '', timedOut: false });

interface Scene {
  heads: string[];
  labels?: string[];
  /** The head's commit statuses as `statusCheckRollup` gives them. */
  rollup?: unknown[];
  /** The PR's URL as GitHub spells it (default: SLUG's). */
  url?: string;
  findings?: string | ExecResult;
  comments?: unknown[];
}

/** gh, qodo and git as the gate calls them; records each call. */
function fakeExec(s: Scene) {
  const calls: { cmd: string; args: readonly string[] }[] = [];
  const heads = [...s.heads];
  const exec: Exec = async (cmd, args) => {
    calls.push({ cmd, args });
    const name = cmd.split('/').at(-1);
    if (name === 'git') return ok('git@github.com:ephemerallyCaden/qodo-2026.git\n');
    if (name === 'qodo') return typeof s.findings === 'object' ? s.findings : ok(s.findings ?? JSON.stringify(clean()));
    if (name === 'gh' && args[0] === 'pr') {
      const url = s.url ?? `https://github.com/${SLUG}/pull/${String(args[2])}`;
      return ok(JSON.stringify({ headRefOid: heads.length > 1 ? heads.shift() : heads[0], url, labels: (s.labels ?? []).map((n) => ({ name: n })), statusCheckRollup: s.rollup ?? [] }));
    }
    if (name === 'gh' && args[0] === 'api' && args.at(-1)!.endsWith('/events')) return ok(JSON.stringify([(s.labels ?? []).map((l) => labeled(l)), []]));
    if (name === 'gh' && args[0] === 'api') return ok(JSON.stringify([s.comments ?? LOW, []]));
    return { code: 127, stdout: '', stderr: 'unexpected', timedOut: false };
  };
  return { exec, calls };
}

async function cli(argv: string[], s: Scene) {
  const out: string[] = [];
  const err: string[] = [];
  const f = fakeExec(s);
  const code = await gateCommand(argv, { exec: f.exec, env: { PATH: '/usr/bin' }, cwd: '/r', home: '/h', print: (t) => out.push(t), printErr: (t) => err.push(t) });
  return { code, out: out.join(''), err: err.join(''), calls: f.calls };
}

const ROLLUP_RECEIPT = { __typename: 'StatusContext', context: 'qodo-gate/human-read', state: 'SUCCESS' };

describe('npm run factory -- gate', () => {
  it('prints the verdict and exits 0 on a pass, reading only Qodo and GitHub', async () => {
    const r = await cli(['--pr', '230'], { heads: [H230] });
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^qodo-gate #230 5448eb7: pass \(tier low\)\n {2}- Qodo review run 2167808/);
    expect(r.calls.map((c) => [c.cmd.split('/').at(-1), ...c.args.slice(0, 2)].join(' '))).toEqual([
      'git remote get-url', 'gh pr view', 'qodo read pr-review-session', 'gh api --paginate', 'gh api --paginate', 'gh pr view',
    ]);
    expect(r.calls.find((c) => c.cmd.endsWith('qodo'))!.args).toEqual(
      ['read', 'pr-review-session', 'findings', '--pr-url', `https://github.com/${SLUG}/pull/230`, '--extended', '--json']);
    expect(r.calls.filter((c) => c.args[0] === 'api').map((c) => c.args.at(-1))).toEqual([`repos/${SLUG}/issues/230/comments`, `repos/${SLUG}/issues/230/events`]);
    expect(r.calls.find((c) => c.args[0] === 'pr')!.args).toContain('headRefOid,url,labels,statusCheckRollup');
    expect(r.calls.every((c) => !c.args.some((a) => /^(?:-X|--method|-f|--field)/.test(a)))).toBe(true);
  });

  it('--json prints one JSON object; a fail exits 1', async () => {
    const r = await cli(['--pr', '230', '--json', '--github', SLUG], { heads: [H230], comments: HIGH });
    expect(r.code).toBe(1);
    expect(JSON.parse(r.out)).toMatchObject({ pr: 230, head: H230, verdict: 'fail', tier: 'high' });
    expect(r.calls.some((c) => c.cmd === 'git')).toBe(false);
  });

  it('uses GitHub\'s spelling of owner/repo, so a lowercase remote or --github still matches Qodo and the owner', async () => {
    const r = await cli(['--pr', '230', '--github', SLUG.toLowerCase()], { heads: [H230], comments: HIGH, labels: ['human-read'], rollup: [ROLLUP_RECEIPT] });
    expect(r.code).toBe(0);
    expect(r.calls.find((c) => c.cmd.endsWith('qodo'))!.args).toContain(`https://github.com/${SLUG}/pull/230`);
    expect(r.calls.filter((c) => c.args[0] === 'api').map((c) => c.args.at(-1))).toEqual([`repos/${SLUG}/issues/230/comments`, `repos/${SLUG}/issues/230/events`]);
    const odd = await cli(['--pr', '230'], { heads: [H230], url: 'https://github.com/someone/else/pull/230' });
    expect(odd.code).toBe(1);
    expect(odd.out).toMatch(/unexpected URL/);
  });

  it('human-read lets a High pass only with its receipt on the head (statusCheckRollup)', async () => {
    expect((await cli(['--pr', '230'], { heads: [H230], comments: HIGH, labels: ['human-read'], rollup: [ROLLUP_RECEIPT] })).code).toBe(0);
    expect((await cli(['--pr', '230'], { heads: [H230], comments: HIGH, labels: ['human-read'] })).code).toBe(1);
    expect((await cli(['--pr', '230'], { heads: [H230], comments: HIGH, labels: ['human-read'], rollup: [{ ...ROLLUP_RECEIPT, state: 'PENDING' }] })).code).toBe(1);
  });

  it('exits 2 while a review is running, and when the head moves during the read', async () => {
    const running = await cli(['--pr', '93'], { heads: ['6a16cfa66089c0cbb75f9ebbb1a3ce8492606f87'], findings: readFileSync(join(DIR, 'pr93-r2.findings.json'), 'utf8') });
    expect(running.code).toBe(2);
    const moved = await cli(['--pr', '230', '--json'], { heads: [H230, 'd'.repeat(40)] });
    expect(moved.code).toBe(2);
    expect(JSON.parse(moved.out)).toMatchObject({ head: 'd'.repeat(40), verdict: 'pending', reasons: ['the head moved from 5448eb7 during the read'] });
  });

  it.each<[string, ExecResult, RegExp]>([
    ['a failed qodo read', { code: 1, stdout: '', stderr: 'denied', timedOut: false }, /qodo read failed \(exit 1\)/],
    ['a timed-out qodo read', { code: null, stdout: '', stderr: '', timedOut: true }, /qodo read failed \(timed out\)/],
    ['a qodo that never started', { code: null, stdout: '', stderr: '', timedOut: false, error: 'ENOENT' }, /did not start/],
  ])('fails (exit 1) on %s', async (_, findings, reason) => {
    const r = await cli(['--pr', '230'], { heads: [H230], findings });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(reason);
  });

  it.each([
    [[], /--pr <N> is required/],
    [['--pr'], /--pr needs a value/],
    [['--pr', '0'], /--pr takes a PR number/],
    [['--pr', '12x'], /--pr takes a PR number/],
    [['--pr', '3', '--force'], /unknown argument "--force"/],
    [['--pr', '3', '--github', 'not a slug'], /bad GitHub repo/],
  ])('exits 2 on bad usage %j', async (argv, reason) => {
    const r = await cli(argv, { heads: [H230] });
    expect(r.code).toBe(2);
    expect(r.err).toMatch(reason);
    expect(r.calls.filter((c) => !c.cmd.endsWith('git'))).toEqual([]);
  });

  it('runs from the runner CLI without its lock or local config', async () => {
    const out: string[] = [];
    const f = fakeExec({ heads: [H230] });
    const d: CliDeps = {
      exec: f.exec, clock: { now: () => 0, sleep: async () => {} }, env: { PATH: '/usr/bin' }, cwd: '/h/repo', home: '/h', uid: 501, user: 'me',
      node: '/n/node', script: '/h/repo/factory/dist/bin.js', print: (t) => out.push(t), printErr: (t) => out.push(t),
    };
    expect(await main(['gate', '--pr', '230'], d)).toBe(0);
    expect(out.join('')).toMatch(/pass \(tier low\)/);
    expect(f.calls.some((c) => c.cmd.endsWith('lockf'))).toBe(false);
  });
});

// ----- the workflow's own steps, run by bash with stub gh, qodo, timeout and sleep -----

interface Step {
  /** qodo's stdout on read 1, 2, …; the last one repeats. An empty list makes every read exit 7. */
  reads: unknown[];
  /** The PR as `gh api repos/…/pulls/N` returns it on read 1, 2, …; the last one repeats. */
  prs?: Json[];
  comments?: unknown[];
  /** The PR's issue events; by default one `labeled` event per label of the last PR read. */
  events?: unknown[];
  /** The head's commit statuses before the step runs, newest first; the stub adds each POST in front. */
  statuses?: Json[];
  /** This workflow's runs (`id`, `status`) as the Actions API lists them. */
  runs?: Json[];
  /** Every qodo read prints this and exits 1. */
  fail?: { stdout: string; stderr: string };
  env?: Record<string, string>;
}

const prJson = (over: Json = {}): Json => ({
  head: { sha: H230, repo: { full_name: SLUG } }, base: { ref: 'session/week1' }, state: 'open', labels: [], ...over,
});
const named = (...names: string[]) => names.map((name) => ({ name }));
const withRun = (run: Json) => {
  const o = clean();
  o.review_runs = [{ run_id: 9, commit_sha: H230, started_at: '2026-12-02T23:00:00Z', ...run }, ...o.review_runs.slice(1)];
  return o;
};
const RUNNING = withRun({ status: 'started', review_effort: null });
/** A run of this workflow as the Actions API lists it, with its jobs. */
const run = (id: number, status: string, over: Json = {}): Json => ({
  id, status, event: 'pull_request_target', display_title: 'qodo-gate #230', pull_requests: [], jobs: [{ name: 'gate', status }], ...over,
});
const SELF = run(100, 'in_progress');
const DONE = clean();

/** gh as the workflow calls it: GETs answered from the scene's files (through `--jq` with real jq), POSTs recorded. */
const STUB_GH = `#!/bin/bash
nth() { local n=$(( $(cat "$SIM/$1.n" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$SIM/$1.n"
  while [ "$n" -gt 0 ] && [ ! -f "$SIM/$1.$n.json" ]; do n=$((n - 1)); done; [ "$n" -gt 0 ] && echo "$SIM/$1.$n.json"; }
method=GET; jqx=""; ep=""; fields=(); pages=no
while [ $# -gt 0 ]; do
  case "$1" in
    api | --slurp) ;;
    --paginate) pages=yes ;;
    --method) shift; method="$1" ;;
    --jq) shift; jqx="$1" ;;
    -f) shift; fields+=("$1") ;;
    *) ep="$1" ;;
  esac
  shift
done
if [ "$method" = POST ]; then
  for f in "\${fields[@]}"; do case "$f" in context=*) c="\${f#context=}" ;; state=*) s="\${f#state=}" ;; description=*) d="\${f#description=}" ;; target_url=*) u="\${f#target_url=}" ;; esac; done
  printf '%s\\t%s\\t%s\\n' "$c" "$s" "$d" >> "$SIM/posts.tsv"
  jq --arg c "$c" --arg s "$s" --arg u "$u" '[{context: $c, state: $s, target_url: $u}] + .' "$SIM/statuses.json" > "$SIM/statuses.new"
  mv "$SIM/statuses.new" "$SIM/statuses.json"
  exit 0
fi
case "$ep" in
  */actions/workflows/*)
    # This workflow's runs with the status (and event) the query asks for.
    st=$(printf '%s' "$ep" | sed -n 's/.*[?&]status=\\([a-z_]*\\).*/\\1/p')
    ev=$(printf '%s' "$ep" | sed -n 's/.*[?&]event=\\([a-z_]*\\).*/\\1/p')
    f="$SIM/runs.page"
    jq --arg st "$st" --arg ev "$ev" '{workflow_runs: [.[] | select(.status == $st and ($ev == "" or .event == $ev)) | del(.jobs)]}' "$SIM/runs.json" > "$f" ;;
  */actions/runs/*/jobs*)
    id=$(printf '%s' "$ep" | sed -n 's|.*actions/runs/\\([0-9]*\\)/jobs.*|\\1|p')
    f="$SIM/jobs.page"
    jq --argjson id "$id" '{jobs: ([.[] | select(.id == $id) | .jobs // []] | add // [])}' "$SIM/runs.json" > "$f" ;;
  */comments*) f="$SIM/comments.json" ;;
  */events*) f="$SIM/events.json" ;;
  */statuses*)
    # The list, newest first: one page of per_page=100 unless --paginate.
    f="$SIM/statuses.page"
    if [ "$pages" = yes ]; then cp "$SIM/statuses.json" "$f"; else jq '.[0:100]' "$SIM/statuses.json" > "$f"; fi ;;
  */status\\?* | */status)
    # The combined status: the latest status of each context.
    f="$SIM/status.json"
    jq '{statuses: [reduce .[] as $s ({}; if has($s.context) then . else .[$s.context] = $s end) | .[]]}' "$SIM/statuses.json" > "$f" ;;
  */pulls/*) f=$(nth pr) ;;
  *) exit 9 ;;
esac
if [ -n "$jqx" ]; then jq -rc "$jqx" "$f"; else cat "$f"; fi
`;

/** Runs one step's `run:` script as the job would, and returns its exit code, statuses posted, output and reads. */
function runStep(stepId: string, s: Step) {
  const dir = tempDir('qodo-gate-step-');
  const bin = join(dir, 'bin');
  const home = join(dir, 'home');
  mkdirSync(bin);
  mkdirSync(join(home, '.qodo/bin'), { recursive: true });
  const write = (path: string, text: string, exec = false) => {
    writeFileSync(path, text);
    if (exec) chmodSync(path, 0o755);
  };
  const prs = s.prs ?? [prJson()];
  s.reads.forEach((r, i) => write(join(dir, `read.${i + 1}.json`), JSON.stringify(r)));
  prs.forEach((p, i) => write(join(dir, `pr.${i + 1}.json`), JSON.stringify(p)));
  write(join(dir, 'comments.json'), JSON.stringify(s.comments ?? LOW));
  write(join(dir, 'events.json'), JSON.stringify(s.events ?? (prs.at(-1)!['labels'] as { name: string }[]).map((l) => labeled(l.name))));
  write(join(dir, 'statuses.json'), JSON.stringify(s.statuses ?? []));
  write(join(dir, 'runs.json'), JSON.stringify(s.runs ?? [SELF]));
  write(join(bin, 'timeout'), '#!/bin/bash\nshift\nexec "$@"\n', true);
  write(join(bin, 'sleep'), '#!/bin/bash\nexit 0\n', true);
  write(join(bin, 'gh'), STUB_GH, true);
  if (s.fail) {
    write(join(dir, 'fail.out'), s.fail.stdout);
    write(join(dir, 'fail.err'), s.fail.stderr);
  }
  write(join(home, '.qodo/bin/qodo'), `#!/bin/bash
n=$(( $(cat "$SIM/read.n" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$SIM/read.n"
[ -n "$QODO_API_KEY" ] || exit 3
# The key exactly as the CLI would see it (none of the step's own whitespace).
[ -z "$EXPECT_KEY" ] || [ "$QODO_API_KEY" = "$EXPECT_KEY" ] || exit 4
if [ -f "$SIM/fail.out" ]; then cat "$SIM/fail.out"; cat "$SIM/fail.err" >&2; exit 1; fi
while [ "$n" -gt 0 ] && [ ! -f "$SIM/read.$n.json" ]; do n=$((n - 1)); done
[ "$n" -gt 0 ] || exit 7
cat "$SIM/read.$n.json"\n`, true);
  const script = join(dir, 'step.sh');
  write(script, block('run', `id: ${stepId}`));
  const out = join(dir, 'output');
  write(out, '');
  // A loop that never ends (a broken exit) fails the test instead of hanging the run.
  const r = spawnSync('bash', [script], {
    encoding: 'utf8', timeout: 20_000, killSignal: 'SIGKILL',
    env: {
      PATH: `${bin}:${process.env['PATH'] ?? '/usr/bin:/bin'}`, HOME: home, SIM: dir, RUNNER_TEMP: dir,
      REPO: SLUG, PR: '230', HEAD_SHA: H230, BASE: 'session/week1', CONTEXT: 'qodo-gate', EVENT: 'pull_request_target', ACTION: 'synchronize',
      LABEL: '', SENDER: OWNER, OWNER, EVENT_HEAD: H230, JOB_STATUS: 'failure', QODO_API_KEY: 'stub-key', QODO_BASE_URL: 'https://sdk.qodo.ai',
      GATE_JQ: PROGRAM, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(dir, 'summary'), RUN_ID: '100', RUN_URL: `https://github.com/${SLUG}/actions/runs/100`,
      POLL_SECONDS: '0', CONFIRM_SECONDS: '0', POLL_MINUTES: '25', ...s.env,
    },
  });
  const read = (name: string) => { try { return readFileSync(join(dir, name), 'utf8'); } catch { return ''; } };
  const all = read('posts.tsv').split('\n').filter(Boolean).map((l) => l.split('\t') as [string, string, string]);
  const context = s.env?.['CONTEXT'] ?? 'qodo-gate';
  return {
    code: r.status, log: r.stdout + r.stderr, output: read('output'), reads: Number(read('read.n') || 0),
    /** This run's `qodo-gate` (or report-only) statuses, as [state, description]. */
    posts: all.filter(([c]) => c === context).map(([, st, d]) => [st, d]),
    receipts: all.filter(([c]) => c === 'qodo-gate/human-read').map(([, st, d]) => [st, d]),
    /** Every status posted, as [context, state, description]. */
    all,
  };
}

describe.runIf(HAS_JQ)('the workflow\'s Gate step (stub gh and qodo)', () => {
  it('a push waits while Qodo runs, then posts the verdict once two reads agree', () => {
    const r = runStep('gate', { reads: [RUNNING, RUNNING, DONE] });
    expect(r.code).toBe(0);
    expect(r.reads).toBe(4);
    expect(r.posts).toEqual([
      ['pending', 'waiting for Qodo on 5448eb7'],
      ['pending', 'Qodo finished on 5448eb7; confirming its findings'],
      ['success', expect.stringMatching(/^pass, tier low: /)],
    ]);
    expect(r.output).toMatch(/^posted=true$/m);
  });

  it('never passes on findings that are still landing: a later read with an open High fails', () => {
    const late = clean();
    findingsOf(late)[0]!['attribution_status'] = 'pending';
    const r = runStep('gate', { reads: [DONE, late] });
    expect(r.posts.at(-1)).toEqual(['failure', expect.stringMatching(/^fail, tier low: High finding 9761c8da is unsettled/)]);
    expect(r.posts.some(([state]) => state === 'success')).toBe(false);
    expect(r.reads).toBe(3);
  });

  it('a label confirms with a second read too, so late findings count there as well (ba17cc28)', () => {
    const late = clean();
    findingsOf(late)[0]!['attribution_status'] = 'pending';
    const r = runStep('gate', { reads: [DONE, late], env: { ACTION: 'labeled' } });
    expect(r.posts.some(([state]) => state === 'success')).toBe(false);
    expect(r.posts.at(-1)).toEqual(['failure', expect.stringMatching(/High finding 9761c8da is unsettled/)]);
  });

  it('times out to failure "review incomplete", never success and never pending', () => {
    const r = runStep('gate', { reads: [RUNNING], env: { POLL_MINUTES: '0' } });
    expect(r.code).toBe(0);
    expect(r.posts).toEqual([
      ['pending', 'waiting for Qodo on 5448eb7'],
      ['failure', 'review incomplete after 0 min: a Qodo review is still running on 5448eb7'],
    ]);
  });

  it('the owner\'s human-read posts a receipt on the head it read, and lets a High pass (7a6d441c)', () => {
    const env = { ACTION: 'labeled', LABEL: 'human-read' };
    const r = runStep('gate', { reads: [DONE], comments: HIGH, prs: [prJson({ labels: named('human-read') })], env });
    expect(r.receipts).toEqual([['success', `read by ${OWNER} on 5448eb7`]]);
    expect(r.reads).toBe(2);
    expect(r.posts).toEqual([['pending', 'Qodo finished on 5448eb7; confirming its findings'], ['success', expect.stringMatching(/^pass, tier high: /)]]);
    // Anyone else's label, or a label on a head pushed over since, leaves no receipt.
    for (const over of [{ SENDER: 'someone-else' }, { EVENT_HEAD: 'f'.repeat(40) }]) {
      const o = runStep('gate', { reads: [DONE], comments: HIGH, prs: [prJson({ labels: named('human-read') })], env: { ...env, ...over } });
      expect(o.receipts).toEqual([]);
      expect(o.posts.at(-1)).toEqual(['failure', expect.stringMatching(/^fail, tier high: Merge Risk High: the human reads this head first/)]);
    }
  });

  it('an old receipt is no read once someone else re-added the label the owner withdrew (4cb9a0d5)', () => {
    const events = [labeled('human-read'), { event: 'unlabeled', label: { name: 'human-read' }, actor: { login: OWNER } }, labeled('human-read', 'someone-else')];
    const r = runStep('gate', {
      reads: [DONE], comments: HIGH, prs: [prJson({ labels: named('human-read') })], events,
      statuses: [{ context: 'qodo-gate/human-read', state: 'success', target_url: `https://github.com/${SLUG}/actions/runs/90` }],
      env: { ACTION: 'labeled', LABEL: 'human-read', SENDER: 'someone-else' },
    });
    expect(r.receipts).toEqual([]);
    expect(r.posts.at(-1)).toEqual(['failure', expect.stringMatching(/the human reads this head first/)]);
  });

  it('a push after the human read leaves human-read without a receipt on the new head, so a High fails again', () => {
    const r = runStep('gate', { reads: [DONE], comments: HIGH, prs: [prJson({ labels: named('human-read') })] });
    expect(r.receipts).toEqual([]);
    expect(r.posts.at(-1)).toEqual(['failure', expect.stringMatching(/the human reads this head first/)]);
  });

  it('a label while Qodo is still going waits like a push (it cancelled the push\'s wait)', () => {
    const r = runStep('gate', { reads: [RUNNING, DONE], env: { ACTION: 'labeled' } });
    expect(r.posts.map(([state]) => state)).toEqual(['pending', 'pending', 'success']);
  });

  it.each<[string, Json]>([
    ['a newer push moved the head', prJson({ head: { sha: 'e'.repeat(40), repo: { full_name: SLUG } } })],
    ['the PR was retargeted (1967fe4a)', prJson({ base: { ref: 'main' } })],
    ['the PR was closed', prJson({ state: 'closed' })],
  ])('marks nothing once %s', (_, later) => {
    const r = runStep('gate', { reads: [RUNNING], prs: [prJson(), later] });
    expect(r.code).toBe(0);
    expect(r.posts).toEqual([['pending', 'waiting for Qodo on 5448eb7']]);
    expect(r.log).toMatch(/not marking 5448eb7 for session\/week1/);
  });

  it('fails after three failed qodo reads in a row, and on a missing key', () => {
    const r = runStep('gate', { reads: [] });
    expect(r.code).toBe(1);
    expect(r.posts.at(-1)).toEqual(['failure', 'qodo read failed (exit 7), 3 times in a row']);
    const k = runStep('gate', { reads: [DONE], env: { QODO_API_KEY: '' } });
    expect(k.code).toBe(1);
    expect(k.posts).toEqual([['failure', 'the QODO_API_KEY secret is missing']]);
    expect(k.reads).toBe(0);
  });

  // The live gate's first runs failed "qodo read failed (exit 1), 3 times in a row" with nothing more to go
  // on: the step threw away qodo's output. Now only its error code shows, never the output or the key.
  it.each<[string, { stdout: string; stderr: string }, string]>([
    ['a rejected key (the CLI\'s JSON error)', {
      stdout: '{"error":{"code":"invalid_token","message":"Your API key was rejected (invalid or revoked). Run `qodo login` to sign in again."}}\n',
      stderr: '  trace 004d85fddf5728c473dc2759bdd2ec22\n' }, 'qodo read failed (exit 1, invalid_token), 3 times in a row'],
    ['a managed-tool error on stderr', { stdout: '', stderr: 'error: MT-AUTH-FORBIDDEN: the key cannot read this repository\n' },
      'qodo read failed (exit 1, MT-AUTH-FORBIDDEN), 3 times in a row'],
    ['tools that never loaded (no usable credentials)', { stdout: '', stderr: "error: unknown option '--pr-url'\n" },
      'qodo read failed (exit 1, tools-not-loaded), 3 times in a row'],
    ['nothing recognisable', { stdout: 'oops', stderr: 'something broke\n' }, 'qodo read failed (exit 1), 3 times in a row'],
  ])('names the CLI\'s error code on a failed read: %s', (_, fail, status) => {
    const r = runStep('gate', { reads: [DONE], fail });
    expect(r.code).toBe(1);
    expect(r.posts.at(-1)).toEqual(['failure', status]);
    expect(r.log).not.toMatch(/rejected|cannot read this repository|something broke|oops|trace 004d/);
  });

  it('never prints the key, even when the CLI echoes it as its "code"', () => {
    const key = 'QK-SECRET-0123456789';
    const r = runStep('gate', {
      reads: [DONE], env: { QODO_API_KEY: key },
      fail: { stdout: JSON.stringify({ error: { code: key, message: key } }), stderr: `${key} QK-SECRET\n` },
    });
    expect(r.posts.at(-1)).toEqual(['failure', 'qodo read failed (exit 1), 3 times in a row']);
    expect(`${r.log}${JSON.stringify(r.all)}`).not.toContain('QK-SECRET');
  });

  it('reads with the key trimmed of the whitespace a paste can leave around it', () => {
    const r = runStep('gate', { reads: [DONE], env: { QODO_API_KEY: ' stub-key\n', EXPECT_KEY: 'stub-key', ACTION: 'labeled' } });
    expect(r.posts.at(-1)).toEqual(['success', expect.stringMatching(/^pass, tier low/)]);
  });

  it('PRs into main report under their own context, never `qodo-gate` (1967fe4a)', () => {
    const r = runStep('gate', { reads: [DONE], prs: [prJson({ base: { ref: 'main' } })], env: { BASE: 'main', CONTEXT: 'qodo-gate (report only)', ACTION: 'labeled' } });
    expect(r.posts.at(-1)).toEqual(['success', expect.stringMatching(/^pass, tier low/)]);
  });
});

describe.runIf(HAS_JQ)('the workflow\'s Read the PR step', () => {
  it.each<[string, Json, string]>([
    ['an open same-repo PR into session/week1', prJson(), `head=${H230}\nbase=session/week1\ncontext=qodo-gate\n`],
    ['one into main reports under its own context', prJson({ base: { ref: 'main' } }), `head=${H230}\nbase=main\ncontext=qodo-gate (report only)\n`],
    ['a fork\'s PR: never spends the key', prJson({ head: { sha: H230, repo: { full_name: 'someone/qodo-2026' } } }), ''],
    ['a PR whose fork is gone', prJson({ head: { sha: H230, repo: null } }), ''],
    ['a closed PR', prJson({ state: 'closed' }), ''],
    ['a PR into another branch', prJson({ base: { ref: 'feature/x' } }), ''],
  ])('%s', (_, pr, output) => {
    const r = runStep('pr', { reads: [], prs: [pr] });
    expect(r.code).toBe(0);
    expect(r.output).toBe(output);
    // A run that gates shows itself first, before any read (0adf7c57); one that doesn't posts nothing.
    const context = /context=(.*)\n/.exec(output)?.[1];
    expect(r.all).toEqual(context ? [[context, 'pending', 'checking Qodo on 5448eb7']] : []);
  });
});

describe.runIf(HAS_JQ)('the workflow\'s failure mark (d4219877)', () => {
  const status = (run: number) => ({ context: 'qodo-gate', state: 'pending', target_url: `https://github.com/${SLUG}/actions/runs/${run}` });
  it.each<[string, Json[], boolean]>([
    ['this run left the head pending', [status(100)], true],
    ['an older run posted last', [status(90)], true],
    ['nothing posted yet', [], true],
    ['a newer run (the one that cancelled this) posted', [status(120)], false],
  ])('%s', (_, statuses, marks) => {
    const r = runStep('mark', { reads: [], statuses });
    expect(r.code).toBe(0);
    expect(r.posts).toEqual(marks ? [['failure', 'the gate run stopped before a verdict (failed or timed out); see the run']] : []);
  });

  const CANCELLED = 'superseded run cancelled with no newer run for this PR; push, label or re-run to re-evaluate';
  it.each<[string, Json[], boolean]>([
    ['a newer run for this PR is queued behind this one (0adf7c57)', [SELF, run(130, 'pending')], false],
    ['a newer run for this PR has just started', [SELF, run(130, 'in_progress')], false],
    ['a newer run names this PR in pull_requests', [SELF, run(130, 'queued', { display_title: 'something else', pull_requests: [{ number: 230 }] })], false],
    ['only this run is going', [SELF], true],
    ['an older run for this PR is still queued', [run(90, 'queued'), SELF], true],
    ['a newer run for this PR already finished (and posted nothing here)', [SELF, run(130, 'completed')], true],
    // 61edbbd0 / b8ff1d35: only a replacement for this PR, with a gate job still to run, holds the mark back.
    ['a newer run of another PR', [SELF, run(130, 'queued', { display_title: 'qodo-gate #231', pull_requests: [{ number: 231 }] })], true],
    ['a newer issue_comment run for this PR', [SELF, run(130, 'queued', { event: 'issue_comment' })], true],
    ['a newer run for this PR whose gate job was skipped', [SELF, run(130, 'in_progress', { jobs: [{ name: 'gate', status: 'completed' }] })], true],
  ])('%s', (_, runs, marks) => {
    const r = runStep('mark', { reads: [], statuses: [status(100)], runs, env: { JOB_STATUS: 'cancelled' } });
    expect(r.code).toBe(0);
    expect(r.posts).toEqual(marks ? [['failure', CANCELLED]] : []);
  });

  it('says a failed run failed, and a cancelled one how to re-check', () => {
    expect(runStep('mark', { reads: [], env: { JOB_STATUS: 'failure' } }).posts)
      .toEqual([['failure', 'the gate run stopped before a verdict (failed or timed out); see the run']]);
    expect(runStep('mark', { reads: [], env: { JOB_STATUS: 'cancelled' } }).posts).toEqual([['failure', CANCELLED]]);
  });

  it('never marks a head that moved on', () => {
    const r = runStep('mark', { reads: [], prs: [prJson({ head: { sha: 'e'.repeat(40), repo: { full_name: SLUG } } })] });
    expect(r.posts).toEqual([]);
  });

  it('finds a newer run\'s status behind more than 100 newer statuses of other contexts (a38b0638)', () => {
    const others = Array.from({ length: 101 }, (_, i) => ({ context: `ci/check-${i}`, state: 'success', target_url: 'https://example.test' }));
    const r = runStep('mark', { reads: [], statuses: [...others, status(120), status(100)] });
    expect(r.posts).toEqual([]);
  });
});
