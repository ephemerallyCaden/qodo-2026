// Fog of war and chart state, pure logic (#33, R5): unit cases, the planet rule, and the AC 7
// property tests, which run on seeded random histories of a model repo (test/fixtures/fog-model.ts).
import { describe, expect, it } from 'vitest';
import { canonicalJson } from '../src/core/canonical-json.js';
import type { FileFog, FogView } from '../src/core/contract/fog.js';
import {
  applyChartAction, applyQuizPass, chartedFileId, emptyChart, fileIdOf, fogBase, fogFrom, fogView, homes, parseChartAction, parseChartState, reasonsOf, unrowedChanges, type ChartState,
} from '../src/core/fog/index.js';
import { pathHistory, type PathHistory } from '../src/core/renames.js';
import type { Commit, FileId } from '../src/core/snapshot/types.js';
import { AGENT, expectedReasons, MATE, Model, NOT_YOURS, prng, randomOps, SELF, YOURS, type Author, type Rand } from './fixtures/fog-model.js';

const fileAt = (fog: FogView, path: string) => fog.files.find((f) => f.fileId === fileIdOf(path))!;
const fogOf = (m: Model, chart: ChartState, opts: Parameters<Model['snapshot']>[0] = {}) => fogView(m.snapshot(opts), chart, m.history(opts.at));

/** A ChartAction without its `at`, which act fills in from the head it acts at. */
type Act = { kind: 'chart'; fileId: FileId } | { kind: 'baseline' } | { kind: 'baseline-undo' };

/** Applies an action at the model's head (or `at`), as a view showing that head would, failing the test on an error result. */
function act(m: Model, chart: ChartState, action: Act, at = m.head): ChartState {
  const r = applyChartAction(fogBase(m.snapshot({ at }), m.history(at)), chart, { ...action, at: m.sha(at) });
  if (!r.ok) throw new Error(r.error);
  return r.chart;
}
const chartPath = (m: Model, chart: ChartState, path: string, at = m.head) => act(m, chart, { kind: 'chart', fileId: fileIdOf(path) }, at);

describe('reasons', () => {
  const self = new Set([SELF]);
  const commit = (who: Author): Commit => ({ seq: 0, sha: 'a'.repeat(40), date: '', authorDate: '', author: who.who, subject: '', files: [],
    attribution: { class: who.cls, agentLineShareMilli: 0, sessions: [], evidence: [], tier: 'high', selfCommittedAgentWritten: !!who.flag } });

  it('only a human-class commit by one of selfPersonIds is yours', () => {
    expect(reasonsOf(commit(YOURS), self)).toEqual([]);
    expect(reasonsOf(commit({ who: MATE, cls: 'human' }), self)).toEqual(['teammate']);
    expect(reasonsOf(commit({ who: SELF, cls: 'agent', flag: true }), self)).toEqual(['agent', 'self-committed-agent-written']);
    expect(reasonsOf(commit({ who: SELF, cls: 'mixed' }), self)).toEqual(['mixed']);
    expect(reasonsOf(commit({ who: SELF, cls: 'unknown' }), self)).toEqual(['unknown']);
    // Unknown is never yours, and no self ids means nothing is (Rule 1).
    expect(reasonsOf(commit(YOURS), new Set())).toEqual(['teammate']);
    expect(reasonsOf(undefined, self)).toEqual(['unknown']);
    for (const a of NOT_YOURS) expect(reasonsOf(commit(a), self).sort()).toEqual(expectedReasons(a));
  });
});

