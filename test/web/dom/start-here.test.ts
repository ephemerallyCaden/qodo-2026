// #210 (U12): the review panel's "start here" list against a small fake document. The focused planet
// (the star in free flight) lists its heaviest files not yet clear, the fog view's own `start`, in order,
// each a button that hands the file to the map; it follows every fog the panel takes, and an open diff
// hides it. startPlace says where on the map each file is. Vitest has no DOM, so the fake records what
// is built and fires clicks.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FogView, StartFile } from '../../../src/core/contract/fog.js';
import type { DirId } from '../../../src/core/snapshot/types.js';
import { systemModel } from '../../../web/src/model/system.js';
import { startPlace } from '../../../web/src/tree/model.js';
import { Panel, type PanelHost } from '../../../web/src/ui/panel.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';

/** Just enough of an element for the panel: children, text, class, attributes, dataset, listeners. */
class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  hidden = false;
  type = '';
  disabled = false;
  width = 0;
  height = 0;
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  private readonly on = new Map<string, (() => void)[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v); }
  addEventListener(type: string, fn: () => void) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  click() { for (const fn of this.on.get('click') ?? []) fn(); }
  getContext() { return null; }
  closest() { return null; }
  querySelector() { return null; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
}

let root: FakeEl;
beforeEach(() => {
  root = new FakeEl('aside');
  vi.stubGlobal('HTMLElement', FakeEl);
  vi.stubGlobal('document', { activeElement: null, getElementById: (id: string) => (id === 'panel' ? root : null), createElement: (tag: string) => new FakeEl(tag) });
});
afterEach(() => { vi.unstubAllGlobals(); });

const flush = () => new Promise((r) => setTimeout(r, 0));

function panel() {
  const opened: { file: StartFile; home: DirId | null }[] = [];
  const host: PanelHost = {
    client: {
      fog: async () => miniFog, unseen: async () => ({ ok: true, head: miniFog.head, files: [] }),
      diff: async () => { throw new Error('no diff here'); }, chart: async () => { throw new Error('no chart here'); }, beacon: async () => { throw new Error('no beacon here'); },
    } as unknown as PanelHost['client'],
    fogTicket: () => 1, applyFog: () => true, announce: () => {}, release: () => {}, beaconTicket: () => 1, applyBeacons: () => {},
    openStart: (file, home) => { opened.push({ file, home }); },
  };
  return { p: new Panel(host), opened };
}

/** The start list's buttons, in order: their data keys and accessible names. */
const startButtons = () => root.all().filter((e) => e.tag === 'button' && (e.dataset['key'] ?? '').startsWith('start:'));
const names = () => startButtons().map((b) => b.children.find((c) => c.className === 'sr')!.textContent);

describe('the review panel\'s "start here" list (#210 AC2)', () => {
  it('lists the focused planet\'s start files in the fog view\'s order, each saying its place, level and weight', async () => {
    const { p } = panel();
    p.setFog(miniFog);
    p.select('d_00000000000c', 'web');
    await flush();
    expect(names()).toEqual(['Start here, 1 of 1: web/app.ts, fogged, weight 30. Focus it on the map.']);
    // behind the card's one "details" row (the panels redesign), which the first-run tour finds (onboarding O4)
    const more = root.children.find((c) => c.tag === 'details')!;
    expect(more.dataset['tour']).toBe('start-here');
    expect(more.all().filter((e) => (e.dataset['key'] ?? '').startsWith('start:'))).toHaveLength(1);
    // its level in plain words; the weight is for assistive tech only (no jargon on screen)
    expect(root.all().filter((e) => e.className.includes('note')).map((e) => e.textContent)).toContain('fogged');
    expect(root.all().filter((e) => e.className !== 'sr').map((e) => e.textContent).join(' ')).not.toContain('weight');
    // rows, not list items: the unseen list's first `li button` stays where focus falls back to after a chart
    expect(root.all().filter((e) => e.tag === 'li').flatMap((li) => li.all()).some((e) => (e.dataset['key'] ?? '').startsWith('start:'))).toBe(false);
    p.select(null, null); // free flight: the star's files
    await flush();
    expect(startButtons().map((b) => b.dataset['key'])).toEqual(['start:f_000000000003']); // its misted test data is never drawn, so never listed
    expect(names()).toEqual(['Start here, 1 of 1: smoke.test.ts, fogged, weight 9. Focus it on the map.']);
  });

  it('hands a clicked file to the map with its body', async () => {
    const { p, opened } = panel();
    p.setFog(miniFog);
    p.select('d_00000000000d', 'docs');
    await flush();
    startButtons()[0]!.click();
    expect(opened).toEqual([{ file: miniFog.mastery.planets[2]!.start[0], home: 'd_00000000000d' }]);
  });

  it('shows no list for a planet with nothing left to learn, and follows every fog the panel takes', async () => {
    const { p } = panel();
    p.setFog(miniFog);
    p.select('d_00000000000a', 'src'); // every file clear
    await flush();
    expect(startButtons()).toEqual([]);
    expect(root.text()).not.toContain('start here');
    // src/b.ts changed since its quiz: misted again, so it is back on the list
    const learnt: FogView = { ...miniFog, files: miniFog.files.map((f) => (f.fileId === 'f_00000000000b' ? { ...f, state: 'haze' } : f)),
      planets: miniFog.planets.map((x, i) => (i === 0 ? { ...x, haze: 1, clear: 3 } : x)),
      mastery: { ...miniFog.mastery, planets: miniFog.mastery.planets.map((b, i) => (i === 0 ? { ...b, clearWeight: 62, start: [{ fileId: 'f_00000000000b', path: 'src/b.ts', state: 'haze', weight: 18 }] } : b)) } };
    p.setFog(learnt);
    await flush();
    expect(names()).toEqual(['Start here, 1 of 1: src/b.ts, misted, weight 18. Focus it on the map.']);
  });
});

describe('startPlace (#210): where a start file is on the map', () => {
  const m = systemModel(miniLayout);
  it('is the file\'s settlement, test moon or planet, or on the star a moonlet or the star', () => {
    expect(startPlace(m, 'f_00000000000c', 'd_00000000000a')).toEqual({ kind: 'settlement', planet: 'd_00000000000a', cell: 21 });
    expect(startPlace(m, 'f_0000000000a1', 'd_00000000000a')).toEqual({ kind: 'moon', planet: 'd_00000000000a' });
    expect(startPlace(m, 'f_000000000010', 'd_00000000000d')).toEqual({ kind: 'unplaced', planet: 'd_00000000000d' }); // docs' surface overflow
    expect(startPlace(m, 'f_000000000003', null)).toEqual({ kind: 'moonlet' });
    expect(startPlace(m, 'f_000000000011', null)).toEqual({ kind: 'star' }); // test data: counted on the star, never drawn
  });

  it('keeps a planet the map doesn\'t draw (or no map at all) as the planet, so focusing it says it isn\'t drawn now', () => {
    expect(startPlace(m, 'f_00000000000c', 'd_ffffffffffff')).toEqual({ kind: 'unplaced', planet: 'd_ffffffffffff' });
    expect(startPlace(null, 'f_00000000000c', 'd_00000000000a')).toEqual({ kind: 'unplaced', planet: 'd_00000000000a' });
  });
});
