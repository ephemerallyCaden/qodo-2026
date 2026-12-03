// `factory report --metrics [--since] [--out] [--fog]` (factory-learning AC6): the factory's flow
// metrics, read-only from gh, Qodo and the runner's own logs, and Commet's fog share on request.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { main, type CliDeps } from '../../factory/cli.js';
import type { Exec } from '../../factory/exec.js';
import type { Finding, QodoOutput, ReviewRun } from '../../factory/review.js';
import {
  fogShare, gatherMetrics, LIST_LIMITS, metricsReport, quantile, readRuns, runRecord, type MergedPr, type MetricsData, type RunRecord,
} from '../../factory/report.js';
import { readFog } from '../../src/state/chart.js';
import { removeTree, tempDir } from '../fixtures/tmp.js';
import { fail, ok, OWNER, SLUG, World } from './world.js';

const dirs: string[] = [];
const temp = (prefix: string) => {
  const d = tempDir(prefix);
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) removeTree(d);
});

const NOW = Date.parse('2026-12-02T12:00:00Z');
const line = (o: object) => JSON.stringify(o);

/** The #201 run's log, anonymised: three calls of one session, its cost reported cumulatively under --resume. */
const RUN_201 = [
  line({ ts: '2026-11-24T15:29:43.719Z', event: 'claim', issue: 201 }),
  line({ ts: '2026-11-24T16:04:26.903Z', event: 'agent-end', call: 1, session_id: 's-201', total_cost_usd: 11.639276 }),
  line({ ts: '2026-11-24T16:11:46.150Z', event: 'agent-end', call: 2, session_id: 's-201', total_cost_usd: 14.7553332 }),
  'not json',
  line({ ts: '2026-11-24T17:08:22.180Z', event: 'agent-end', call: 3, session_id: 's-201', total_cost_usd: 14.7553332 }),
  line({ ts: '2026-11-24T17:08:22.649Z', event: 'end', state: 'needs-help', pr: null, costUsd: 41.1499424 }),
];

describe('runner runs', () => {
  it('counts a resumed session once, at its highest cumulative cost (the --resume double count)', () => {
    const r = runRecord(RUN_201)!;
    expect(r).toMatchObject({ claimedAt: '2026-11-24T15:29:43.719Z', state: 'needs-help', prUrl: null });
    expect(r.reportedUsd).toBeCloseTo(41.15, 2);
    expect(r.correctedUsd).toBeCloseTo(14.76, 2);
  });

  it('keeps a run with no end as such, takes its PR, and adds a sessionless call as it stands', () => {
    const r = runRecord([
      line({ ts: '2026-12-02T19:49:44Z', event: 'claim', issue: 261 }),
      line({ ts: '2026-12-02T20:00:00Z', event: 'agent-end', session_id: null, total_cost_usd: null }),
      line({ ts: '2026-12-02T20:10:00Z', event: 'pr', url: 'https://github.com/o/r/pull/9' }),
    ])!;
    expect(r).toMatchObject({ state: null, prUrl: 'https://github.com/o/r/pull/9', reportedUsd: 0, correctedUsd: 0 });
    expect(runRecord(['', 'nope'])).toBeNull();
  });

  it('reads every run log under the state dir, and nothing without one', () => {
    const state = temp('metrics-state-');
    expect(readRuns(state)).toEqual([]);
    mkdirSync(join(state, 'runs/20261124T152926Z-issue201'), { recursive: true });
    mkdirSync(join(state, 'runs/stray'), { recursive: true });
    writeFileSync(join(state, 'runs/20261124T152926Z-issue201/log.jsonl'), RUN_201.join('\n'));
    expect(readRuns(state)).toHaveLength(1);
  });
});