describe('fogView', () => {
  it('fogs files with changes you did not write, from the oldest one, and leaves yours haze (seen, #201)', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'src/b.ts' }, { op: 'add', path: 'README.md' }]);
    const agentSha = m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit({ who: MATE, cls: 'unknown' }, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'edit', path: 'src/b.ts' }]);
    const fog = fogOf(m, emptyChart());
    expect(fileAt(fog, 'src/a.ts')).toEqual({ fileId: fileIdOf('src/a.ts'), state: 'fogged',
      reasons: ['agent', 'self-committed-agent-written', 'unknown'], since: agentSha });
    expect(fileAt(fog, 'src/b.ts').state).toBe('haze');
    expect(fog.files.map((f) => f.fileId)).toEqual([...fog.files.map((f) => f.fileId)].sort());
    expect(fog).toMatchObject({ schemaVersion: 'fog.2', head: m.sha(m.head), baseline: null, charted: false, star: { total: 1, fogged: 0, haze: 1, clear: 0 } });
    expect(fog.planets).toEqual([{ dirId: m.snapshot().dirs[0]!.id, total: 2, fogged: 1, haze: 1, clear: 0 }]);
  });

  it('an agent edit before your rename still fogs the renamed file (the lineage, not the path)', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    const agentSha = m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'rename', from: 'src/a.ts', to: 'lib/e.ts', edit: true }]);
    expect(fileAt(fogOf(m, emptyChart()), 'lib/e.ts')).toMatchObject({ state: 'fogged', since: agentSha });
  });

  it('a change the snapshot has no row for (binary then, or a merge listed once per parent) still counts', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    const agentSha = m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'rename', from: 'src/a.ts', to: 'src/b.ts', edit: true }]);
    const snap = m.snapshot();
    snap.commits = snap.commits.map((c) => (c.sha === agentSha ? { ...c, files: [] } : c));
    const history = { ...m.history(), unrowed: unrowedChanges(snap, m.lineage(), 0) };
    expect(history.unrowed).toEqual([{ seq: 1, path: 'src/a.ts' }]);
    expect(fileAt(fogView(snap, emptyChart(), history), 'src/b.ts')).toEqual({ fileId: fileIdOf('src/b.ts'), state: 'fogged',
      reasons: ['agent', 'self-committed-agent-written'], since: agentSha });
  });

  it('a pure rename or a mode change by anyone is not a change to the content', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'src/b.ts' }]);
    m.commit(AGENT, [{ op: 'rename', from: 'src/a.ts', to: 'src/x/c.ts' }, { op: 'chmod', path: 'src/b.ts' }]);
    const fog = fogOf(m, emptyChart());
    expect(fileAt(fog, 'src/x/c.ts').state).toBe('haze');
    expect(fileAt(fog, 'src/b.ts').state).toBe('haze');
  });

  it('a chart covers changes up to its commit; a later one you did not write refogs the whole file', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    let chart = chartPath(m, emptyChart(), 'src/a.ts');
    expect(chart.charts).toEqual([{ fileId: fileIdOf('src/a.ts'), at: m.sha(1) }]);
    expect(fileAt(fogOf(m, chart), 'src/a.ts')).toEqual({ fileId: fileIdOf('src/a.ts'), state: 'haze', reasons: [], since: null });
    const mate = m.commit({ who: MATE, cls: 'human' }, [{ op: 'edit', path: 'src/a.ts' }]);
    expect(fileAt(fogOf(m, chart), 'src/a.ts')).toMatchObject({ state: 'fogged', reasons: ['teammate'], since: mate });
    chart = chartPath(m, chart, 'src/a.ts');
    // The new chart covers the old one, which is dropped.
    expect(chart.charts).toEqual([{ fileId: fileIdOf('src/a.ts'), at: mate }]);
    expect(fileAt(fogOf(m, chart), 'src/a.ts').state).toBe('haze');
  });

  it('a chart follows its file through a rename, not its old path', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    const chart = chartPath(m, emptyChart(), 'src/a.ts');
    m.commit(YOURS, [{ op: 'rename', from: 'src/a.ts', to: 'src/b.ts', edit: true }]);
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    const fog = fogOf(m, chart);
    expect(fileAt(fog, 'src/b.ts').state).toBe('haze');
    // The new file at the old path was born after the chart, so the chart says nothing about it.
    expect(fileAt(fog, 'src/a.ts')).toMatchObject({ state: 'fogged', since: m.sha(4) });
  });

  it('a chart before the window, or at a commit off HEAD\'s line, reviews nothing in the window', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    const old = chartPath(m, emptyChart(), 'src/a.ts', 1);
    expect(fileAt(fogOf(m, old, { from: 2 }), 'src/a.ts')).toMatchObject({ state: 'fogged', since: m.sha(2) });
    const elsewhere: ChartState = { ...emptyChart(), charts: [{ fileId: fileIdOf('src/a.ts'), at: 'b'.repeat(40) }], baselines: ['c'.repeat(40)] };
    const fog = fogOf(m, elsewhere);
    expect(fileAt(fog, 'src/a.ts')).toMatchObject({ state: 'fogged', since: m.sha(1) });
    expect(fog.baseline).toBeNull();
  });

  it('a window commit the snapshot has no attribution for is never yours', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'edit', path: 'src/a.ts' }]);
    // Its SHA isn't known either, so the fog points at the commit after it.
    expect(fileAt(fogOf(m, emptyChart(), { holes: new Set([1]) }), 'src/a.ts')).toMatchObject({ state: 'fogged', reasons: ['lineage-unknown'], since: m.sha(2) });
  });

  it('baseline charts every change up to its commit; files born later are not covered', () => {
    const m = new Model();
    m.commit(AGENT, [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'g.ts' }]);
    let chart = act(m, emptyChart(), { kind: 'baseline' });
    m.commit(AGENT, [{ op: 'add', path: 'src/b.ts' }]);
    let fog = fogOf(m, chart);
    expect(fog.baseline).toBe(m.sha(0));
    expect(fileAt(fog, 'src/a.ts').state).toBe('haze');
    expect(fileAt(fog, 'g.ts').state).toBe('haze');
    expect(fileAt(fog, 'src/b.ts')).toMatchObject({ state: 'fogged', since: m.sha(1) });
    chart = act(m, chart, { kind: 'baseline' });
    fog = fogOf(m, chart);
    expect(fog.baseline).toBe(m.sha(1));
    expect(fog.files.every((f) => f.state === 'haze')).toBe(true);
    chart = act(m, chart, { kind: 'baseline-undo' });
    expect(fogOf(m, chart).baseline).toBe(m.sha(0));
    chart = act(m, chart, { kind: 'baseline-undo' });
    expect(applyChartAction(fogBase(m.snapshot(), m.history()), chart, { kind: 'baseline-undo', at: m.sha(m.head) })).toEqual({ ok: false, error: 'no baseline to undo' });
  });

  it('records a write at the head the user saw, so a change after it stays fogged (#58)', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'lib/e.ts' }]);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }, { op: 'edit', path: 'lib/e.ts' }]);
    const seen = m.sha(m.head);
    // A scan lands before the click: an unseen agent edit, and a rename the chart must follow.
    const unseen = m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'rename', from: 'lib/e.ts', to: 'lib/f.ts', edit: true }]);
    const base = fogBase(m.snapshot(), m.history());
    const charted = applyChartAction(base, emptyChart(), { kind: 'chart', fileId: fileIdOf('src/a.ts'), at: seen });
    const renamed = applyChartAction(base, emptyChart(), { kind: 'chart', fileId: fileIdOf('lib/e.ts'), at: seen });
    const baseline = applyChartAction(base, emptyChart(), { kind: 'baseline', at: seen });
    if (!charted.ok || !renamed.ok || !baseline.ok) throw new Error('refused');
    expect(charted.chart.charts).toEqual([{ fileId: fileIdOf('src/a.ts'), at: seen }]);
    expect(baseline.chart.baselines).toEqual([seen]);
    for (const chart of [charted.chart, baseline.chart]) {
      expect(fileAt(fogFrom(base, chart), 'src/a.ts')).toMatchObject({ state: 'fogged', since: unseen });
    }
    // The pre-rename id as of `at` charts the renamed file; its later change is yours.
    expect(chartedFileId(base, { fileId: fileIdOf('lib/e.ts'), at: seen })).toBe(fileIdOf('lib/f.ts'));
    expect(chartedFileId(base, { fileId: fileIdOf('lib/e.ts'), at: m.sha(m.head) })).toBeNull();
    expect(fileAt(fogFrom(base, renamed.chart), 'lib/f.ts').state).toBe('haze');
    expect(fileAt(fogFrom(base, baseline.chart), 'lib/f.ts').state).toBe('haze');
    expect(applyChartAction(base, baseline.chart, { kind: 'baseline-undo', at: seen })).toEqual({ ok: true, chart: emptyChart() });
  });

  it('refuses an `at` the snapshot does not know, and changes nothing (#58)', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'edit', path: 'src/a.ts' }]);
    // Window from seq 1: seq 0 is on HEAD's line but before the window.
    const base = fogBase(m.snapshot({ from: 1 }), m.history());
    for (const at of ['c'.repeat(40), m.sha(0)]) {
      for (const action of [{ kind: 'chart', fileId: fileIdOf('src/a.ts'), at }, { kind: 'baseline', at }, { kind: 'baseline-undo', at }] as const) {
        expect(applyChartAction(base, { ...emptyChart(), baselines: [m.sha(1)] }, action)).toEqual({ ok: false, error: 'unknown-head', head: m.sha(2) });
      }
    }
  });

  it('refuses to chart a file that does not lead to one at HEAD', () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'src/b.ts' }]);
    const before = m.sha(m.head);
    m.commit(YOURS, [{ op: 'delete', path: 'src/b.ts' }]);
    const base = fogBase(m.snapshot(), m.history());
    for (const [fileId, at] of [[fileIdOf('src/zz.ts'), m.sha(m.head)], [fileIdOf('src/b.ts'), before]] as const) {
      expect(applyChartAction(base, emptyChart(), { kind: 'chart', fileId, at })).toEqual({ ok: false, error: 'no such file at that head' });
    }
  });
});

