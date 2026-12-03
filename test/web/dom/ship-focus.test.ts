// The crew's ship in live mode (#207): clicking its hull focuses it the way clicking a planet does (said in the status
// line and the map's text, the camera cut to a framing where the ship is big, left by Esc, Home and ]), and clicking a
// porthole opens that crew member's panel with what they worked on. Driven through runLive with a fake view, HUD and
// data client, as live.test.ts is, but with this checkout's own ship placement and camera code (crew/place.ts,
// camera/pose.ts) for the ship, so the framing asserted is the one the view would draw. Reduced motion: a focus cuts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CrewDetail, CrewMember } from '../../../src/core/contract/crew.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import type { DataClient } from '../../../web/src/data/client.js';
import { runLive } from '../../../web/src/live.js';
import { focusPose, project, startPoseAt, type OrbitPose } from '../../../web/src/camera/pose.js';
import { crewLead, type CrewDetailState } from '../../../web/src/crew/detail.js';
import { shipCorners, shipTarget } from '../../../web/src/crew/place.js';
import { DebrisState } from '../../../web/src/debris/state.js';
import { systemModel, type SystemModel } from '../../../web/src/model/system.js';
import { buildShip } from '../../../web/src/render/ship-spec.js';
import type { Hud } from '../../../web/src/ui/hud.js';
import type { Legend } from '../../../web/src/ui/legend.js';
import type { View } from '../../../web/src/view.js';
import { miniCrew, miniFog, miniLayout } from '../../fixtures/contract/mini.js';

// The panels need a DOM and have their own tests: no-ops here, but the crew panel records what it is told to show.
// The review card records whether it is open (#440: the tour hides it on the drone, crew and debris cards).
const review = vi.hoisted(() => ({ open: false }));
vi.mock('../../../web/src/ui/panel.js', () => ({ Panel: class { setFog() {} select() {} scale() {} show() { review.open = true; } hide() { review.open = false; } } }));
vi.mock('../../../web/src/mission/panel.js', () => ({ MissionPanel: class { element = { hidden: true }; open = false; start() {} close() {} } }));
vi.mock('../../../web/src/chain/panel.js', () => ({ ChainPanel: class { element = { hidden: true }; open = false; awaiting = false; start() {} close() {} answer() {} } }));
vi.mock('../../../web/src/mission/daily.js', () => ({ DailyChip: class { set() {} }, refreshOnWake: () => () => {} }));
vi.mock('../../../web/src/drill/panel.js', () => ({ DrillPanel: class { element = { hidden: true }; open = false; start() {} close() {} focusChanged() {} } }));
vi.mock('../../../web/src/drones/panel.js', () => ({ DronePanel: class { onClose = () => {}; show() {} hide() {} showDetail() {} } }));
const crewShown = vi.hoisted(() => ({ member: null as { person: string } | null, detail: [] as { state: unknown; nameOf: (h: string) => string | null }[] }));
vi.mock('../../../web/src/crew/panel.js', () => ({
  CrewPanel: class {
    onClose = () => {}; onSummarise = () => {}; open = false;
    show(m: { person: string }) { crewShown.member = m; this.open = true; }
    hide() { crewShown.member = null; this.open = false; }
    showDetail(state: unknown, nameOf: (h: string) => string | null) { crewShown.detail.push({ state, nameOf }); }
    showSummary() {}
  },
}));
vi.mock('../../../web/src/debris/panel.js', () => ({ DebrisPanel: class { onClose = () => {}; onCopy = () => {}; open = false; show() {} hide() {} showDetail() {} } }));
vi.mock('../../../web/src/tree/panel.js', () => ({ TreePanel: class { scale() {} setLayout() {} setFog() {} } }));
vi.mock('../../../web/src/connections/panel.js', () => ({ ConnectionsPanel: class { onClose = () => {}; current = null; open() {} setLayout() {} refresh() {} } }));
// The tour's card records its actions and the cards it was shown, so a test can step the real tour (#207's crew card).
const tourCard = vi.hoisted(() => ({ on: null as { next(): void; back(): void; skip(): void } | null, shown: [] as { id: string }[] }));
vi.mock('../../../web/src/tour/card.js', () => ({
  TourCard: class {
    open = false; at = null;
    constructor(on: { next(): void; back(): void; skip(): void }) { tourCard.on = on; }
    show(step: { id: string }) { tourCard.shown.push(step); }
    hide(done?: () => void) { done?.(); }
    size() { return { w: 0, h: 0 }; } moveTo() {} scale() {}
  },
}));
vi.mock('../../../web/src/ui/legend.js', () => ({ helpParts: () => ({}), Legend: class { release = () => {}; replay = null; scale() {} rescale() {} } }));