describe('the numbers', () => {
  it('quantiles interpolate between ranks', () => {
    expect(quantile([], 0.5)).toBeNull();
    expect(quantile([4, 1, 3, 2], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9)).toBeCloseTo(9.1);
  });

  it('reads fog shares from a fog.2 view, and unknown, never 0, for anything else (Rule 1)', () => {
    const view = { schemaVersion: 'fog.2', head: 'a'.repeat(40), files: [{ state: 'fogged' }, { state: 'fogged' }, { state: 'haze' }, { state: 'clear' }] };
    expect(fogShare(view)).toEqual({ fogged: 0.5, haze: 0.25, clear: 0.25, head: 'a'.repeat(40) });
    expect(fogShare(null)).toHaveProperty('unknown');
    expect(fogShare({ ...view, schemaVersion: 'fog.1' })).toHaveProperty('unknown');
    expect(fogShare({ ...view, files: [] })).toEqual({ unknown: 'the snapshot has no files' });
    expect(fogShare({ ...view, files: [{ state: 'murky' }] })).toHaveProperty('unknown');
  });
});

const pr = (number: number, over: Partial<MergedPr> = {}): MergedPr => ({
  number, url: `https://github.com/${SLUG}/pull/${number}`, title: `feat: ${number}`, body: '', head: `feature/x-${number}`,
  createdAt: '2026-11-20T00:00:00Z', mergedAt: '2026-11-25T00:00:00Z', ...over,
});
const run = (status = 'completed', effort = 'standard'): ReviewRun => ({ commit_sha: 'c'.repeat(40), status, review_effort: effort });
const f = (id: string, over: Partial<Finding> = {}): Finding => ({ id, action_level: 'remediation_recommended', ...over });
const qodo = (runs: ReviewRun[], findings: Finding[]): QodoOutput => ({ runs, findings, truncated: false });
const record = (over: Partial<RunRecord> = {}): RunRecord => ({
  claimedAt: '2026-11-24T00:00:00Z', startedAt: '2026-11-24T00:00:00Z', state: 'done', prUrl: null, reportedUsd: 0, correctedUsd: 0, ...over,
});

function data(over: Partial<MetricsData> = {}): MetricsData {
  return {
    nowMs: NOW, sinceMs: null,
    prs: [
      // Ticket #10 opened 2 days before its merge, via Closes; #11 via its runner branch, 10 days; #12 links nothing.
      pr(1, { body: 'Closes #10' }), pr(2, { head: 'agent/11-thing', mergedAt: '2026-11-26T00:00:00Z' }), pr(3),
      // An integration PR re-reviews everything: left out.
      pr(4, { head: 'session/week1', body: 'Closes #10' }),
    ],
    tickets: new Map([[10, '2026-11-23T00:00:00Z'], [11, '2026-11-16T00:00:00Z']]),
    qodo: new Map([
      [1, qodo([run(), run(), run('completed', 'skip')], [f('a', { attribution_status: 'implemented' }), f('b', { dismiss_reason: 'false_positive' }), f('c', { action_level: 'informational' })])],
      [2, qodo([run(), run(), run(), run()], [f('d', { attribution_status: 'implemented' }), f('e', { action_level: 'action_required' })])],
      [3, null],
    ]),
    runs: [
      record({ state: 'done', prUrl: pr(2).url, reportedUsd: 10, correctedUsd: 6 }),
      record({ state: 'needs-help', reportedUsd: 41.15, correctedUsd: 14.76 }),
      record({ state: null }),
      record({ claimedAt: null, state: 'refused' }),
    ],
    openProposals: 52, proposalCap: 10,
    ...over,
  };
}

const row = (md: string, name: string) => md.split('\n').find((l) => l.startsWith(`| ${name} |`))?.split(' | ')[1]?.replace(/ \|$/, '');