describe('#201 fog levels: fogged, haze (seen), clear (understood)', () => {
  /** Records a passed quiz at the model's head (or `at`), failing the test on a refusal. */
  const pass = (m: Model, chart: ChartState, path: string, at = m.head): ChartState => {
    const r = applyQuizPass(fogBase(m.snapshot({ at }), m.history(at)), chart, { fileId: fileIdOf(path), at: m.sha(at) });
    if (!r.ok) throw new Error(r.error);
    return r.chart;
  };
  const stateOf = (m: Model, chart: ChartState, path: string) => fileAt(fogOf(m, chart), path).state;
  const agentFile = () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'src/b.ts' }]);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    return m;
  };

  it('charting moves fogged to haze, never to clear; so does the baseline', () => {
    const m = agentFile();
    expect(stateOf(m, emptyChart(), 'src/a.ts')).toBe('fogged');
    expect(stateOf(m, chartPath(m, emptyChart(), 'src/a.ts'), 'src/a.ts')).toBe('haze');
    expect(stateOf(m, act(m, emptyChart(), { kind: 'baseline' }), 'src/a.ts')).toBe('haze');
    // Charting again, or a baseline over it, never gets a file further than haze.
    const twice = chartPath(m, act(m, chartPath(m, emptyChart(), 'src/a.ts'), { kind: 'baseline' }), 'src/a.ts');
    expect(fogOf(m, twice).files.every((f) => f.state === 'haze')).toBe(true);
  });

  it('a passed quiz clears a file, from haze or straight from fogged, and is recorded per file and SHA', () => {
    const m = agentFile();
    const charted = chartPath(m, emptyChart(), 'src/a.ts');
    const cleared = pass(m, charted, 'src/a.ts');
    expect(cleared).toEqual({ ...charted, clears: [{ fileId: fileIdOf('src/a.ts'), at: m.sha(1) }] });
    expect(fileAt(fogOf(m, cleared), 'src/a.ts')).toEqual({ fileId: fileIdOf('src/a.ts'), state: 'clear', reasons: [], since: null });
    expect(stateOf(m, pass(m, emptyChart(), 'src/a.ts'), 'src/a.ts')).toBe('clear');
    // Your own file is haze (seen) until a quiz on it passes too.
    expect(stateOf(m, cleared, 'src/b.ts')).toBe('haze');
    expect(stateOf(m, pass(m, cleared, 'src/b.ts'), 'src/b.ts')).toBe('clear');
  });

  it('a cleared file whose content changes drops to haze on the next scan, whoever changed it, never straight to fogged', () => {
    for (const author of [AGENT, YOURS, ...NOT_YOURS]) {
      const m = agentFile();
      const chart = pass(m, emptyChart(), 'src/a.ts');
      expect(stateOf(m, chart, 'src/a.ts')).toBe('clear');
      m.commit(author, [{ op: 'edit', path: 'src/a.ts' }]);
      expect(fileAt(fogOf(m, chart), 'src/a.ts'), JSON.stringify(author)).toEqual({ fileId: fileIdOf('src/a.ts'), state: 'haze', reasons: [], since: null });
      // More changes keep it haze: it never stays clear and never fogs from changes alone.
      m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
      m.commit({ who: MATE, cls: 'human' }, [{ op: 'rename', from: 'src/a.ts', to: 'src/c.ts', edit: true }]);
      expect(stateOf(m, chart, 'src/c.ts')).toBe('haze');
      // A new quiz on the changed version clears it again (U2).
      expect(stateOf(m, pass(m, chart, 'src/c.ts'), 'src/c.ts')).toBe('clear');
    }
  });

  it('a change with no content (a pure rename or mode change) leaves a cleared file clear', () => {
    const m = agentFile();
    const chart = pass(m, emptyChart(), 'src/a.ts');
    m.commit(AGENT, [{ op: 'rename', from: 'src/a.ts', to: 'src/x/a.ts' }]);
    m.commit(AGENT, [{ op: 'chmod', path: 'src/x/a.ts' }]);
    expect(stateOf(m, chart, 'src/x/a.ts')).toBe('clear');
  });

  it('a quiz is recorded at the head it was taken at: a change that landed after it re-hazes at once', () => {
    const m = agentFile();
    const taken = m.head;
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    const r = applyQuizPass(fogBase(m.snapshot(), m.history()), emptyChart(), { fileId: fileIdOf('src/a.ts'), at: m.sha(taken) });
    if (!r.ok) throw new Error(r.error);
    expect(stateOf(m, r.chart, 'src/a.ts')).toBe('haze');
  });

  it('charting a cleared file never lowers it', () => {
    const m = agentFile();
    const chart = chartPath(m, act(m, pass(m, emptyChart(), 'src/a.ts'), { kind: 'baseline' }), 'src/a.ts');
    expect(stateOf(m, chart, 'src/a.ts')).toBe('clear');
  });

  it('history that can\'t be followed past a quiz fogs the file (Rule 1)', () => {
    const m = agentFile();
    const chart = pass(m, emptyChart(), 'src/a.ts');
    m.commit(YOURS, [{ op: 'edit', path: 'src/b.ts' }]);
    m.commit(YOURS, [{ op: 'edit', path: 'src/b.ts' }]);
    expect(fileAt(fogOf(m, chart, { holes: new Set([2]) }), 'src/a.ts')).toMatchObject({ state: 'fogged', reasons: ['lineage-unknown'], since: m.sha(3) });
    // A quiz before the window clears nothing in it.
    expect(fileAt(fogOf(m, chart, { from: 2 }), 'src/a.ts').state).toBe('haze');
  });

  it('a chart or baseline over history lost after a quiz makes the file haze, never clear (Rule 1, Qodo 39dc4ab8)', () => {
    const m = agentFile();
    const quizzed = pass(m, emptyChart(), 'src/a.ts'); // at seq 1
    m.commit(YOURS, [{ op: 'edit', path: 'src/b.ts' }]); // seq 2: the window gap, so what it changed isn't known
    m.commit(YOURS, [{ op: 'edit', path: 'src/b.ts' }]); // seq 3
    const holes = { holes: new Set([2]) };
    for (const chart of [chartPath(m, quizzed, 'src/a.ts'), act(m, quizzed, { kind: 'baseline' })]) {
      // reviewed through seq 3, past the gap, so it is seen; but the gap may have changed it since the quiz
      expect(fileAt(fogOf(m, chart, holes), 'src/a.ts')).toEqual({ fileId: fileIdOf('src/a.ts'), state: 'haze', reasons: [], since: null });
      expect(fileAt(fogOf(m, chart), 'src/a.ts').state).toBe('clear'); // with the gap's commit known, nothing touched it
    }
    // A quiz after the gap is of the version at HEAD, so it clears
    expect(fileAt(fogOf(m, pass(m, quizzed, 'src/a.ts'), holes), 'src/a.ts').state).toBe('clear');
  });

  it('refuses a quiz pass at an unknown head or for a file not at HEAD; a newer one replaces the old', () => {
    const m = agentFile();
    const base = fogBase(m.snapshot(), m.history());
    expect(applyQuizPass(base, emptyChart(), { fileId: fileIdOf('src/a.ts'), at: 'c'.repeat(40) })).toEqual({ ok: false, error: 'unknown-head', head: m.sha(1) });
    expect(applyQuizPass(base, emptyChart(), { fileId: fileIdOf('src/zz.ts'), at: m.sha(1) })).toEqual({ ok: false, error: 'no such file at that head' });
    const first = pass(m, emptyChart(), 'src/a.ts', 0);
    m.commit(AGENT, [{ op: 'edit', path: 'src/a.ts' }]);
    expect(pass(m, first, 'src/a.ts').clears).toEqual([{ fileId: fileIdOf('src/a.ts'), at: m.sha(2) }]);
  });

  it('counts each planet\'s files by level, so mastery is clear ÷ total by count', () => {
    const m = agentFile();
    m.commit(YOURS, [{ op: 'add', path: 'src/c.ts' }, { op: 'add', path: 'src/d.ts' }]);
    const chart = pass(m, chartPath(m, emptyChart(), 'src/b.ts'), 'src/c.ts');
    const fog = fogOf(m, chart);
    expect(fog.planets).toEqual([{ dirId: m.snapshot().dirs[0]!.id, total: 4, fogged: 1, haze: 2, clear: 1 }]);
    expect(fog.charted).toBe(true);
  });
});

