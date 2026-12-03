// fu-territory in live mode: with a planet focused, a click on its surface opens the file whose territory it hit (the
// review card on that file's diff, the file's light, said with its path), the same path as the drones' "review its
// files"; an unfocused planet's click still focuses it and opens nothing. Driven through runLive with a fake view, HUD
// and data client, as ship-focus.test.ts is; which territory a point shows is model/territory-pick.ts's (its own test).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import type { DataClient } from '../../../web/src/data/client.js';
import { runLive } from '../../../web/src/live.js';
import type { LiveHost } from '../../../web/src/features.js';
import { liveTerritory } from '../../../web/src/territory/live.js';
import { startPoseAt } from '../../../web/src/camera/pose.js';
import { DebrisState } from '../../../web/src/debris/state.js';
import { systemModel, type SystemModel } from '../../../web/src/model/system.js';
import type { Hud } from '../../../web/src/ui/hud.js';
import type { View } from '../../../web/src/view.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';

// The panels need a DOM and have their own tests: no-ops here, but the review card records what it is told to open.
const shown = vi.hoisted(() => [] as [string | null, string | null][]); // what the review card is told to open, in turn
/** Which of the mission, drill and chain cards a test holds open, and how often each was closed (bar-raiser #440). */
const cards = vi.hoisted(() => ({ open: { mission: false, drill: false, chain: false }, closed: { mission: 0, drill: 0, chain: 0 } }));
vi.mock('../../../web/src/ui/panel.js', () => ({ Panel: class { setFog() {} select() {} scale() {} show(id: string | null = null, path: string | null = null) { shown.push([id, path]); } } }));
vi.mock('../../../web/src/mission/panel.js', () => ({ MissionPanel: class { element = { hidden: true }; get open() { return cards.open.mission; } start() {} close() { cards.closed.mission++; } } }));
vi.mock('../../../web/src/chain/panel.js', () => ({ ChainPanel: class { element = { hidden: true }; get open() { return cards.open.chain; } awaiting = false; start() {} close() { cards.closed.chain++; } answer() {} } }));
vi.mock('../../../web/src/mission/daily.js', () => ({ DailyChip: class { set() {} }, refreshOnWake: () => () => {} }));
vi.mock('../../../web/src/drill/panel.js', () => ({ DrillPanel: class { element = { hidden: true }; get open() { return cards.open.drill; } start() {} close() { cards.closed.drill++; } focusChanged() {} } }));
vi.mock('../../../web/src/drones/panel.js', () => ({ DronePanel: class { onClose = () => {}; show() {} hide() {} showDetail() {} } }));
vi.mock('../../../web/src/crew/panel.js', () => ({ CrewPanel: class { onClose = () => {}; onSummarise = () => {}; open = false; show() {} hide() {} showDetail() {} showSummary() {} } }));
vi.mock('../../../web/src/debris/panel.js', () => ({ DebrisPanel: class { onClose = () => {}; onCopy = () => {}; open = false; show() {} hide() {} showDetail() {} } }));
vi.mock('../../../web/src/tree/panel.js', () => ({ TreePanel: class { scale() {} setLayout() {} setFog() {} } }));
vi.mock('../../../web/src/connections/panel.js', () => ({ ConnectionsPanel: class { onClose = () => {}; current = null; open() {} setLayout() {} refresh() {} } }));
vi.mock('../../../web/src/tour/card.js', () => ({ TourCard: class { open = false; at = null; show() {} hide() {} size() { return { w: 0, h: 0 }; } moveTo() {} scale() {} } }));
// The side card's width handle has its own tests (card-resize.test.ts, connections-crowded.test.ts): here, when live.ts
// asks it to close a connections panel the review card would crowd out, as how many cards it was told to show by then.
const crowding = vi.hoisted(() => [] as number[]);
vi.mock('../../../web/src/ui/card-resize.js', () => ({ CardResize: class { crowded = false; closeCrowding() { crowding.push(shown.length); } } }));
vi.mock('../../../web/src/ui/legend.js', () => ({ helpParts: () => ({}), Legend: class { release = () => {}; replay = null; scale() {} rescale() {} } }));


const HEAD = miniLayout.source.head;
const SRC = miniLayout.planets[0]!;
const LIT = SRC.surface.settlements[1]!.fileId;