describe('the metrics table', () => {
  it('reports each metric from its source', () => {
    const md = metricsReport(data());
    expect(md).toContain('all time; 3 task PR(s) merged (1 integration PR(s), head session/*, left out); generated 2026-12-02T12:00Z.');
    expect(row(md, 'PR ticket → merge')).toBe('median 6.0 d, p90 9.2 d (2 PRs linking a ticket; 1 link none)');
    expect(row(md, 'Qodo rounds per PR')).toBe('median 3, p90 3.8, max 4; 0 PR(s) with none (2 read; 1 unreadable, left out)');
    expect(row(md, 'Findings fixed vs dismissed (reviewer precision proxy)')).toBe('2 fixed, 1 dismissed (false_positive 1): 66.7% fixed; 2 neither (5 findings on 2 PRs)');
    expect(row(md, 'Merged PRs with unsettled High/Medium findings')).toBe('1 of 2: #2; 1 unreadable, left out');
    expect(row(md, 'Runner claims → outcomes')).toBe('3 claim(s): 1 done, 1 needs-help, 1 no end recorded; 1 refused unclaimed; 1 opened a PR, 1 merged');
    expect(row(md, 'Runner cost per merged PR (corrected)')).toBe('$20.76: $20.76 over 1 merged runner-branch PR(s); the runner\'s own sum, $51.15, counts each --resume call\'s cumulative cost again');
    expect(row(md, 'Open rule proposals')).toBe('52 (the sweep opens no more at 10)');
    // No --fog, no fog row; and no path anywhere.
    expect(md).not.toContain('Uncharted');
  });

  it('--since keeps PRs merged and runs claimed from that day', () => {
    const md = metricsReport(data({ sinceMs: Date.parse('2026-11-26T00:00:00Z') }));
    expect(md).toContain('merged or claimed since 2026-11-26; 1 task PR(s) merged;');
    expect(row(md, 'PR ticket → merge')).toBe('median 10.0 d, p90 10.0 d (1 PRs linking a ticket; 0 link none)');
    expect(row(md, 'Runner claims → outcomes')).toBe('0 claim(s): none; 0 opened a PR, 0 merged; 1 more runner-branch PR(s) merged after a lead took over');
  });

  it('says unknown, never 0, when a source has nothing to say (Rule 1)', () => {
    const md = metricsReport(data({ prs: [], qodo: new Map(), runs: [], openProposals: null, fog: { unknown: "Commet's state is missing or unreadable (run commet scan)" } }));
    expect(row(md, 'PR ticket → merge')).toMatch(/^unknown/);
    expect(row(md, 'Qodo rounds per PR')).toBe('unknown (no Qodo review read)');
    expect(row(md, 'Runner cost per merged PR (corrected)')).toBe('unknown: no merged runner PR ($0.00 spent)');
    expect(row(md, 'Open rule proposals')).toBe('unknown (the list could not be read)');
    expect(row(md, 'Uncharted files (Commet fog, this repo)')).toBe("unknown (Commet's state is missing or unreadable (run commet scan))");
  });

  it('with --fog, aggregate shares only', () => {
    const md = metricsReport(data({ fog: { fogged: 0.621, haze: 0.3, clear: 0.079, head: 'abcdef1234567' } }));
    expect(row(md, 'Uncharted files (Commet fog, this repo)')).toBe("62.1% fogged; 30.0% haze, 7.9% clear (Commet's last scan, of abcdef1)");
  });
});

/** A fake gh and qodo for gatherMetrics: every call recorded. */
function fakeExec(o: { prList?: () => ReturnType<typeof ok>; qodoFor?: (url: string) => ReturnType<typeof ok> } = {}) {
  const calls: { cmd: string; args: readonly string[] }[] = [];
  const exec: Exec = async (cmd, args) => {
    calls.push({ cmd, args });
    const tool = cmd.split('/').at(-1);
    if (tool === 'gh' && args[0] === 'pr' && args[1] === 'list') {
      return o.prList ? o.prList() : ok(JSON.stringify([
        { number: 1, url: `https://github.com/${SLUG}/pull/1`, title: 'feat: one (#10)', body: '', headRefName: 'feature/one', createdAt: '2026-11-24T00:00:00Z', mergedAt: '2026-11-25T00:00:00Z' },
        { number: 2, url: `https://github.com/${SLUG}/pull/2`, title: 'two', body: 'Closes #11', headRefName: 'feature/two', createdAt: '2026-11-24T00:00:00Z', mergedAt: '2026-11-25T12:00:00Z' },
      ]));
    }
    if (tool === 'gh' && args[0] === 'issue' && args[1] === 'list') {
      if (args.includes('rule-proposal')) return ok(JSON.stringify([{ number: 5, author: { login: OWNER } }, { number: 6, author: { login: 'stranger' } }]));
      return ok(JSON.stringify([{ number: 10, createdAt: '2026-11-24T00:00:00Z' }, { number: 11, createdAt: '2026-11-24T00:00:00Z' }]));
    }
    if (tool === 'qodo') {
      const url = args[args.indexOf('--pr-url') + 1]!;
      if (o.qodoFor) return o.qodoFor(url);
      return ok(`${JSON.stringify({ review_runs: [run()], findings: [f('x', { attribution_status: 'implemented' })] })}\ntrace 1\n`);
    }
    throw new Error(`unexpected ${tool} ${args.join(' ')}`);
  };
  return { exec, calls };
}