describe('lineage-unknown: where a change can\'t be tied to a file for certain, it errs to fog', () => {
  const base = () => {
    const m = new Model();
    m.commit(YOURS, [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'src/b.ts' }]);
    m.commit(YOURS, [{ op: 'edit', path: 'src/a.ts' }]);
    return m;
  };

  it('without lineage, every file changed since its chart is fogged; untouched files stay clear', () => {
    const m = base();
    const snap = m.snapshot();
    let fog = fogView(snap, emptyChart(), null);
    expect(fileAt(fog, 'src/a.ts')).toMatchObject({ state: 'fogged', reasons: ['lineage-unknown'], since: m.sha(0) });
    m.commit(YOURS, [{ op: 'add', path: 'g.ts' }]);
    const chart = chartPath(m, emptyChart(), 'src/a.ts', 1);
    fog = fogView(m.snapshot(), chart, null);
    expect(fileAt(fog, 'src/a.ts').state).not.toBe('fogged');
    expect(fileAt(fog, 'g.ts')).toMatchObject({ state: 'fogged', reasons: ['lineage-unknown'], since: m.sha(2) });
  });

  it('without lineage, a file with no chart, quiz or baseline is fogged though no change of it shows (#414, Rule 1)', () => {
    const m = base();
    m.commit(YOURS, [{ op: 'edit', path: 'src/a.ts' }]);
    // src/b.ts has no visible change in the window (from seq 1), but without lineage a change can hide behind a
    // rename or a commit whose rows are missing: no record, no haze.
    const snap = m.snapshot({ from: 1 });
    expect(fileAt(fogView(snap, emptyChart(), null), 'src/b.ts')).toEqual({ fileId: fileIdOf('src/b.ts'), state: 'fogged', reasons: ['lineage-unknown'], since: m.sha(1) });
    // A record of it in the window (a chart, or the baseline) still covers what shows.
    expect(fileAt(fogView(snap, chartPath(m, emptyChart(), 'src/b.ts', 1), null), 'src/b.ts').state).toBe('haze');
    expect(fileAt(fogView(snap, act(m, emptyChart(), { kind: 'baseline' }), null), 'src/b.ts').state).toBe('haze');
    // With lineage, no change in the window is evidence: haze, as fog.2 says.
    expect(fileAt(fogView(snap, emptyChart(), m.history()), 'src/b.ts').state).toBe('haze');
  });

  it('history that does not cover the window, or ends at another head, counts as none', () => {
    const m = base();
    const short: PathHistory = pathHistory(m.lineage().slice(1), 1);
    expect(fileAt(fogView(m.snapshot(), emptyChart(), short), 'src/b.ts').reasons).toEqual(['lineage-unknown']);
    expect(fileAt(fogView(m.snapshot(), emptyChart(), m.history(0)), 'src/a.ts').reasons).toEqual(['lineage-unknown']);
    expect(fileAt(fogView(m.snapshot({ from: 1 }), emptyChart(), short), 'src/a.ts').state).toBe('haze');
  });

  it('a gap in the window fogs every file it may have touched', () => {
    const m = base();
    m.commit(YOURS, [{ op: 'edit', path: 'src/a.ts' }]);
    m.commit(YOURS, [{ op: 'add', path: 'g.ts' }]);
    for (const history of [m.history(), null]) {
      // src/b.ts has no visible change in the window (from seq 1); only the gap at seq 2 can hide one. Without lineage
      // that is no evidence either, so with no record it is fogged (#414).
      expect(fileAt(fogView(m.snapshot({ from: 1 }), emptyChart(), history), 'src/b.ts').state).toBe(history ? 'haze' : 'fogged');
      const fog = fogView(m.snapshot({ from: 1, holes: new Set([2]) }), emptyChart(), history);
      expect(fileAt(fog, 'src/b.ts')).toEqual({ fileId: fileIdOf('src/b.ts'), state: 'fogged', reasons: ['lineage-unknown'], since: m.sha(3) });
      // A file born after the gap can't have been touched by it, when its birth is known.
      expect(fileAt(fog, 'g.ts').state).toBe(history ? 'haze' : 'fogged');
    }
  });

  it('an unsure birth (a copy, a rename out of an excluded path, or too big for rename detection) fogs', () => {
    const m = base();
    m.commit(YOURS, [{ op: 'add', path: 'g.ts' }]);
    const history = m.history();
    const unsure = { ...history, births: history.births.map((b) => (b.path === 'g.ts' ? { ...b, unsure: true } : b)) };
    expect(fileAt(fogView(m.snapshot(), emptyChart(), history), 'g.ts').state).toBe('haze');
    expect(fileAt(fogView(m.snapshot(), emptyChart(), unsure), 'g.ts')).toMatchObject({ state: 'fogged', reasons: ['lineage-unknown'], since: m.sha(2) });
  });
});

