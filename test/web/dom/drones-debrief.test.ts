// The debrief through the live drone controller over the real view (#213 AC 1–3): the panel's button starts a
// debrief mission on its session; a session that appears after a rescan is offered once by the notice, never
// on the first load, held while a mission, the help legend or a tour card is open and shown when they close;
// the mark on a drone's label and panel says only what the fog shows of the session's files.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DETAIL_BUCKETS, type DroneDetailResult, type DroneSession, type DroneView } from '../../../src/core/contract/drones.js';
import type { FogView } from '../../../src/core/contract/fog.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import type { MissionTarget } from '../../../web/src/mission/text.js';
import { miniDrones, miniFog, miniLayout } from '../../fixtures/contract/mini.js';

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => Promise.resolve() };
    takeShaderErrors() { return []; }
    shaderErrorsOf() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));
const shown = vi.hoisted(() => ({ panel: null as null | { onDebrief: () => void }, offers: [] as { offer: boolean; mark: string | null }[], marks: [] as (string | null)[] }));
vi.mock('../../../web/src/drones/panel.js', () => ({
  DronePanel: class {
    onClose = () => {};
    onDebrief = () => {};
    constructor() { shown.panel = this; }
    show(_s: unknown, _h: unknown, _f: unknown, d: { offer: boolean; mark: string | null }) { shown.offers.push(d); }
    hide() {}
    showDetail() {}
    showDebrief(m: string | null) { shown.marks.push(m); }
  },
}));

const { View } = await import('../../../web/src/view.js');
const { Drones } = await import('../../../web/src/drones/controller.js');

const head = miniLayout.source.head;
const NEW: DroneSession = { ...miniDrones.sessions[0]!, key: 's_dddddddddddd' as DroneSession['key'], endedAt: '2026-10-05T10:00:00Z' };
/** Two of the mini fixture's files: the ones the sessions here edited at HEAD. */
const [F1, F2] = miniFog.files.map((f) => f.fileId) as [FileId, FileId];
/** The mini fog with these files at these levels, every other file fogged. */
const fogWith = (levels: Partial<Record<FileId, 'fogged' | 'haze' | 'clear'>>): FogView =>
  ({ ...miniFog, files: miniFog.files.map((f) => ({ ...f, state: levels[f.fileId] ?? 'fogged' })) });

/** A notice that records what it was asked to show, and the "don't offer again" it was given. */
class FakeNotice {
  shownText: string[] = [];
  open = false;
  onDebrief = () => {};
  onOff: (() => void) | null = null;
  show(t: string, o: { onOff?: () => void } = {}) { this.shownText.push(t); this.open = true; this.onOff = o.onOff ?? null; }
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
  /** How the next drone view request answers (by default, `current` at once). */
  let dronesAnswer: () => Promise<DroneView>;
  let fog: FogView | null;
  /** Each session's files at HEAD, as its detail says them. */
  let detailFiles: FileId[];
  /** Holds the next detail answers until released, in turn (none queued: each answers at once). */
  let detailHold: Promise<void>[];
  let detailAsked: string[];
  let said: string[];
  /** The switch's writes (#213 AC 2), and what the next one answers. */
  let switched: boolean[];
  let switchAnswer: () => Promise<boolean>;
  const refresh = async (v: DroneView) => { current = v; await ctl.refresh(head); };
  const open = (s: DroneSession) => { view.selectedDrone = s.key; (ctl as unknown as { showPanel(s: DroneSession): void }).showPanel(s); };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const labels = () => ((view as unknown as { system: { fleet: { entries: { key: string; label: string | null }[] } } }).system.fleet.entries).map((e) => [e.key, e.label]);