const HEAD = miniLayout.source.head;
const ADA = miniCrew.members.find((m) => m.displayName === 'Ada Quill')!;
/** Ada's own panel over mini (invented): src touched twice, web once; one file stands out. */
const adaDetail: CrewDetail = {
  ok: true, schemaVersion: 'crew-detail.1', head: HEAD, person: ADA.person, displayName: ADA.displayName, captain: false,
  lastActive: '2026-10-11T10:00:00Z', otherFiles: 0, needsRescan: false,
  planets: [{ home: miniLayout.planets[0]!.dirId as CrewDetail['planets'][number]['home'], touches: 2 }, { home: miniLayout.planets[1]!.dirId as CrewDetail['planets'][number]['home'], touches: 1 }],
  files: [
    { fileId: 'f_0000000000a1' as CrewDetail['files'][number]['fileId'], path: 'src/engine.ts', home: miniLayout.planets[0]!.dirId as CrewDetail['files'][number]['home'], touches: 2 },
    { fileId: 'f_0000000000a2' as CrewDetail['files'][number]['fileId'], path: 'web/hud.ts', home: miniLayout.planets[1]!.dirId as CrewDetail['files'][number]['home'], touches: 1 },
  ],
};

const els = new Map<string, { textContent: string; hidden: boolean; contains: () => boolean }>();
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {} })); // reduced motion: the loop sleeps, a focus cuts
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('innerWidth', 640);
  vi.stubGlobal('innerHeight', 360);
  vi.stubGlobal('addEventListener', () => {});
  els.clear();
  crewShown.member = null;
  crewShown.detail.length = 0;
  tourCard.on = null;
  tourCard.shown.length = 0;
  review.open = false;
  vi.stubGlobal('HTMLElement', class {}); // the tour host's shown-box check: no page element here is one
  vi.stubGlobal('document', { activeElement: null, querySelector: () => null, getElementById: (id: string) => { if (!els.has(id)) els.set(id, { textContent: '', hidden: true, contains: () => false }); return els.get(id); } });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} });
});
afterEach(() => { vi.unstubAllGlobals(); });

const settle = () => new Promise((r) => setTimeout(r, 10));