describe('planets (the rule #18 layout must match)', () => {
  const m = new Model();
  m.commit(YOURS, ['src/a.ts', 'src/x/c.ts', 'README.md', 'test/a.test.ts', 'test/fixtures/data.json', 'test/golden/g.json',
    'src/__snapshots__/s.snap', 'e2e/run.test.ts', 'test/root.test.ts', 'test/dir.test.ts', 'test/lonely.test.ts', 'docs/guide.md',
  ].map((path) => ({ op: 'add', path })));
  const snap = m.snapshot();
  const isTest = (p: string) => p.includes('.test.');
  const dirId = (p: string) => snap.dirs.find((d) => d.path === p)!.id;
  snap.files = snap.files.map((f) => ({ ...f, isTest: isTest(f.path),
    testOf: f.path === 'test/a.test.ts' ? fileIdOf('src/a.ts') : f.path === 'test/root.test.ts' ? fileIdOf('README.md')
      : f.path === 'test/dir.test.ts' ? dirId('src') : null }));
  const home = homes(snap);
  const at = (p: string) => home.get(fileIdOf(p));

  it('places surface files, moons and star files', () => {
    expect(at('src/a.ts')).toBe(dirId('src'));
    expect(at('src/x/c.ts')).toBe(dirId('src'));
    expect(at('docs/guide.md')).toBe(dirId('docs'));
    expect(at('test/a.test.ts')).toBe(dirId('src'));
    expect(at('test/dir.test.ts')).toBe(dirId('src'));
    for (const p of ['README.md', 'test/root.test.ts', 'test/lonely.test.ts', 'e2e/run.test.ts', 'test/fixtures/data.json',
      'test/golden/g.json', 'src/__snapshots__/s.snap']) expect([p, at(p)]).toEqual([p, null]);
  });

  it('test/ and a test-only folder are never planets, and the counts cover every file once', () => {
    const fog = fogView(snap, emptyChart(), m.history());
    expect(fog.planets.map((p) => p.dirId)).toEqual([dirId('docs'), dirId('src')].sort());
    expect(fog.star.total + fog.planets.reduce((n, p) => n + p.total, 0)).toBe(snap.files.length);
    expect(fog.star.total).toBe(7);
  });
});