const els = new Map<string, { textContent: string; hidden: boolean; contains: () => boolean }>();
/** What a click hits: a planet's index (src by default), else the star when `star`. */
const under = { planet: 0 as number | null, star: false };
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {} })); // reduced motion: the loop sleeps, a focus cuts
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('innerWidth', 640);
  vi.stubGlobal('innerHeight', 360);
  vi.stubGlobal('addEventListener', () => {});
  els.clear();
  shown.length = 0;
  cards.open = { mission: false, drill: false, chain: false };
  cards.closed = { mission: 0, drill: 0, chain: 0 };
  crowding.length = 0;
  under.planet = 0;
  under.star = false;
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
    setCrew: async () => true, crewSpec: null, crewSeat: () => null, pickCrewAt: () => null, pickShipAt: () => false, pickStarAt: () => under.star,
    shipTarget: () => null, homePose: (frame = 0) => startPoseAt(model, frame),
    setBeacons: () => true, setCoChange: () => true, coChangeLines: () => [] as string[], focusFile: null, focusSince: 0, highlight: null as string | null,
    arrowAt: () => null, pickDroneAt: () => null, debris: new DebrisState(), setDebris: () => true, pickDebrisAt: () => null, debrisPiece: () => null,
    pickAt: () => under.planet, territoryAt: (i: number) => (i === 0 ? LIT : null),
    resize: () => {}, draw: () => ({}), focusTarget: (i: number) => (model.planets[i] ? { centre: [0, 0, 0] as [number, number, number], radius: 1 } : null),
  };
  const status: string[] = [];
  const hud = { announce: (t: string) => status.push(t), summary: () => {}, scale: () => {}, clearError: () => {}, error: (t: string) => status.push(`error: ${t}`), setReducedMotion: () => {} };
  await runLive(view as unknown as View, hud as unknown as Hud, client as unknown as DataClient, { cardWidth: true });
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

  // bar-raiser #440: an open quiz, drill or chain card owns a click on the focused planet: it's the planet's (a drill's
  // planet step, a chain's hop), as before territories opened, and the card stays open
  for (const card of ['mission', 'drill', 'chain'] as const) {
    it(`with the ${card} card open, a click on the focused planet's surface opens no territory and leaves the card open`, async () => {
      const l = await live();
      await l.click(); // focus src
      cards.open[card] = true;
      await l.click(); // on its surface, while the card is open
      expect(shown).toEqual([]); // no review card on a territory
      expect(l.view.highlight).toBeNull();
      expect(l.last()).toMatch(/^focused src/); // the planet's click, as before
      expect(cards.closed).toEqual({ mission: 0, drill: 0, chain: 0 });
      cards.open[card] = false; // closed: the surface opens its territory again
      await l.click();
      expect(shown).toEqual([[LIT, 'src/core/territory.ts']]);
    });
  }
});

// #440 review L1, L2: where the review card, once open, would leave no room for an open connections panel, asking for it
// closes that panel first (CardResize.closeCrowding, its own tests): a territory click (one of closeCards' openers) and a
// star click do; a planet click is a focus move and closes nothing, and a star click leaves a mission, drill or chain open
describe('asking for the review card closes a connections panel it would crowd out (#440 review)', () => {
  it('a territory click asks before its card is told to show; the planet click that focused it does not ask', async () => {
    const l = await live();
    await l.click(); // focus src
    expect(crowding, 'a focus move').toEqual([]);
    await l.click(); // its territory: the review card on that file's diff
    expect(shown).toEqual([[LIT, 'src/core/territory.ts']]);
    expect(crowding, 'once, before the card was told to show').toEqual([0]);
  });

  it('a star click asks before the star\'s card is told to show, and closes no mission, drill or chain card', async () => {
    const l = await live();
    under.planet = null;
    under.star = true;
    await l.click();
    expect(l.last()).toBe('the star: its review card, root files and unmatched tests');
    expect(shown, 'the star\'s card').toEqual([[null, null]]);
    expect(crowding, 'once, before the card was told to show').toEqual([0]);
    expect(cards.closed, 'not the whole closeCards').toEqual({ mission: 0, drill: 0, chain: 0 });
  });
});

describe('a territory\'s hover while a card is open (bar-raiser #440)', () => {
  it('previews the focused planet\'s territory only while no mission, drill or chain card is open', () => {
    let busy = false;
    const host = { view: { territoryAt: () => LIT, pickAt: () => 0, fog: null }, focus: () => 0, head: () => HEAD,
      client: { files: async () => ({ head: HEAD, dirs: [], files: [] }) } } as unknown as LiveHost;
    const t = liveTerritory(host, () => {}, () => busy);
    const pose = startPoseAt(systemModel(miniLayout), 0);
    expect(t.territory.hover(0, 5, 5, pose, 0)?.fileId).toBe(LIT);
    busy = true;
    expect(t.territory.hover(0, 5, 5, pose, 0)).toBeNull(); // no "click to open" over a card's planet
    expect(t.pick?.(5, 5, pose, 0)).toBe(false); // and the click falls through to the planet
  });
});