/** runLive over mini with the crew fixture's six aboard, against a fake view that uses the real ship code for the ship. */
async function live(help?: { release: () => void; replay: (() => void) | null; scale(): void; rescale(): void }) {
  const layout: LayoutV1 = miniLayout, model: SystemModel = systemModel(layout), spec = buildShip(miniCrew.members.length);
  const client = {
    layout: async () => layout, fog: async () => miniFog, follow: () => () => {},
    drones: async () => ({ schemaVersion: 'drones.1', head: HEAD, drones: [], placed: 0, hidden: 0, unplaced: 0, needsRescan: false }),
    droneDetail: async () => ({ ok: false, error: 'no-such-session' }),
    crew: async () => miniCrew,
    crewDetail: async (person: string) => (person === ADA.person ? adaDetail : { ok: false, error: 'no-such-person' }),
    summary: async () => ({ ok: false, error: 'not-found' }),
    debris: async () => ({ schemaVersion: 'debris.1', head: HEAD, pieces: [], total: 0, placed: 0, mass: 0, unreadable: 0, prs: 'not-read', needsRescan: false }),
    debrisDetail: async () => ({ ok: false, error: 'no-such-item' }),
    unseen: async (home: string, at: string) => ({ ok: true, at, home, files: [] }), diff: async () => ({ ok: false, error: 'no-such-file' }),
    chart: async () => ({ ok: false, error: 'not used' }), beacons: async () => ({ schemaVersion: 'beacons.1', head: HEAD, unplaced: 0, beacons: [] }),
    beacon: async () => ({ ok: false, error: 'not used' }),
    cochange: async () => ({ schemaVersion: 'cochange.1', head: HEAD, needsRescan: false, links: [], flags: [], dismissed: 0, files: [] }),
    files: async () => ({ head: HEAD, dirs: [], files: [] }),
    imports: async () => ({ schemaVersion: 'imports.1', head: HEAD, needsRescan: false, links: [], external: [], read: 0, unread: [], files: [] }),
  };
  /** The camera each click saw (the rig's pose, as the view's pickers are given it). */
  const poses: OrbitPose[] = [];
  let seated = 0;
  const view = {
    pass: { canvas: Object.assign(new EventTarget(), { focus() {}, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) }) },
    labels: { px: 2, canvas: { height: 0, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) } }, fog: null as unknown, model: null as SystemModel | null, onFog: null as ((f: unknown) => void) | null, reducedMotion: false,
    fogChange: { cleared: 0, refogged: 0 }, fogTicket: () => 1, applyFog(f: unknown) { view.fog = f; view.onFog?.(f); return true; },
    async load() { view.model = model; view.applyFog(miniFog); },
    selectedDrone: null, setDrones: async () => true, selectedPerson: null as string | null, selectedName: '',
    setCrew: async (seats: readonly unknown[]) => { seated = seats.filter(Boolean).length; return true; },
    get crewSpec() { return seated > 0 ? spec : null; },
    crewSeat: () => null,
    /** Who is in the porthole under the click: set by the test. */
    personAt: null as string | null,
    pickCrewAt: (_x: number, _y: number, pose: OrbitPose) => { poses.push(pose); return view.personAt; },
    /** Whether the hull is under the click: set by the test. */
    shipAt: false,
    pickShipAt: () => view.shipAt,
    pickStarAt: () => false, // hover-info: a star under the point; never in these scenes
    shipTarget: (frame: number) => shipTarget(model, seated > 0 ? spec : null, frame),
    homePose: (frame = 0) => startPoseAt(model, frame, shipCorners(model, seated > 0 ? spec : null)),
    setBeacons: () => true, setCoChange: () => true, coChangeLines: () => [] as string[], focusFile: null, focusSince: 0,
    arrowAt: () => null, pickDroneAt: () => null, debris: new DebrisState(), setDebris: () => true, pickDebrisAt: () => null, debrisPiece: () => null,
    pickAt: () => null, resize: () => {}, draw: () => ({}), focusTarget: (i: number) => (model.planets[i] ? { centre: [0, 0, 0] as [number, number, number], radius: 1 } : null),
  };
  const status: string[] = [], summaries: string[] = [];
  const hud = { announce: (t: string) => status.push(t), summary: (t: string) => summaries.push(t), scale: () => {}, clearError: () => {}, error: (t: string) => status.push(`error: ${t}`), setReducedMotion: () => {} };
  await runLive(view as unknown as View, hud as unknown as Hud, client as unknown as DataClient, help ? { help: help as unknown as Legend } : {});
  await vi.waitFor(() => expect(els.get('crew-hud')?.textContent).toBe('crew: 6 aboard, 2 bot or agent authors left out'));
  await settle();
  const ev = (type: string, init: object) => Object.assign(new Event(type), init);
  const click = () => {
    view.pass.canvas.dispatchEvent(ev('pointerdown', { button: 0, pointerId: 1, clientX: 5, clientY: 5, movementX: 0, movementY: 0 }));
    view.pass.canvas.dispatchEvent(ev('pointerup', { button: 0, pointerId: 1, clientX: 5, clientY: 5, movementX: 0, movementY: 0 }));
  };
  const key = (k: string) => view.pass.canvas.dispatchEvent(ev('keydown', { key: k, code: k, altKey: false, ctrlKey: false, metaKey: false, preventDefault: () => {} }));
  /** The camera now: what the next click is given. */
  const pose = () => { view.personAt = null; view.shipAt = false; click(); return poses.at(-1)!; };
  /** The ship's box on screen under a pose, as a share of the frame's height. */
  const shipHeight = (p: OrbitPose) => { const ys = shipCorners(model, spec).map((c) => project(p, c)!.y); return (Math.max(...ys) - Math.min(...ys)) / 2; };
  return { view, model, spec, status, summaries, click, key, pose, shipHeight, last: () => status.at(-1) ?? '' };
}