describe('chart state on disk', () => {
  const sha = 'a'.repeat(40);
  const good: ChartState = { schemaVersion: 'chart.2', charts: [{ fileId: 'f_000000000001', at: sha }, { fileId: 'f_000000000002', at: sha }],
    clears: [{ fileId: 'f_000000000002', at: sha }], baselines: [sha] };
  const v1 = { schemaVersion: 'chart.1', charts: good.charts, baselines: good.baselines };

  it('round-trips through canonical JSON', () => {
    expect(parseChartState(canonicalJson(good))).toEqual(good);
    expect(parseChartState(canonicalJson(emptyChart()))).toEqual(emptyChart());
  });

  it('refuses anything but ids and SHAs in the exact shape', () => {
    const bad = [
      '{', '[]', JSON.stringify({ ...good, schemaVersion: 'chart.3' }), JSON.stringify({ ...good, extra: 1 }),
      JSON.stringify({ ...good, charts: [{ fileId: 'src/a.ts', at: sha }] }),
      JSON.stringify({ ...good, charts: [{ fileId: 'f_000000000001', at: sha, path: 'src/a.ts' }] }),
      JSON.stringify({ ...good, charts: [...good.charts].reverse() }),
      JSON.stringify({ ...good, charts: [good.charts[0], good.charts[0]] }),
      JSON.stringify({ ...good, baselines: ['2026-11-10T00:00:00Z'] }),
      // #201: clears hold ids and SHAs only, sorted and unique, and only chart.2 has them.
      JSON.stringify({ ...good, clears: [{ fileId: 'f_000000000002', at: 'HEAD' }] }),
      JSON.stringify({ ...good, clears: [good.clears[0], good.clears[0]] }),
      JSON.stringify({ ...good, clears: undefined }),
      JSON.stringify({ ...v1, clears: [] }),
    ];
    for (const text of bad) expect(() => parseChartState(text), text).toThrow();
  });

  it('reads a chart.1 file as chart.2 with no clears: its charts stay haze (#201 migration)', () => {
    expect(parseChartState(JSON.stringify(v1))).toEqual({ ...good, clears: [] });
    expect(parseChartState('{"schemaVersion":"chart.1","charts":[],"baselines":[]}')).toEqual(emptyChart());
  });

  it('accepts exactly one ChartAction, always with the head it was decided at (#58)', () => {
    expect(parseChartAction({ kind: 'chart', fileId: 'f_000000000001', at: sha })).toEqual({ kind: 'chart', fileId: 'f_000000000001', at: sha });
    expect(parseChartAction({ kind: 'baseline', at: sha })).toEqual({ kind: 'baseline', at: sha });
    expect(parseChartAction({ kind: 'baseline-undo', at: 'b'.repeat(64) })).toEqual({ kind: 'baseline-undo', at: 'b'.repeat(64) });
    for (const body of [null, [], 'baseline', { kind: 'chart', at: sha }, { kind: 'chart', fileId: '../x', at: sha }, { kind: 'baseline', all: true, at: sha },
      { kind: 'clear', at: sha }, { kind: 'chart', fileId: 'f_000000000001' }, { kind: 'baseline' }, { kind: 'baseline-undo' },
      { kind: 'baseline', at: 'HEAD' }, { kind: 'baseline', at: sha.slice(1) }, { kind: 'baseline', at: sha.toUpperCase() },
      { kind: 'baseline', at: `--output=${sha}` }, { kind: 'baseline', at: null }]) expect(parseChartAction(body), JSON.stringify(body)).toBeNull();
  });
});