  beforeEach(async () => {
    vi.stubGlobal('document', { activeElement: null, getElementById: () => ({ textContent: '', hidden: true, contains: () => false }) });
    shown.offers = [];
    shown.marks = [];
    started = [];
    dronesAnswer = async () => current;
    fog = null;
    detailFiles = [F1, F2];
    detailHold = [];
    detailAsked = [];
    said = [];
    switched = [];
    switchAnswer = async () => true;
    missionOpen = false;
    helpOpen = false;
    tourOpen = false;
    view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    notice = new FakeNotice();
    const client = {
      drones: () => dronesAnswer(),
      droneDetail: async (key: string, at: string): Promise<DroneDetailResult> => {
        detailAsked.push(key);
        const files = [...detailFiles]; // the list as the server had it when asked
        await detailHold.shift();
        return { ok: true, schemaVersion: 'drone-detail.1', head: at, key: key as DroneSession['key'], startedAt: '2026-10-01T09:00:00Z', endedAt: '2026-10-01T10:30:00Z',
          files: files.map((fileId, i) => ({ fileId, path: `src/${i}.ts`, edits: 1 })), otherFiles: 0, otherEdits: 0, buckets: new Array<number>(DETAIL_BUCKETS).fill(0), spanMs: 1, needsRescan: false } as DroneDetailResult;
      },
    };
    ctl = new Drones({ view, client: client as never, announce: (t) => said.push(t), redraw: () => {}, release: () => {}, others: () => [], hudBottom: () => 0,
      debrief: (t) => started.push(t), fog: () => fog, missionOpen: () => missionOpen, helpOpen: () => helpOpen, tourOpen: () => tourOpen,
      turnOffNotices: () => { switched.push(false); return switchAnswer(); } }, notice as never);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("starts a debrief on the open drone's session from its button (AC 1)", async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    view.selectedDrone = s.key;
    (ctl as unknown as { showPanel(s: DroneSession): void }).showPanel(s);
    expect(shown.offers.at(-1)).toEqual({ offer: true, mark: null });
    shown.panel!.onDebrief();
    expect(started).toEqual([{ mode: 'debrief', session: s.key, title: expect.stringContaining('claude-code session on src') }]);
    // a session with nothing at HEAD has no debrief to offer
    const none = miniDrones.sessions.find((x) => x.home === null)!;
    (ctl as unknown as { showPanel(s: DroneSession): void }).showPanel(none);
    expect(shown.offers.at(-1)).toEqual({ offer: false, mark: null });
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

  it('takes a notice on show down when a mission, the legend or a tour card opens, and offers it again once they close (Qodo 21625277)', async () => {
    await refresh(miniDrones);
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    expect(notice.open).toBe(true);
    const set = (which: 'mission' | 'help' | 'tour', on: boolean) => { if (which === 'mission') missionOpen = on; else if (which === 'help') helpOpen = on; else tourOpen = on; };
    for (const which of ['mission', 'help', 'tour'] as const) {
      set(which, true);
      ctl.holdNotice();
      expect(notice.open, which).toBe(false);
      ctl.offerHeld(); // still open: held
      expect(notice.open, which).toBe(false);
      set(which, false);
      ctl.offerHeld(); // it closed
      expect(notice.open, which).toBe(true);
    }
    expect(notice.shownText).toHaveLength(4);
    notice.hide(); // "not now"
    ctl.holdNotice();
    ctl.offerHeld();
    expect(notice.open).toBe(false); // a dismissed offer never comes back
  });

  it('"don\'t offer again" turns the offers off, kept by the host; a later new session is never offered (#213 AC 2, Qodo fbd14162)', async () => {
    await refresh(miniDrones);
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    expect(notice.onOff).not.toBeNull();
    notice.onOff!();
    await settle();
    expect(switched).toEqual([false]);
    expect(said.at(-1)).toBe('new agent sessions are no longer offered for a debrief; each drone\'s panel still has its debrief');
    const NEWER = { ...NEW, key: 's_eeeeeeeeeeee' as DroneSession['key'], endedAt: '2026-10-06T10:00:00Z' };
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW, NEWER] });
    expect(notice.shownText).toHaveLength(1);
  });

