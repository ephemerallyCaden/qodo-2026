// The debrief through the live drone controller over the real view (#213 AC 1–3): the panel's button starts a
// debrief mission on its session; a session that appears after a rescan is offered once by the notice, never
// on the first load, held while a mission, the help legend or a tour card is open and shown when they close;
// a passed debrief marks its drone's label and panel at once.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DroneSession, DroneView } from '../../../src/core/contract/drones.js';
import type { MissionTarget } from '../../../web/src/mission/text.js';
import { miniDrones, miniLayout } from '../../fixtures/contract/mini.js';

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => Promise.resolve() };
    takeShaderErrors() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));
const shown = vi.hoisted(() => ({ panel: null as null | { onDebrief: () => void }, offers: [] as { offer: boolean; mark: boolean }[], marks: [] as boolean[] }));
vi.mock('../../../web/src/drones/panel.js', () => ({
  DronePanel: class {
    onClose = () => {};
    onDebrief = () => {};
    constructor() { shown.panel = this; }
    show(_s: unknown, _h: unknown, _f: unknown, d: { offer: boolean; mark: boolean }) { shown.offers.push(d); }
    hide() {}
    showDetail() {}
    showDebrief(m: boolean) { shown.marks.push(m); }
  },
}));

const { View } = await import('../../../web/src/view.js');
const { Drones } = await import('../../../web/src/drones/controller.js');

const head = miniLayout.source.head;
const NEW: DroneSession = { ...miniDrones.sessions[0]!, key: 's_dddddddddddd' as DroneSession['key'], endedAt: '2026-10-05T10:00:00Z' };

/** A notice that records what it was asked to show. */
class FakeNotice {
  shownText: string[] = [];
  open = false;
  onDebrief = () => {};
  show(t: string) { this.shownText.push(t); this.open = true; }
  hide() { this.open = false; }
}

describe('the debrief through the drone controller', () => {
  let view: InstanceType<typeof View>;
  let ctl: InstanceType<typeof Drones>;
  let notice: FakeNotice;
  let started: MissionTarget[];
  let missionOpen: boolean;
  let helpOpen: boolean;
  let tourOpen: boolean;
  let current: DroneView;
  const refresh = async (v: DroneView) => { current = v; await ctl.refresh(head); };
  const labels = () => ((view as unknown as { system: { fleet: { entries: { key: string; label: string | null }[] } } }).system.fleet.entries).map((e) => [e.key, e.label]);

  beforeEach(async () => {
    vi.stubGlobal('document', { activeElement: null, getElementById: () => ({ textContent: '', hidden: true, contains: () => false }) });
    shown.offers = [];
    shown.marks = [];
    started = [];
    missionOpen = false;
    helpOpen = false;
    tourOpen = false;
    view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    notice = new FakeNotice();
    const client = { drones: async () => current, droneDetail: () => new Promise<never>(() => {}) };
    ctl = new Drones({ view, client: client as never, announce: () => {}, redraw: () => {}, release: () => {}, others: () => [], hudBottom: () => 0,
      debrief: (t) => started.push(t), fog: () => null, missionOpen: () => missionOpen, helpOpen: () => helpOpen, tourOpen: () => tourOpen }, notice as never);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("starts a debrief on the open drone's session from its button (AC 1)", async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    view.selectedDrone = s.key;
    (ctl as unknown as { showPanel(s: DroneSession): void }).showPanel(s);
    expect(shown.offers.at(-1)).toEqual({ offer: true, mark: false });
    shown.panel!.onDebrief();
    expect(started).toEqual([{ mode: 'debrief', session: s.key, title: expect.stringContaining('claude-code session on src') }]);
    // a session with nothing at HEAD has no debrief to offer
    const none = miniDrones.sessions.find((x) => x.home === null)!;
    (ctl as unknown as { showPanel(s: DroneSession): void }).showPanel(none);
    expect(shown.offers.at(-1)).toEqual({ offer: false, mark: false });
  });

  it('offers a new session once, after a rescan, never on the first load (AC 2)', async () => {
    await refresh(miniDrones);
    expect(notice.shownText).toEqual([]);
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    expect(notice.shownText).toHaveLength(1);
    expect(notice.shownText[0]).toContain('A new claude-code session changed files on');
    notice.onDebrief();
    expect(started.map((t) => t.mode === 'debrief' && t.session)).toEqual([NEW.key]);
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] }); // seen now: never again
    expect(notice.shownText).toHaveLength(1);
  });

  it('holds the offer while a mission is open and shows it when it closes (AC 2)', async () => {
    await refresh(miniDrones);
    missionOpen = true;
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    expect(notice.shownText).toEqual([]); // it never interrupts a mission
    missionOpen = false;
    ctl.offerHeld();
    expect(notice.shownText).toHaveLength(1);
    ctl.offerHeld(); // shown once
    expect(notice.shownText).toHaveLength(1);
  });

  it('holds the offer while the help legend or a tour card is open, which it would cover, and shows it once both close (AC 2)', async () => {
    await refresh(miniDrones);
    helpOpen = true;
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    expect(notice.shownText).toEqual([]);
    helpOpen = false;
    tourOpen = true; // "replay the tour": the legend closed and a tour card opened
    ctl.offerHeld();
    expect(notice.shownText).toEqual([]);
    tourOpen = false;
    ctl.offerHeld();
    expect(notice.shownText).toHaveLength(1);
  });

  it('marks a passed debrief on its drone and panel at once (AC 3)', async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    view.selectedDrone = s.key;
    (ctl as unknown as { showPanel(s: DroneSession): void }).showPanel(s);
    ctl.missionPassed({ mode: 'file', fileId: 'f_000000000001' as never, path: 'x' }); // not a debrief: nothing
    await Promise.resolve();
    expect(labels().find(([k]) => k === s.key)?.[1]).toBeNull();
    ctl.missionPassed({ mode: 'debrief', session: s.key, title: 't' });
    await vi.waitFor(() => expect(labels().find(([k]) => k === s.key)?.[1]).toBe('debriefed'));
    expect(shown.offers.at(-1)).toEqual({ offer: true, mark: true });
    expect(labels().filter(([, l]) => l === 'debriefed')).toHaveLength(1);
  });
});