// ---- AC 7 property tests ----

/** A random history of `n` commits, with chart actions taken at random heads on the way. */
function randomRun(r: Rand, n: number) {
  const m = new Model();
  let chart = emptyChart();
  const charted: { uid: number; seq: number }[] = [];
  const baselines: number[] = [];
  const authors = [YOURS, YOURS, YOURS, ...NOT_YOURS];
  m.commit(r.pick(authors), [{ op: 'add', path: 'src/a.ts' }, { op: 'add', path: 'lib/e.ts' }]);
  for (let k = 1; k < n; k++) {
    m.commit(r.pick(authors), randomOps(m, r));
    const roll = r.next();
    if (roll < 0.35 && m.live().size > 0) {
      const [path, uid] = r.pick([...m.live()]);
      chart = chartPath(m, chart, path);
      // A new chart replaces the file's older ones (applyChartAction drops what it covers).
      charted.splice(0, charted.length, ...charted.filter((c) => c.uid !== uid), { uid, seq: m.head });
    } else if (roll < 0.45) {
      chart = act(m, chart, { kind: 'baseline' });
      baselines.push(m.head);
    } else if (roll < 0.5 && baselines.length > 0) {
      chart = act(m, chart, { kind: 'baseline-undo' });
      baselines.pop();
    }
  }
  return { m, chart, charted, baselines };
}

/** The fog from file identities alone (no paths, no lineage): what fogView must agree with. */
function oracle(run: ReturnType<typeof randomRun>, from: number, holes: ReadonlySet<number>) {
  const { m, charted, baselines } = run;
  // Gaps can't be the window's ends; a chart or baseline is only placeable at a commit the snapshot has.
  const gap = (seq: number) => holes.has(seq) && seq !== from && seq !== m.head;
  const placeable = (seq: number) => seq >= from && !gap(seq);
  const baseSeq = Math.max(-1, ...baselines.filter(placeable));
  const nextKnown = (seq: number) => {
    while (gap(seq)) seq++;
    return seq;
  };
  const files = new Map<FileId, FileFog>();
  for (const [path, uid] of m.live()) {
    const through = Math.max(baseSeq, ...charted.filter((c) => c.uid === uid && placeable(c.seq)).map((c) => c.seq));
    let since = Infinity;
    const why = new Set<string>();
    const fog = (seq: number, reasons: string[]) => {
      if (seq <= through) return;
      reasons.forEach((x) => why.add(x));
      since = Math.min(since, seq);
    };
    for (const t of m.touches.get(uid) ?? []) {
      const reasons = expectedReasons(t.author);
      if (t.seq >= from && !gap(t.seq) && t.content && reasons.length > 0) fog(t.seq, reasons);
    }
    // A gap hides what it changed from every file alive just after it.
    for (let seq = from; seq <= m.head; seq++) if (gap(seq) && [...m.live(seq).values()].includes(uid)) fog(seq, ['lineage-unknown']);
    const id = fileIdOf(path);
    files.set(id, why.size ? { fileId: id, state: 'fogged', reasons: [...why].sort() as FileFog['reasons'], since: m.sha(nextKnown(since)) }
      : { fileId: id, state: 'haze', reasons: [], since: null }); // no quiz in these runs, so nothing is clear (#201)
  }
  return { files, baseline: baseSeq < 0 ? null : m.sha(baseSeq) };
}

const RUNS = 400;