  it('offers nothing once the stored switch says off, and offers again once it says on', async () => {
    ctl.setNoticesOn(false);
    await refresh(miniDrones);
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    expect(notice.shownText).toEqual([]);
    ctl.setNoticesOn(true);
    const NEWER = { ...NEW, key: 's_eeeeeeeeeeee' as DroneSession['key'], endedAt: '2026-10-06T10:00:00Z' };
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW, NEWER] });
    expect(notice.shownText).toHaveLength(1);
  });

  it('says so when the switch could not be kept, and stops offering for this visit anyway', async () => {
    switchAnswer = async () => { throw new Error('disk full'); };
    await refresh(miniDrones);
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    notice.onOff!();
    await settle();
    expect(said.at(-1)).toBe('new sessions won\'t be offered for a debrief this visit, but the choice couldn\'t be kept for the next launch');
    const NEWER = { ...NEW, key: 's_eeeeeeeeeeee' as DroneSession['key'], endedAt: '2026-10-06T10:00:00Z' };
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW, NEWER] });
    expect(notice.shownText).toHaveLength(1);
  });

  it('"debrief it" re-checks that the session is still drawn, and a rescan without it takes the notice down (Qodo da8f0243)', async () => {
    await refresh(miniDrones);
    await refresh({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    expect(notice.open).toBe(true);
    const press = notice.onDebrief;
    await refresh(miniDrones); // a rescan: NEW is gone
    expect(notice.open).toBe(false);
    press(); // a click already on its way
    expect(started).toEqual([]);
    expect(said.at(-1)).toBe('that agent session is no longer in this scan: nothing to debrief');
  });

  it('marks a debrief that cleared every file on its drone and panel at once, and nothing for another mission (AC 3)', async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    open(s);
    await settle(); // its files load
    ctl.missionPassed({ mode: 'file', fileId: F1, path: 'x' }, [F1]); // not a debrief: nothing
    expect(labels().find(([k]) => k === s.key)?.[1]).toBeNull();
    fog = fogWith({ [F1]: 'clear', [F2]: 'clear' }); // the pass's fog, refetched before the panel tells of it
    ctl.missionPassed({ mode: 'debrief', session: s.key, title: 't' }, [F1, F2]);
    expect(labels().find(([k]) => k === s.key)?.[1]).toBe('debriefed');
    expect(shown.marks.at(-1)).toBe('debriefed: what it changed has been quizzed and cleared');
    expect(labels().filter(([, l]) => l === 'debriefed')).toHaveLength(1);
  });

  it("never marks a pass whose files aren't clear in the fog drawn now: one changed since its session's newest commit (Qodo cd19b254)", async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    open(s);
    await settle();
    fog = fogWith({ [F1]: 'clear', [F2]: 'haze' }); // F2 was cleared at the session's newest commit, then changed by a later one
    ctl.missionPassed({ mode: 'debrief', session: s.key, title: 't' }, [F1, F2]);
    expect(labels().find(([k]) => k === s.key)?.[1]).toBeNull();
    expect(shown.marks.at(-1)).toBe('debriefed: 1 of 2 files cleared');
    fog = fogWith({}); // a rescan's fog: both refogged
    ctl.fogChanged();
    expect(shown.marks.at(-1)).toBeNull();
  });

  it('says how many files a partial debrief cleared, and labels the drone only once every file is clear (Qodo 06a6df48)', async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    open(s);
    await settle();
    fog = fogWith({ [F1]: 'clear' });
    ctl.missionPassed({ mode: 'debrief', session: s.key, title: 't' }, [F1]); // a right answer cited F1 only
    expect(shown.marks.at(-1)).toBe('debriefed: 1 of 2 files cleared');
    expect(labels().find(([k]) => k === s.key)?.[1]).toBeNull();
    fog = fogWith({ [F1]: 'clear', [F2]: 'clear' }); // F2 cleared by its own quiz later
    ctl.fogChanged();
    expect(shown.marks.at(-1)).toBe('debriefed: what it changed has been quizzed and cleared');
    expect(labels().find(([k]) => k === s.key)?.[1]).toBe('debriefed');
  });

  it("labels a drone debriefed from the fog alone, once its files are known, as its panel says (Qodo 83c95675)", async () => {
    fog = fogWith({ [F1]: 'clear', [F2]: 'clear' }); // every file it edited already understood: no debrief this visit
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    expect(labels().find(([k]) => k === s.key)?.[1]).toBeNull(); // its files aren't known yet: no evidence
    open(s);
    await settle();
    expect(shown.marks.at(-1)).toBe('debriefed: what it changed has been quizzed and cleared');
    expect(labels().find(([k]) => k === s.key)?.[1]).toBe('debriefed');
  });

  it("learns a session's files after its debrief passed with no panel open (from the notice), so its drone is labelled", async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    fog = fogWith({ [F1]: 'clear', [F2]: 'clear' });
    ctl.missionPassed({ mode: 'debrief', session: s.key, title: 't' }, [F1, F2]);
    await vi.waitFor(() => expect(labels().find(([k]) => k === s.key)?.[1]).toBe('debriefed'));
    expect(detailAsked).toEqual([s.key]);
  });

  it("asks again for the files a mark rests on after a rescan, even at the same head, since a rescan can change a session's edits", async () => {
    fog = fogWith({ [F1]: 'clear', [F2]: 'clear' });
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    open(s);
    await settle();
    ctl.deselect(); // its panel closed: only its label shows the mark
    expect(labels().find(([k]) => k === s.key)?.[1]).toBe('debriefed');
    const [F3] = miniFog.files.map((f) => f.fileId).slice(2) as [FileId];
    detailFiles = [F1, F2, F3]; // the rescan found one more file it edited, not understood yet
    await refresh(miniDrones);
    await vi.waitFor(() => expect(labels().find(([k]) => k === s.key)?.[1]).toBeNull());
    expect(detailAsked.filter((k) => k === s.key)).toHaveLength(2);
  });

  it("drops a session's files asked for before a newer scan, even at the same head: the newer scan's own list stands (Qodo 3fdae5d2)", async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    fog = fogWith({ [F1]: 'clear', [F2]: 'clear' });
    let release!: () => void;
    detailHold = [new Promise((r) => { release = r; })]; // the first ask (after the pass) answers late
    ctl.missionPassed({ mode: 'debrief', session: s.key, title: 't' }, [F1, F2]);
    await settle();
    const [F3] = miniFog.files.map((f) => f.fileId).slice(2) as [FileId];
    detailFiles = [F1, F2, F3]; // a same-head rescan: the session edited one more file, not understood yet
    await refresh(miniDrones);
    await vi.waitFor(() => expect(detailAsked).toHaveLength(2)); // the newer scan asks for its own list
    await settle();
    expect(labels().find(([k]) => k === s.key)?.[1]).toBeNull();
    release(); // the older scan's answer, two files, lands last
    await settle();
    await settle();
    expect(labels().find(([k]) => k === s.key)?.[1], 'a mark on the older scan\'s list').toBeNull();
  });

  it('redraws a mark without dropping a drone refresh on its way (Qodo 9c85ccbd)', async () => {
    await refresh(miniDrones);
    const s = miniDrones.sessions[0]!;
    open(s);
    await settle();
    let answer!: (v: DroneView) => void;
    dronesAnswer = () => new Promise((r) => { answer = r; });
    const pending = ctl.refresh(head);
    fog = fogWith({ [F1]: 'clear', [F2]: 'clear' });
    ctl.fogChanged(); // a mark changes while the refresh waits for its answer
    answer({ ...miniDrones, sessions: [...miniDrones.sessions, NEW] });
    await pending;
    expect(labels().map(([k]) => k)).toContain(NEW.key); // the refresh still drew its view
  });
});
