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

/** PR #230's last review: three findings, all settled (one High dismissed as a false positive). */
const H230 = '5448eb71a336212da917b2067f7bac886380cf78';
const clean = () => fixture('pr230-r4.findings.json') as Json & { findings: Json[]; review_runs: Json[] };
const findingsOf = (o: { findings: Json[] }) => o.findings;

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

function input(over: Partial<GateInput> & { export?: unknown } = {}): GateInput {
  const { export: o = clean(), ...rest } = over;
  return { findings: typeof o === 'string' ? o : JSON.stringify(o), head: H230, labels: [], comments: LOW, slug: SLUG, pr: 230, ...rest };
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

  it('counts dismissed and implemented findings as settled, and lists open Lows without blocking', () => {
    const o = clean();
    expect(findingsOf(o).map((f) => `${String(f['action_level'])} ${String(f['attribution_status'])}`))
      .toEqual(['action_required dismissed', 'action_required implemented', 'remediation_recommended implemented']);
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
    ['Medium with "Qodo approved" counts Low', MEDIUM, ['Qodo approved'], 'pass', 'low', /counted Low by the "Qodo approved" label/],
    ['High fails until the human reads it', HIGH, [], 'fail', 'high', /Merge Risk High: the human reads this PR first and adds the human-read label/],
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
    expect(mergeRisk(real, [], '39f59cb1f8651dbd81ef48c0a24734c958e0c529', SLUG)).toEqual({ level: 'Medium', why: 'Merge Risk Medium' });
    expect(mergeRisk(fixture('pr245.comments.json') as Comment[], [], '82d5e88c0174e09e7d686c1b2afe433ca5736a89', SLUG).level).toBe('High');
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
    expect(mergeRisk(comments, [], H230, SLUG).why).toMatch(why);
    const r = gate(input({ comments }));
    expect(r).toMatchObject({ verdict: 'fail', tier: 'high' });
  });

  it.each<[string, Comment[], string[], GateResult['verdict'], GateResult['tier'], RegExp]>([
    ['a Risk label alone', [], ['Risk: Low'], 'pass', 'low', /^Merge Risk Low$/m],
    ['a Risk label that agrees with the comment', MEDIUM, ['Risk: Medium'], 'pass', 'medium', /^Merge Risk Medium: a pass/m],
    ['a label lower than the comment: the higher counts', HIGH, ['Risk: Low'], 'fail', 'high', /Merge Risk High \(the label says Low, Qodo's comment on 5448eb7 High; the higher counts\)/],
    ['a label higher than the comment', LOW, ['Risk: High'], 'fail', 'high', /Merge Risk High \(the label says High/],
    ['a label over an unreadable comment', LOW.map((c) => ({ ...c, body: c.body.replace('🟢 Low', '🟣 Odd') })), ['Risk: Medium'], 'pass', 'medium', /^Merge Risk Medium: a pass/m],
    ['an unreadable Risk label, whatever the comment says', LOW, ['Risk: Critical'], 'fail', 'high', /unreadable Merge Risk label "Risk: Critical", treated as High/],
    ['a lowercase risk label', LOW, ['risk: low'], 'fail', 'high', /unreadable Merge Risk label "risk: low"/],
    ['two Risk labels that disagree', LOW, ['Risk: Low', 'Risk: High'], 'fail', 'high', /unreadable Merge Risk label/],
    ['a Risk label Medium with "Qodo approved"', [], ['Risk: Medium', 'Qodo approved'], 'pass', 'low', /counted Low by the "Qodo approved" label/],
  ])('reads Qodo\'s Risk label first: %s', (_, comments, labels, verdict, tier, reason) => {
    const r = gate(input({ comments, labels }));
    expect(r).toMatchObject({ verdict, tier });
    expect(reasonsOf(r)).toMatch(reason);
  });

  it('agrees blocks that repeat the same level, e.g. the summary comment edited in place', () => {
    expect(gate(input({ comments: [...LOW, ...LOW] }))).toMatchObject({ verdict: 'pass', tier: 'low' });
  });
});

describe('GATE_JQ', () => {
  // Every gate() call above also runs the workflow's jq; CI must not skip that silently.
  it.runIf(process.env['CI'])('has jq to check against in CI', () => expect(HAS_JQ).toBe(true));
  it('the workflow runs only read commands on the PR, never its code (AGENTS.md security, the lead\'s 2026-12-02 brief)', () => {
    const yml = readFileSync(WORKFLOW, 'utf8');
    const code = yml.split('\n').filter((l) => !l.trimStart().startsWith('#')).join('\n');
    expect(code).toMatch(/^ {2}pull_request_target:\n {4}types: \[opened, synchronize, reopened, labeled, unlabeled\]\n {4}branches: \[session\/week1, main\]$/m);
    expect(code).not.toMatch(/^ {2}pull_request:|actions\/checkout|^\s*-?\s*uses:|\bref:/m);
    // Same repository only: a fork's PR never spends the key.
    expect(code).toMatch(/github\.event_name == 'pull_request_target' &&\s+github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
    // The job's own limit covers the wait.
    expect(Number(/timeout-minutes: (\d+)/.exec(code)![1])).toBeGreaterThanOrEqual(Number(/POLL_MINUTES: '(\d+)'/.exec(code)![1]) + 5);
    expect(code).toMatch(/^permissions: \{\}$/m);
    expect(code).toMatch(/ {6}statuses: write\n {6}pull-requests: read\n {6}contents: read\n/);
    expect(code).toMatch(/vars\.QODO_GATE == 'on'/);
    expect(code).toMatch(/cancel-in-progress: true/);
    expect(code.match(/secrets\.QODO_API_KEY/g)).toHaveLength(1);
    expect(code).not.toMatch(/set -x|--api-key|echo "?\$\{?QODO_API_KEY/);
    const qodoCalls = [...code.matchAll(/"\$HOME\/\.qodo\/bin\/qodo" (\S+)/g)].map((m) => m[1]);
    expect(new Set(qodoCalls)).toEqual(new Set(['read', '--version)"']));
  });

  it.runIf(HAS_JQ)('is the program the workflow passes to jq', () => {
    const yml = readFileSync(WORKFLOW, 'utf8');
    expect(yml).toMatch(/--arg head "\$HEAD_SHA" --arg slug "\$REPO" --argjson pr "\$PR" "\$GATE_JQ"/);
    expect(PROGRAM).toMatch(/^# The jq twin of factory\/gate\.ts evaluateGate/);
  });
});

// ----- `npm run factory -- gate` -----

const ok = (stdout: string): ExecResult => ({ code: 0, stdout, stderr: '', timedOut: false });

interface Scene {
  heads: string[];
  labels?: string[];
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
    if (name === 'gh' && args[0] === 'pr') return ok(JSON.stringify({ headRefOid: heads.length > 1 ? heads.shift() : heads[0], labels: (s.labels ?? []).map((n) => ({ name: n })) }));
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

describe('npm run factory -- gate', () => {
  it('prints the verdict and exits 0 on a pass, reading only Qodo and GitHub', async () => {
    const r = await cli(['--pr', '230'], { heads: [H230] });
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^qodo-gate #230 5448eb7: pass \(tier low\)\n {2}- Qodo review run 2167808/);
    expect(r.calls.map((c) => [c.cmd.split('/').at(-1), ...c.args.slice(0, 2)].join(' '))).toEqual([
      'git remote get-url', 'gh pr view', 'qodo read pr-review-session', 'gh api --paginate', 'gh pr view',
    ]);
    expect(r.calls.find((c) => c.cmd.endsWith('qodo'))!.args).toEqual(
      ['read', 'pr-review-session', 'findings', '--pr-url', `https://github.com/${SLUG}/pull/230`, '--extended', '--json']);
    expect(r.calls.every((c) => !c.args.some((a) => /^(?:-X|--method|-f|--field)/.test(a)))).toBe(true);
  });

  it('--json prints one JSON object; a fail exits 1', async () => {
    const r = await cli(['--pr', '230', '--json', '--github', SLUG], { heads: [H230], comments: HIGH });
    expect(r.code).toBe(1);
    expect(JSON.parse(r.out)).toMatchObject({ pr: 230, head: H230, verdict: 'fail', tier: 'high' });
    expect(r.calls.some((c) => c.cmd === 'git')).toBe(false);
  });

  it('labels come from the PR: human-read lets a High pass', async () => {
    expect((await cli(['--pr', '230'], { heads: [H230], comments: HIGH, labels: ['human-read'] })).code).toBe(0);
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
  env?: Record<string, string>;
}

const prJson = (over: Json = {}): Json => ({
  head: { sha: H230, repo: { full_name: SLUG } }, base: { ref: 'session/week1' }, state: 'open', labels: [], ...over,
});
const withRun = (run: Json) => {
  const o = clean();
  o.review_runs = [{ run_id: 9, commit_sha: H230, started_at: '2026-12-02T23:00:00Z', ...run }, ...o.review_runs.slice(1)];
  return o;
};
const RUNNING = withRun({ status: 'started', review_effort: null });
const DONE = clean();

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
  s.reads.forEach((r, i) => write(join(dir, `read.${i + 1}.json`), JSON.stringify(r)));
  (s.prs ?? [prJson()]).forEach((p, i) => write(join(dir, `pr.${i + 1}.json`), JSON.stringify(p)));
  write(join(dir, 'comments.ndjson'), (s.comments ?? LOW).map((c) => `${JSON.stringify(c)}\n`).join(''));
  // Picks file <name>.<n>.json for call n of <counter>, else the highest one there is.
  const nth = `nth() { local n=$(( $(cat "$SIM/$1.n" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$SIM/$1.n"
  while [ "$n" -gt 0 ] && [ ! -f "$SIM/$2.$n.json" ]; do n=$((n - 1)); done; [ "$n" -gt 0 ] && echo "$SIM/$2.$n.json"; }\n`;
  write(join(bin, 'timeout'), '#!/bin/bash\nshift\nexec "$@"\n', true);
  write(join(bin, 'sleep'), '#!/bin/bash\nexit 0\n', true);
  write(join(bin, 'gh'), `#!/bin/bash\n${nth}case "$*" in
  *"--method POST"*)
    while [ $# -gt 0 ]; do case "$1" in state=*) st="\${1#state=}" ;; description=*) de="\${1#description=}" ;; esac; shift; done
    printf '%s\\t%s\\n' "$st" "$de" >> "$SIM/posts.tsv" ;;
  *"/comments"*) cat "$SIM/comments.ndjson" ;;
  *"/pulls/"*) f=$(nth pr pr); if [[ "$*" == *--jq* ]]; then jq -r .head.sha "$f"; else cat "$f"; fi ;;
  *) exit 9 ;;
esac\n`, true);
  write(join(home, '.qodo/bin/qodo'), `#!/bin/bash\n${nth}[ -n "$QODO_API_KEY" ] || exit 3
f=$(nth qodo read) || exit 7
cat "$f"\n`, true);
  const script = join(dir, 'step.sh');
  write(script, block('run', `id: ${stepId}`));
  const out = join(dir, 'output');
  write(out, '');
  // A loop that never ends (a broken exit) fails the test instead of hanging the run.
  const r = spawnSync('bash', [script], {
    encoding: 'utf8', timeout: 20_000, killSignal: 'SIGKILL',
    env: {
      PATH: `${bin}:${process.env['PATH'] ?? '/usr/bin:/bin'}`, HOME: home, SIM: dir, RUNNER_TEMP: dir,
      REPO: SLUG, PR: '230', HEAD_SHA: H230, PREFIX: '', ACTION: 'synchronize', QODO_API_KEY: 'stub-key', QODO_BASE_URL: 'https://sdk.qodo.ai',
      GATE_JQ: PROGRAM, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(dir, 'summary'), RUN_URL: 'https://example.test/run',
      POLL_SECONDS: '0', POLL_MINUTES: '25', ...s.env,
    },
  });
  const read = (name: string) => { try { return readFileSync(join(dir, name), 'utf8'); } catch { return ''; } };
  const posts = read('posts.tsv').split('\n').filter(Boolean).map((l) => l.split('\t') as [string, string]);
  return { code: r.status, posts, log: r.stdout + r.stderr, output: read('output'), reads: Number(read('qodo.n') || 0) };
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

  it('times out to failure "review incomplete", never success and never pending', () => {
    const r = runStep('gate', { reads: [RUNNING], env: { POLL_MINUTES: '0' } });
    expect(r.code).toBe(0);
    expect(r.posts).toEqual([
      ['pending', 'waiting for Qodo on 5448eb7'],
      ['failure', 'review incomplete after 0 min: a Qodo review is still running on 5448eb7'],
    ]);
  });

  it('a label posts at once when Qodo is done, so human-read takes effect straight away', () => {
    const r = runStep('gate', { reads: [DONE], comments: HIGH, prs: [prJson({ labels: [{ name: 'human-read' }] })], env: { ACTION: 'labeled' } });
    expect(r.reads).toBe(1);
    expect(r.posts).toEqual([['success', expect.stringMatching(/^pass, tier high: /)]]);
    const off = runStep('gate', { reads: [DONE], comments: HIGH, env: { ACTION: 'unlabeled' } });
    expect(off.posts).toEqual([['failure', expect.stringMatching(/^fail, tier high: Merge Risk High: the human reads/)]]);
  });

  it('a label while Qodo is still going waits like a push (it cancelled the push\'s wait)', () => {
    const r = runStep('gate', { reads: [RUNNING, DONE], env: { ACTION: 'labeled' } });
    expect(r.posts.map(([state]) => state)).toEqual(['pending', 'pending', 'success']);
  });

  it('a newer push: the head moved, so nothing marks the old one', () => {
    const r = runStep('gate', { reads: [RUNNING], prs: [prJson(), prJson({ head: { sha: 'e'.repeat(40), repo: { full_name: SLUG } } })] });
    expect(r.code).toBe(0);
    expect(r.posts).toEqual([['pending', 'waiting for Qodo on 5448eb7']]);
    expect(r.log).toMatch(/the head moved to eeeeeee; not marking 5448eb7/);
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

  it('prefixes "report only: " on PRs into main', () => {
    const r = runStep('gate', { reads: [DONE], env: { PREFIX: 'report only: ', ACTION: 'labeled' } });
    expect(r.posts).toEqual([['success', expect.stringMatching(/^report only: pass, tier low/)]]);
  });
});

describe.runIf(HAS_JQ)('the workflow\'s Read the PR step', () => {
  it.each<[string, Json, string]>([
    ['an open same-repo PR into session/week1', prJson(), `head=${H230}\n`],
    ['one into main reports only', prJson({ base: { ref: 'main' } }), `head=${H230}\nprefix=report only: \n`],
    ['a fork\'s PR: never spends the key', prJson({ head: { sha: H230, repo: { full_name: 'someone/qodo-2026' } } }), ''],
    ['a PR whose fork is gone', prJson({ head: { sha: H230, repo: null } }), ''],
    ['a closed PR', prJson({ state: 'closed' }), ''],
    ['a PR into another branch', prJson({ base: { ref: 'feature/x' } }), ''],
  ])('%s', (_, pr, output) => {
    const r = runStep('pr', { reads: [], prs: [pr] });
    expect(r.code).toBe(0);
    expect(r.output).toBe(output);
    expect(r.posts).toEqual([]);
  });
});