describe("the crew's ship in live mode (#207)", () => {
  it('clicking its hull focuses it as a planet is focused: said, framed big and close, and left by Esc, Home and ]', async () => {
    const l = await live();
    const start = l.pose();
    l.view.shipAt = true;
    l.click();
    expect(l.last()).toBe('focused the crew ship, 6 aboard');
    expect(l.summaries.at(-1)).toMatch(/^focused the crew ship, 6 aboard\. /); // the map's text says it first
    const focused = l.pose();
    const aim = shipTarget(l.model, l.spec, 0)!;
    expect(focused).toEqual(focusPose(start, aim.sphere.centre, aim.sphere.radius, aim.facing)); // cut, under reduced motion, to the ship's framing
    console.log(`ship height on screen: ${(l.shipHeight(start) * 100).toFixed(0)}% of the frame at the start view, ${(l.shipHeight(focused) * 100).toFixed(0)}% focused`);
    expect(l.shipHeight(focused)).toBeGreaterThan(l.shipHeight(start) * 1.25); // it grows on screen
    expect(l.shipHeight(focused)).toBeGreaterThan(0.7);
    expect(crewShown.member).toBeNull(); // the hull is the ship, not a crew member

    l.key('Escape');
    expect(l.last()).toBe('free flight');
    expect(l.summaries.at(-1)).not.toContain('crew ship');
    l.view.shipAt = true;
    l.click();
    expect(l.last()).toBe('focused the crew ship, 6 aboard');
    l.key('Home');
    expect(l.last()).toBe('free flight');
    expect(l.pose()).toEqual(start); // Home: the start view again
    l.view.shipAt = true;
    l.click();
    l.key(']');
    expect(l.last()).toMatch(new RegExp(`^focused ${miniLayout.planets[0]!.path},`)); // the first planet
  });

  it('clicking a porthole, from the start view or with the ship focused, opens that crew member\'s panel with what they worked on', async () => {
    const l = await live();
    l.view.personAt = ADA.person;
    l.click();
    expect(crewShown.member?.person).toBe(ADA.person);
    await vi.waitFor(() => expect((crewShown.detail.at(-1)?.state as CrewDetailState | undefined)?.kind).toBe('ready'));
    const shown = crewShown.detail.at(-1)!;
    expect(crewLead(shown.state as CrewDetailState, shown.nameOf)).toBe(`worked mostly on ${miniLayout.planets[0]!.path} · most often src/engine.ts`);
    expect(l.last()).toBe('showing what Ada Quill touched in the scan window');

    // with the ship focused: the porthole still wins over the hull under it, and the focus stays
    l.view.personAt = null;
    l.view.shipAt = true;
    l.click();
    expect(l.last()).toBe('focused the crew ship, 6 aboard');
    expect(crewShown.member).toBeNull(); // the hull click closed the panel, as a planet's does
    l.view.personAt = ADA.person;
    l.click();
    expect(crewShown.member?.person).toBe(ADA.person as CrewMember['person']);
    await vi.waitFor(() => expect(l.last()).toBe('showing what Ada Quill touched in the scan window'));
    l.view.personAt = null;
    l.view.shipAt = false;
    l.key('Escape'); // the canvas's Escape: the panel closes and the ship's focus goes
    expect(l.last()).toBe('free flight');
  });
  it('the first-run tour\'s crew card focuses the ship as its hull\'s click does, and the next card moves on from it', async () => {
    const help = { release: () => {}, replay: null as (() => void) | null, scale() {}, rescale() {} };
    const l = await live(help);
    const start = l.pose();
    help.replay!(); // the help legend's "replay the tour"
    review.open = true; // the review card open on an earlier card: the crew card puts it away (#440)
    while (tourCard.shown.at(-1)?.id !== 'crew') {
      expect(tourCard.shown.length, `cards so far: ${tourCard.shown.map((c) => c.id).join(', ')}`).toBeLessThan(7);
      tourCard.on!.next();
    }
    expect(l.last()).toBe('focused the crew ship, 6 aboard');
    const aim = shipTarget(l.model, l.spec, 0)!;
    expect(l.pose()).toEqual(focusPose(start, aim.sphere.centre, aim.sphere.radius, aim.facing)); // the hull click's framing, cut under reduced motion
    expect(crewShown.member?.person).toBe(miniCrew.members.find((m) => m.captain)!.person); // and the captain's card opens, as before
    expect(review.open).toBe(false); // with the review card put away (#440)
    tourCard.on!.next(); // "clearing the fog": its planet, as before
    expect(tourCard.shown.at(-1)?.id).toBe('clear');
    expect(l.last()).toMatch(/^focused (?!the crew ship)/);
    tourCard.on!.back(); // back to the crew card: the ship again
    expect(l.last()).toBe('focused the crew ship, 6 aboard');
    tourCard.on!.skip(); // skipping leaves the camera where the card put it, as for every card
    expect(l.last()).toBe('tour skipped: the help button replays it');
    expect(l.pose()).toEqual(focusPose(start, aim.sphere.centre, aim.sphere.radius, aim.facing));
  });
});