describe('property tests (AC 7, seeded)', () => {
  it('fog matches an oracle that follows file identity through renames, deletes and re-adds', () => {
    const r = prng(0xf06);
    let fogged = 0;
    let hazed = 0;
    for (let k = 0; k < RUNS; k++) {
      const run = randomRun(r, 2 + r.int(24));
      const from = r.int(Math.max(1, run.m.head));
      const holes = new Set(Array.from({ length: r.int(3) }, () => r.int(run.m.head + 1)));
      const fog = fogOf(run.m, run.chart, { from, holes });
      const want = oracle(run, from, holes);
      expect(fog.baseline).toBe(want.baseline);
      expect(fog.files.length).toBe(want.files.size);
      for (const f of fog.files) expect(f, `run ${k}`).toEqual(want.files.get(f.fileId));
      expect(fog.star.total + fog.planets.reduce((n, p) => n + p.total, 0)).toBe(fog.files.length);
      fogged += fog.files.filter((f) => f.state === 'fogged').length;
      hazed += fog.files.filter((f) => f.state === 'haze').length;
    }
    // Guards against a vacuous pass.
    expect(fogged).toBeGreaterThan(200);
    expect(hazed).toBeGreaterThan(200);
  });

  it('your own human commit never fogs a file', () => {
    const r = prng(0x5e1f);
    for (let k = 0; k < RUNS; k++) {
      const { m, chart } = randomRun(r, 1 + r.int(20));
      const before = fogOf(m, chart);
      const byUid = new Map([...m.live()].map(([path, uid]) => [uid, fileAt(before, path)]));
      m.commit(YOURS, randomOps(m, r));
      const after = fogOf(m, chart);
      for (const [path, uid] of m.live()) {
        const was = byUid.get(uid);
        const now = fileAt(after, path);
        if (was) expect({ ...now, fileId: was.fileId }, `run ${k}`).toEqual(was);
        else expect(now.state).toBe('haze');
      }
    }
  });

  it('any change that isn\'t yours fogs a charted file', () => {
    const r = prng(0xa6e);
    for (let k = 0; k < RUNS; k++) {
      const run = randomRun(r, 1 + r.int(20));
      const { m } = run;
      if (m.live().size === 0) continue;
      const [path, uid] = r.pick([...m.live()]);
      const chart = r.next() < 0.5 ? chartPath(m, run.chart, path) : act(m, run.chart, { kind: 'baseline' });
      expect(fileAt(fogOf(m, chart), path).state).not.toBe('fogged');
      const author = r.pick(NOT_YOURS);
      const sha = m.commit(author, [r.next() < 0.5 ? { op: 'edit', path } : { op: 'rename', from: path, to: `mv/p2-${k}.ts`, edit: true }]);
      const now = [...m.live()].find(([, u]) => u === uid)![0];
      expect(fileAt(fogOf(m, chart), now), `run ${k}`).toMatchObject({ state: 'fogged', reasons: expectedReasons(author), since: sha });
    }
  });

  it('#201: a cleared file stays clear until its content changes, then is haze, never fogged, whoever changes it', () => {
    const r = prng(0x201);
    let rehazed = 0;
    for (let k = 0; k < RUNS; k++) {
      const run = randomRun(r, 1 + r.int(20));
      const { m } = run;
      if (m.live().size === 0) continue;
      const [path, uid] = r.pick([...m.live()]);
      const at = fogBase(m.snapshot(), m.history());
      const passed = applyQuizPass(at, run.chart, { fileId: fileIdOf(path), at: m.sha(m.head) });
      if (!passed.ok) throw new Error(passed.error);
      expect(fileAt(fogOf(m, passed.chart), path).state, `run ${k}`).toBe('clear');
      const from = m.head;
      for (let j = 1 + r.int(4); j > 0; j--) m.commit(r.pick([YOURS, ...NOT_YOURS]), randomOps(m, r, ['edit', 'chmod', 'add', 'rename']));
      const now = [...m.live()].find(([, u]) => u === uid)?.[0];
      if (now === undefined) continue;
      const changed = (m.touches.get(uid) ?? []).some((t) => t.seq > from && t.content);
      const state = fileAt(fogOf(m, passed.chart), now).state;
      expect(state, `run ${k}`).toBe(changed ? 'haze' : 'clear');
      if (changed) rehazed++;
    }
    expect(rehazed).toBeGreaterThan(50);
  });

  it('baseline followed by undo leaves state unchanged', () => {
    const r = prng(0xba5e);
    for (let k = 0; k < RUNS; k++) {
      const { m, chart } = randomRun(r, 1 + r.int(20));
      const undone = act(m, act(m, chart, { kind: 'baseline' }), { kind: 'baseline-undo' });
      expect(canonicalJson(undone)).toBe(canonicalJson(chart));
      expect(fogOf(m, undone)).toEqual(fogOf(m, chart));
    }
  });

  it('chart state survives a re-scan', () => {
    const r = prng(0x5ca9);
    for (let k = 0; k < RUNS; k++) {
      const run = randomRun(r, 2 + r.int(20));
      const { m, chart } = run;
      // What a new scan sees: the state as written to disk, a later head, a fresh snapshot.
      const stored = parseChartState(canonicalJson(chart));
      expect(stored).toEqual(chart);
      const before = fogOf(m, stored);
      for (let j = r.int(3); j > 0; j--) m.commit(YOURS, randomOps(m, r, ['edit', 'chmod', 'add']));
      const after = fogOf(m, parseChartState(canonicalJson(chart)));
      for (const f of before.files) {
        const now = after.files.find((g) => g.fileId === f.fileId);
        if (now) expect(now.state === 'fogged', `run ${k}`).toBe(f.state === 'fogged');
      }
      const want = oracle(run, 0, new Set());
      for (const f of after.files) expect(f, `run ${k}`).toEqual(want.files.get(f.fileId));
    }
  });

  it('a rename keeps charted state', () => {
    const r = prng(0x4e4a);
    let renamed = 0;
    for (let k = 0; k < RUNS; k++) {
      const run = randomRun(r, 1 + r.int(20));
      const { m } = run;
      const live = [...m.live()];
      if (live.length === 0) continue;
      const [path, uid] = r.pick(live);
      const chart = chartPath(m, run.chart, path);
      const was = fileAt(fogOf(m, chart), path).state;
      // Yours (pure or edited), or a pure rename by anyone; then possibly again.
      for (let hops = 1 + r.int(2); hops > 0; hops--) {
        const cur = [...m.live()].find(([, u]) => u === uid)![0];
        const to = `mv/p5-${k}-${hops}.ts`;
        const pure = r.next() < 0.5;
        m.commit(pure ? r.pick([YOURS, ...NOT_YOURS]) : YOURS, [{ op: 'rename', from: cur, to, edit: !pure }]);
        renamed++;
      }
      const now = [...m.live()].find(([, u]) => u === uid)![0];
      expect(fileAt(fogOf(m, chart), now).state, `run ${k}`).toBe(was);
      expect(was).not.toBe('fogged');
    }
    expect(renamed).toBeGreaterThan(RUNS);
  });
});
