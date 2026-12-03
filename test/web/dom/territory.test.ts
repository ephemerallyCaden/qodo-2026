// fu-territory in live mode: with a planet focused, a click on its surface opens the file whose territory it hit (the
// review card on that file's diff, the file's light, said with its path), the same path as the drones' "review its
// files"; an unfocused planet's click still focuses it and opens nothing. Driven through runLive with a fake view, HUD
// and data client, as ship-focus.test.ts is; which territory a point shows is model/territory-pick.ts's (its own test).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import type { DataClient } from '../../../web/src/data/client.js';
import { runLive } from '../../../web/src/live.js';
import { startPoseAt } from '../../../web/src/camera/pose.js';
import { DebrisState } from '../../../web/src/debris/state.js';
import { systemModel, type SystemModel } from '../../../web/src/model/system.js';
import type { Hud } from '../../../web/src/ui/hud.js';
import type { View } from '../../../web/src/view.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';

// The panels need a DOM and have their own tests: no-ops here, but the review card records what it is told to open.
const shown = vi.hoisted(() => [] as [string | null, string | null][]); // what the review card is told to open, in turn
vi.mock('../../../web/src/ui/panel.js', () => ({ Panel: class { setFog() {} select() {} scale() {} show(id: string | null = null, path: string | null = null) { shown.push([id, path]); } } }));
vi.mock('../../../web/src/mission/panel.js', () => ({ MissionPanel: class { element = { hidden: true }; open = false; start() {} close() {} } }));
vi.mock('../../../web/src/chain/panel.js', () => ({ ChainPanel: class { element = { hidden: true }; open = false; awaiting = false; start() {} close() {} answer() {} } }));
vi.mock('../../../web/src/mission/daily.js', () => ({ DailyChip: class { set() {} }, refreshOnWake: () => () => {} }));
vi.mock('../../../web/src/drill/panel.js', () => ({ DrillPanel: class { element = { hidden: true }; open = false; start() {} close() {} focusChanged() {} } }));
vi.mock('../../../web/src/drones/panel.js', () => ({ DronePanel: class { onClose = () => {}; show() {} hide() {} showDetail() {} } }));
vi.mock('../../../web/src/crew/panel.js', () => ({ CrewPanel: class { onClose = () => {}; onSummarise = () => {}; open = false; show() {} hide() {} showDetail() {} showSummary() {} } }));
vi.mock('../../../web/src/debris/panel.js', () => ({ DebrisPanel: class { onClose = () => {}; onCopy = () => {}; open = false; show() {} hide() {} showDetail() {} } }));
vi.mock('../../../web/src/tree/panel.js', () => ({ TreePanel: class { scale() {} setLayout() {} setFog() {} } }));
vi.mock('../../../web/src/connections/panel.js', () => ({ ConnectionsPanel: class { onClose = () => {}; current = null; open() {} setLayout() {} refresh() {} } }));
vi.mock('../../../web/src/tour/card.js', () => ({ TourCard: class { open = false; at = null; show() {} hide() {} size() { return { w: 0, h: 0 }; } moveTo() {} scale() {} } }));
vi.mock('../../../web/src/ui/legend.js', () => ({ helpParts: () => ({}), Legend: class { release = () => {}; replay = null; scale() {} rescale() {} } }));


const HEAD = miniLayout.source.head;
const SRC = miniLayout.planets[0]!;
const LIT = SRC.surface.settlements[1]!.fileId;

const els = new Map<string, { textContent: string; hidden: boolean; contains: () => boolean }>();
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {} })); // reduced motion: the loop sleeps, a focus cuts
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('innerWidth', 640);
  vi.stubGlobal('innerHeight', 360);
  vi.stubGlobal('addEventListener', () => {});
  els.clear();
  shown.length = 0;
  vi.stubGlobal('document', { activeElement: null, getElementById: (id: string) => { if (!els.has(id)) els.set(id, { textContent: '', hidden: true, contains: () => false }); return els.get(id); } });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} });
});
afterEach(() => { vi.unstubAllGlobals(); });

const settle = () => new Promise((r) => setTimeout(r, 10));