describe('gathering, read-only', () => {
  const cfg = () => {
    const w = new World();
    return { w, cfg: w.config() };
  };

  it('reads gh lists and each merged PR\'s Qodo review, and runs only read commands', async () => {
    const { w, cfg: c } = cfg();
    const { exec, calls } = fakeExec({ qodoFor: (url) => (url.endsWith('/2') ? fail() : ok(JSON.stringify({ review_runs: [run()], findings: [] }))) });
    const d = await gatherMetrics(c, { exec, clock: { now: () => NOW, sleep: async () => {} }, env: {} }, { sinceMs: null, fog: false });
    expect(d.openProposals).toBe(1);
    expect([...d.qodo.entries()].map(([n, q]) => [n, q === null])).toEqual([[1, false], [2, true]]);
    expect(d.tickets.get(10)).toBe('2026-11-24T00:00:00Z');
    const shapes = calls.map((x) => `${x.cmd.split('/').at(-1)} ${x.args.slice(0, 2).join(' ')}`);
    expect(new Set(shapes)).toEqual(new Set(['gh pr list', 'gh issue list', 'qodo read pr-review-session']));
    expect(metricsReport(d)).toContain('| Qodo rounds per PR | median 1, p90 1.0, max 1; 0 PR(s) with none (1 read; 1 unreadable, left out) |');
    w.cleanup();
  });

  it('counts the owner\'s open proposals whatever the slug\'s capitals (sibling of #322)', async () => {
    const { w, cfg: c } = cfg();
    const { exec } = fakeExec();
    const d = await gatherMetrics({ ...c, owner: OWNER.toUpperCase() }, { exec, clock: { now: () => NOW, sleep: async () => {} }, env: {} }, { sinceMs: null, fog: false });
    expect(d.openProposals).toBe(1);
    w.cleanup();
  });

  it('a gh list at its limit is said to be partial, and a full proposal count is unknown (sibling of #332)', async () => {
    const { w, cfg: c } = cfg();
    const prs = Array.from({ length: LIST_LIMITS.prs }, (_, i) => ({
      number: i + 1, url: `https://github.com/${SLUG}/pull/${i + 1}`, title: 't', body: '', headRefName: 'session/week1', createdAt: '2026-11-24T00:00:00Z', mergedAt: '2026-11-25T00:00:00Z',
    }));
    const { exec } = fakeExec({ prList: () => ok(JSON.stringify(prs)) });
    const many: Exec = (cmd, args, opts) => (args.includes('rule-proposal')
      ? Promise.resolve(ok(JSON.stringify(Array.from({ length: LIST_LIMITS.proposals }, (_, i) => ({ number: i, author: { login: OWNER } })))))
      : exec(cmd, args, opts));
    const d = await gatherMetrics(c, { exec: many, clock: { now: () => NOW, sleep: async () => {} }, env: {} }, { sinceMs: null, fog: false });
    expect(d.openProposals).toBeNull();
    const md = metricsReport(d);
    expect(md).toContain("**Partial:** the merged-PR list reached gh's 1000 limit, so older ones may be left out.");
    expect(md).toContain('| Open rule proposals | unknown (the list could not be read) |');
    w.cleanup();
  });

  it('a failed PR list is an error, never an empty report', async () => {
    const { w, cfg: c } = cfg();
    const { exec } = fakeExec({ prList: () => fail() });
    await expect(gatherMetrics(c, { exec, clock: { now: () => NOW, sleep: async () => {} }, env: {} }, { sinceMs: null, fog: false })).rejects.toThrow('listing the merged PRs failed');
    w.cleanup();
  });

  it('with --fog and no Commet state, Commet\'s own reader says unknown and .git/commet is never created', async () => {
    const repo = temp('metrics-fog-');
    execFileSync('git', ['init', '-q', repo]);
    const { w, cfg: c } = cfg();
    const { exec } = fakeExec();
    const d = await gatherMetrics(c, { exec, clock: { now: () => NOW, sleep: async () => {} }, env: {}, readFog: () => readFog(repo) }, { sinceMs: null, fog: true });
    expect(d.fog).toEqual({ unknown: "Commet's state is missing or unreadable (run commet scan)" });
    expect(existsSync(join(repo, '.git/commet'))).toBe(false);
    // Not built here: unknown too.
    const d2 = await gatherMetrics(c, { exec, clock: { now: () => NOW, sleep: async () => {} }, env: {} }, { sinceMs: null, fog: true });
    expect(d2.fog).toEqual({ unknown: "Commet isn't built in this checkout (npm run build)" });
    w.cleanup();
  });
});