/** runLive over mini, against a fake view whose pickers say src (planet 0) and src's second file's territory are under every click. */
async function live() {
  const layout: LayoutV1 = miniLayout, model: SystemModel = systemModel(layout);
  const asked: string[] = [];
  const client = {
    layout: async () => layout, fog: async () => miniFog, follow: () => () => {},
    drones: async () => ({ schemaVersion: 'drones.1', head: HEAD, drones: [], placed: 0, hidden: 0, unplaced: 0, needsRescan: false }),
    droneDetail: async () => ({ ok: false, error: 'no-such-session' }),
    crew: async () => ({ schemaVersion: 'crew.1', head: HEAD, members: [], bots: 0, needsRescan: false }),
    crewDetail: async () => ({ ok: false, error: 'no-such-person' }), summary: async () => ({ ok: false, error: 'not-found' }),
    debris: async () => ({ schemaVersion: 'debris.1', head: HEAD, pieces: [], total: 0, placed: 0, mass: 0, unreadable: 0, prs: 'not-read', needsRescan: false }),
    debrisDetail: async () => ({ ok: false, error: 'no-such-item' }),
    unseen: async (home: string, at: string) => ({ ok: true, at, home, files: [] }), diff: async () => ({ ok: false, error: 'no-such-file' }),
    chart: async () => ({ ok: false, error: 'not used' }), beacons: async () => ({ schemaVersion: 'beacons.1', head: HEAD, unplaced: 0, beacons: [] }),
    beacon: async () => ({ ok: false, error: 'not used' }),
    cochange: async () => ({ schemaVersion: 'cochange.1', head: HEAD, needsRescan: false, links: [], flags: [], dismissed: 0, files: [] }),
    files: async () => { asked.push('files'); return { head: HEAD, dirs: [], files: [{ id: LIT, path: 'src/core/territory.ts' }] }; },
    imports: async () => ({ schemaVersion: 'imports.1', head: HEAD, needsRescan: false, links: [], external: [], read: 0, unread: [], files: [] }),
  };
  const view = {
    pass: { canvas: Object.assign(new EventTarget(), { focus() {}, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) }) },
    labels: { px: 2 }, fog: null as unknown, model: null as SystemModel | null, onFog: null as ((f: unknown) => void) | null, reducedMotion: false,
    fogChange: { cleared: 0, refogged: 0 }, fogTicket: () => 1, applyFog(f: unknown) { view.fog = f; view.onFog?.(f); return true; },
    async load() { view.model = model; view.applyFog(miniFog); },
    selectedDrone: null, setDrones: async () => true, selectedPerson: null as string | null, selectedName: '',
    setCrew: async () => true, crewSpec: null, crewSeat: () => null, pickCrewAt: () => null, pickShipAt: () => false, pickStarAt: () => false,
    shipTarget: () => null, homePose: (frame = 0) => startPoseAt(model, frame),
    setBeacons: () => true, setCoChange: () => true, coChangeLines: () => [] as string[], focusFile: null, focusSince: 0, highlight: null as string | null,
    arrowAt: () => null, pickDroneAt: () => null, debris: new DebrisState(), setDebris: () => true, pickDebrisAt: () => null, debrisPiece: () => null,
    pickAt: () => 0, territoryAt: (i: number) => (i === 0 ? LIT : null),
    resize: () => {}, draw: () => ({}), focusTarget: (i: number) => (model.planets[i] ? { centre: [0, 0, 0] as [number, number, number], radius: 1 } : null),
  };
  const status: string[] = [];
  const hud = { announce: (t: string) => status.push(t), summary: () => {}, scale: () => {}, clearError: () => {}, error: (t: string) => status.push(`error: ${t}`), setReducedMotion: () => {} };
  await runLive(view as unknown as View, hud as unknown as Hud, client as unknown as DataClient);
  await settle();
  const ev = (type: string, init: object) => Object.assign(new Event(type), init);
  const click = async () => {
    view.pass.canvas.dispatchEvent(ev('pointerdown', { button: 0, pointerId: 1, clientX: 5, clientY: 5, movementX: 0, movementY: 0 }));
    view.pass.canvas.dispatchEvent(ev('pointerup', { button: 0, pointerId: 1, clientX: 5, clientY: 5, movementX: 0, movementY: 0 }));
    await settle();
  };
  return { view, status, asked, click, last: () => status.at(-1) ?? '' };
}

describe('a focused planet\'s territories open their files (fu-territory)', () => {
  it('an unfocused planet\'s click focuses it and opens nothing; then a click on its surface opens the file under it', async () => {
    const l = await live();
    await l.click();
    expect(l.last()).toMatch(/^focused src/); // as before: the whole planet, focused
    expect(shown).toEqual([]);
    expect(l.view.highlight).toBeNull();
    expect(l.asked).toEqual(['files']); // focusing it asked for the paths its territories' tooltips and opens name
    await l.click();
    expect(shown).toEqual([[LIT, 'src/core/territory.ts']]); // the review card, on that file's diff
    expect(l.view.highlight).toBe(LIT); // and its light
    expect(l.last()).toBe('reviewing src/core/territory.ts');
    await l.click();
    expect(l.asked).toEqual(['files']); // once per head
  });
});