describe('the command', () => {
  function deps(w: World, over: Partial<CliDeps> = {}) {
    const out: string[] = [];
    const err: string[] = [];
    const { exec: fake } = fakeExec();
    // git through the World (it knows the repo); gh and qodo through the metrics fake.
    const exec: Exec = (cmd, args, opts) => (cmd.endsWith('git') ? w.exec(cmd, args, opts) : fake(cmd, args, opts));
    const d: CliDeps = {
      exec, clock: w.clock, env: { PATH: '/usr/bin' }, cwd: w.repoDir, home: w.home, uid: 501, user: 'me',
      node: '/n/node', script: join(w.root, 'dist/bin.js'), print: (t) => out.push(t), printErr: (t) => err.push(t), ...over,
    };
    return { d, out, err };
  }

  it('prints the table, takes no lock and needs no local config', async () => {
    const w = new World();
    mkdirSync(join(w.commonDir, 'factory'), { recursive: true });
    writeFileSync(join(w.commonDir, 'factory/local.json'), '{broken');
    const { d, out } = deps(w);
    expect(await main(['report', '--metrics', '--since', '2026-11-01'], d)).toBe(0);
    expect(out.join('')).toContain('| Metric | Value |');
    expect(out.join('')).toContain('merged or claimed since 2026-11-01');
    expect(w.callsTo('lockf')).toHaveLength(0);
    w.cleanup();
  });

  it('--out writes the file (redacted), and refuses a path inside the git dir', async () => {
    const w = new World();
    const { d, out, err } = deps(w);
    const file = join(w.root, 'metrics.md');
    expect(await main(['report', '--metrics', '--out', file], d)).toBe(0);
    expect(readFileSync(file, 'utf8')).toContain('| Open rule proposals | 1 (the sweep opens no more at 10) |');
    expect(out.join('')).toBe('wrote the metrics to metrics.md\n');
    expect(await main(['report', '--metrics', '--out', join(w.commonDir, 'commet/m.md')], d)).toBe(2);
    expect(err.join('')).toContain('--out must be outside the git dir');
    expect(existsSync(join(w.commonDir, 'commet'))).toBe(false);
    w.cleanup();
  });

  it('--out never writes into the git dir through a symlink, at the file or a parent folder (Qodo PR #391 5704b776)', async () => {
    const w = new World();
    const { d, err } = deps(w);
    const victim = join(w.commonDir, 'victim');
    writeFileSync(victim, 'keep');
    symlinkSync(victim, join(w.root, 'link.md'));
    symlinkSync(w.commonDir, join(w.root, 'gitlink'));
    expect(await main(['report', '--metrics', '--out', join(w.root, 'link.md')], d)).toBe(2);
    expect(await main(['report', '--metrics', '--out', join(w.root, 'gitlink/m.md')], d)).toBe(2);
    expect(err.join('')).toContain('--out must not be a symlink');
    expect(err.join('')).toContain('--out must be outside the git dir');
    expect(readFileSync(victim, 'utf8')).toBe('keep');
    expect(existsSync(join(w.commonDir, 'm.md'))).toBe(false);
    w.cleanup();
  });

  it('an --out that can\'t be written is an error with an exit code, not a crash (Qodo PR #391 5df8c82c)', async () => {
    const w = new World();
    const { d, err } = deps(w);
    expect(await main(['report', '--metrics', '--out', join(w.root, 'missing/m.md')], d)).toBe(2);
    expect(err.join('')).toContain("--out's folder doesn't exist");
    const locked = join(w.root, 'locked.md');
    writeFileSync(locked, '');
    chmodSync(locked, 0o444);
    expect(await main(['report', '--metrics', '--out', locked], d)).toBe(1);
    expect(err.join('')).toContain("can't write the --out file (EACCES)");
    w.cleanup();
  });

  it('--fog finds Commet\'s build in the selected checkout, also from the runner installed under the git dir (Qodo PR #391 8fce932d)', async () => {
    const w = new World();
    // This checkout's build of src/state, stood in for by a module with the same export.
    mkdirSync(join(w.repoDir, 'dist/state'), { recursive: true });
    writeFileSync(join(w.repoDir, 'dist/package.json'), '{"type":"module"}\n');
    writeFileSync(join(w.repoDir, 'dist/state/chart.js'),
      `export async function readFog() { return { schemaVersion: 'fog.2', head: '${'a'.repeat(40)}', files: [{ state: 'clear' }, { state: 'fogged' }, { state: 'fogged' }, { state: 'haze' }] }; }\n`);
    const { d, out } = deps(w, { script: join(w.commonDir, 'factory/bin/bin.js') });
    expect(await main(['report', '--metrics', '--fog'], d)).toBe(0);
    expect(out.join('')).toContain("| Uncharted files (Commet fog, this repo) | 50.0% fogged; 25.0% haze, 25.0% clear (Commet's last scan, of aaaaaaa) |");
    w.cleanup();
  });

  /** A stand-in for Commet's build of src/state in `checkout`: its import leaves `canary`, and its readFog answers 1 file of each level. */
  const stubBuild = (checkout: string, canary: string) => {
    mkdirSync(join(checkout, 'dist/state'), { recursive: true });
    writeFileSync(join(checkout, 'dist/package.json'), '{"type":"module"}\n');
    writeFileSync(join(checkout, 'dist/state/chart.js'), `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(canary)}, 'ran');\n`
      + `export async function readFog() { return { schemaVersion: 'fog.2', head: '${'b'.repeat(40)}', files: [{ state: 'clear' }, { state: 'fogged' }, { state: 'haze' }, { state: 'fogged' }] }; }\n`);
  };

  it('--fog never runs the selected checkout\'s own build, only the one this factory runs from (Qodo PR #391 b78a2eb1)', async () => {
    const w = new World();
    const canary = join(w.root, 'selected-ran');
    stubBuild(w.repoDir, canary);
    // The factory runs from another checkout, which has no build: the selected one's is never imported.
    const { d, out } = deps(w, { script: join(w.root, 'elsewhere/factory/dist/bin.js') });
    expect(await main(['report', '--metrics', '--fog', '--repo', w.repoDir], d)).toBe(0);
    expect(existsSync(canary)).toBe(false);
    expect(out.join('')).toContain("| Uncharted files (Commet fog, this repo) | unknown (Commet isn't built in this checkout (npm run build)) |");
    // Its own checkout's build is the code already running: that one is read.
    const own = join(w.root, 'elsewhere');
    stubBuild(own, join(w.root, 'own-ran'));
    const again = deps(w, { script: join(own, 'factory/dist/bin.js') });
    expect(await main(['report', '--metrics', '--fog', '--repo', w.repoDir], again.d)).toBe(0);
    expect(again.out.join('')).toContain('50.0% fogged; 25.0% haze, 25.0% clear (Commet\'s last scan, of bbbbbbb)');
    expect(existsSync(canary)).toBe(false);
    w.cleanup();
  });

  it('--out is opened before the wait, so a folder swapped for a link into the git dir meanwhile gets nothing (Qodo PR #391 0c2f7290)', async () => {
    const w = new World();
    const dir = join(w.root, 'out');
    mkdirSync(dir);
    const moved = join(w.root, 'out-moved');
    const base = deps(w);
    // While the merged PRs are listed, the folder is swapped for a symlink to the git dir.
    const swap: Exec = (cmd, args, opts) => {
      if (args[0] === 'pr' && args[1] === 'list' && existsSync(dir) && !existsSync(moved)) {
        renameSync(dir, moved);
        symlinkSync(w.commonDir, dir);
      }
      return base.d.exec(cmd, args, opts);
    };
    const { d } = deps(w, { exec: swap });
    expect(await main(['report', '--metrics', '--out', join(dir, 'm.md')], d)).toBe(0);
    expect(existsSync(join(w.commonDir, 'm.md'))).toBe(false);
    expect(readFileSync(join(moved, 'm.md'), 'utf8')).toContain('| Metric | Value |');
    w.cleanup();
  });

  it('a report that fails after opening --out leaves no empty file it created, and an existing file untouched (sibling of 0c2f7290)', async () => {
    const w = new World();
    const failing: Exec = (cmd, args, opts) => (args[0] === 'pr' && args[1] === 'list' ? Promise.resolve(fail()) : deps(w).d.exec(cmd, args, opts));
    const { d } = deps(w, { exec: failing });
    const fresh = join(w.root, 'fresh.md');
    expect(await main(['report', '--metrics', '--out', fresh], d)).toBe(1);
    expect(existsSync(fresh)).toBe(false);
    const old = join(w.root, 'old.md');
    writeFileSync(old, 'last week');
    expect(await main(['report', '--metrics', '--out', old], d)).toBe(1);
    expect(readFileSync(old, 'utf8')).toBe('last week');
    w.cleanup();
  });

  it('--fog asks Commet\'s reader and prints unknown when it throws', async () => {
    const w = new World();
    const { d, out } = deps(w, { readFog: async () => { throw new Error('no snapshot yet'); } });
    expect(await main(['report', '--metrics', '--fog'], d)).toBe(0);
    expect(out.join('')).toContain("| Uncharted files (Commet fog, this repo) | unknown (Commet's state is missing or unreadable (run commet scan)) |");
    w.cleanup();
  });

  it('keeps its options to report, needs --metrics, and checks --since', async () => {
    const w = new World();
    const { d, err } = deps(w);
    expect(await main(['report'], d)).toBe(2);
    expect(await main(['report', '--metrics', '--since', '12/01/2026'], d)).toBe(2);
    expect(await main(['sweep', '--fog'], d)).toBe(2);
    expect(await main(['proposals', '--metrics'], d)).toBe(2);
    expect(err.join('')).toContain('report needs --metrics');
    expect(err.join('')).toContain('--since takes a day, YYYY-MM-DD');
    expect(err.join('')).toContain('--fog only works with report');
    w.cleanup();
  });

  it('`proposals` prints the ranked list and fails when gh does', async () => {
    const w = new World();
    const { d, out } = deps(w, { exec: (cmd, args, opts) => w.exec(cmd, args, opts) });
    expect(await main(['proposals'], d)).toBe(0);
    expect(out.join('')).toContain('## Open rule proposals, ranked (0 open; the sweep opens no more at 10)');
    w.proposalListOk = false;
    expect(await main(['proposals'], d)).toBe(1);
    w.cleanup();
  });
});
