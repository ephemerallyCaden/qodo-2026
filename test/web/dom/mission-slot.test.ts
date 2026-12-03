// #311: the mission, incident-drill and call-chain panels share one place (`#mission, #drill` in mission.css; #299's
// chain sits there too), so starting any of them closes the others, from every start path: the review panel's
// "start mission", "incident drill" and call chain, and today's-mission chip. Closing for a switch moves no focus:
// Escape on the new panel goes back to the control that started it. It clears nothing either (no quiz pass, no
// drill find: the closed run's server is never asked). Driven through runLive with the real panels and chip over a
// small fake document; the review panel is a stub whose host the test calls as its buttons would.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveEvent } from '../../../src/core/contract/api.js';
import type { ChainStep, HopView } from '../../../src/core/contract/chain.js';
import type { DailyView } from '../../../src/core/contract/daily.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import { questionView, startQuiz } from '../../../src/core/quiz.js';
import { startPoseAt } from '../../../web/src/camera/pose.js';
import type { DataClient } from '../../../web/src/data/client.js';
import { DebrisState } from '../../../web/src/debris/state.js';
import { runLive } from '../../../web/src/live.js';
import { systemModel, type SystemModel } from '../../../web/src/model/system.js';
import type { PanelHost } from '../../../web/src/ui/panel.js';
import type { Hud } from '../../../web/src/ui/hud.js';
import type { View } from '../../../web/src/view.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';
import type { DroneView } from '../../../src/core/contract/drones.js';
import { droneView, session } from '../../fixtures/drones.js';
import { poolFor } from '../../fixtures/quiz.js';

// The review panel is a stub that hands the test its host: the test presses its start buttons through it.
const review = vi.hoisted(() => ({ host: null as PanelHost | null, dronePanel: null as { onDebrief(): void } | null }));
vi.mock('../../../web/src/ui/panel.js', () => ({ Panel: class { constructor(h: PanelHost) { review.host = h; } setFog() {} select() {} scale() {} } }));
vi.mock('../../../web/src/agent/consent.js', () => ({ ensureAgentConsent: async () => true }));
vi.mock('../../../web/src/mission/daily.js', async (original) => ({ ...(await original<typeof import('../../../web/src/mission/daily.js')>()), refreshOnWake: () => () => {} }));
// What isn't under test, as in live.test.ts.
// The drone panel stub hands the test itself, to press its "debrief" (#213).
vi.mock('../../../web/src/drones/panel.js', () => ({ DronePanel: class { onClose = () => {}; onDebrief = () => {}; constructor() { review.dronePanel = this; } show() {} hide() {} showDetail() {} showDebrief() {} } }));
vi.mock('../../../web/src/crew/panel.js', () => ({ CrewPanel: class { onClose = () => {}; open = false; show() {} hide() {} showDetail() {} } }));
vi.mock('../../../web/src/debris/panel.js', () => ({ DebrisPanel: class { onClose = () => {}; onCopy = () => {}; open = false; show() {} hide() {} showDetail() {} } }));
vi.mock('../../../web/src/tree/panel.js', () => ({ TreePanel: class { scale() {} setLayout() {} setFog() {} } }));
vi.mock('../../../web/src/connections/panel.js', () => ({ ConnectionsPanel: class { onClose = () => {}; current = null; open() {} setLayout() {} refresh() {} } }));
vi.mock('../../../web/src/tour/card.js', () => ({ TourCard: class { open = false; at = null; show() {} hide() {} size() { return { w: 0, h: 0 }; } moveTo() {} scale() {} } }));
vi.mock('../../../web/src/ui/legend.js', () => ({ helpParts: () => ({}), Legend: class { release = () => {}; replay = null; scale() {} rescale() {} } }));

type Listener = (e: { key: string; shiftKey: boolean; preventDefault(): void }) => void;

/** Just enough of an element for the three panels and the chip. */
class FakeEl {
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  textContent = '';
  className = '';
  id = '';
  hidden = false;
  type = '';
  tabIndex = -1;
  disabled = false;
  readonly style: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, Listener[]>();
  readonly classList = { add: (c: string) => { if (!this.className.split(' ').includes(c)) this.className = `${this.className} ${c}`.trim(); },
    remove: (c: string) => { this.className = this.className.split(' ').filter((x) => x !== c).join(' '); },
    toggle: (c: string, on?: boolean) => { if (on ?? !this.className.split(' ').includes(c)) this.classList.add(c); else this.classList.remove(c); } };
  constructor(readonly tag: string) {}
  get isConnected(): boolean { return true; }
  append(...c: FakeEl[]) { for (const x of c) { x.parent = this; this.children.push(x); } }
  replaceChildren(...c: FakeEl[]) { this.children = []; this.append(...c); }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  removeAttribute(k: string) { this.attrs.delete(k); }
  addEventListener(type: string, fn: Listener) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  fire(type: string, key = '') { for (const fn of this.on.get(type) ?? []) fn({ key, shiftKey: false, preventDefault() {} }); }
  click() { this.fire('click'); }
  contains(x: unknown): boolean { return x === this || this.children.some((c) => c.contains(x)); }
  focus() { doc.activeElement = this; }
  scrollIntoView() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelector(sel: string): FakeEl | null {
    const m = /data-key="([^"]+)"/.exec(sel);
    return m ? this.all().find((e) => e.dataset['key'] === m[1]) ?? null : null;
  }
  querySelectorAll(): FakeEl[] { return this.all().filter((e) => (e.tag === 'button' && !e.disabled) || e.tabIndex === 0); }
}

const els = new Map<string, FakeEl>();
const doc = {
  activeElement: null as FakeEl | null,
  body: new FakeEl('body'),
  createElement: (tag: string) => new FakeEl(tag),
  querySelector: () => null,
  addEventListener: () => {},
  // the page's own elements, made on first ask (the panels' asides included: each finds or makes its own)
  getElementById: (id: string) => { if (!els.has(id)) { const e = new FakeEl('div'); e.id = id; e.hidden = true; els.set(id, e); } return els.get(id)!; },
};

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {} })); // reduced motion: the loop sleeps
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('innerWidth', 640);
  vi.stubGlobal('innerHeight', 360);
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} });
  vi.stubGlobal('HTMLElement', FakeEl);
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('document', doc);
  els.clear();
  doc.body = new FakeEl('body');
  doc.activeElement = null;
  review.host = null;
});
afterEach(() => { vi.unstubAllGlobals(); });

const HEAD = miniLayout.source.head;
const PATH = 'aa/one.ts';
const FILE = 'f_00000000000a' as FileId;
const LINES = ['export function one() {', '  const a = 1;', '  return a;', '}'];
const STEP: ChainStep = { fileId: FILE, path: PATH, home: miniLayout.planets[0]!.dirId as ChainStep['home'], symbol: 'one', why: 'it starts here', imported: false,
  cite: { startLine: 1, endLine: 1, lines: [LINES[0]!] } };
const HOP: HopView = { hop: 1, hops: 2, misses: 0, prompt: 'The flow is at one in aa/one.ts. Where does it go next?', from: { fileId: FILE, path: PATH, home: STEP.home, symbol: 'one' } };
const settle = () => new Promise((r) => setTimeout(r, 10));

async function live() {
  /** Every request the three runs made, in order: a switch must add none for the run it closes. */
  const calls: string[] = [];
  const quizState = startQuiz(poolFor(PATH, [...LINES, '', 'export const two = 2;', 'export const three = 3;']));
  const daily: DailyView = { schemaVersion: 'daily.1', day: '2026-12-03', head: HEAD, mission: { fileId: FILE, path: PATH, home: null, why: 'foggiest' }, done: false };
  let onEvent: (ev: LiveEvent) => void = () => {};
  /** The drone views to answer, in turn; with none queued, none drawn. */
  const droneAnswers: DroneView[] = [];
  const client = {
    layout: async () => miniLayout,
    fog: async () => ({ ...miniFog, head: HEAD }),
    follow: (e: (ev: LiveEvent) => void) => { onEvent = e; return () => {}; },
    drones: async () => droneAnswers.shift() ?? droneView(HEAD, []),
    droneDetail: async () => ({ ok: false, error: 'no-such-session' }),
    crew: async () => ({ schemaVersion: 'crew.1', head: HEAD, members: [], total: 0, bots: 0, needsRescan: false }),
    debris: async () => ({ schemaVersion: 'debris.1', head: HEAD, pieces: [], total: 0, placed: 0, mass: 0, unreadable: 0, prs: 'not-read', needsRescan: false }),
    beacons: async () => ({ schemaVersion: 'beacons.1', head: HEAD, unplaced: 0, beacons: [] }),
    cochange: async () => ({ schemaVersion: 'cochange.1', head: HEAD, needsRescan: false, links: [], flags: [], dismissed: 0, files: [] }),
    daily: async () => { calls.push('daily'); return daily; },
    quiz: {
      start: async (b: { mode: string }) => { calls.push(b.mode === 'debrief' ? 'quiz:start:debrief' : 'quiz:start'); return { ok: true, quizId: 'q'.repeat(22), mode: 'file', at: HEAD, files: [{ fileId: FILE, path: PATH }], question: questionView(quizState, () => FILE)! }; },
      answer: async () => { calls.push('quiz:answer'); return { ok: false, error: 'not-found' }; },
      flag: async () => { calls.push('quiz:flag'); return { ok: false, error: 'not-found' }; },
      file: async () => { calls.push('quiz:file'); return { ok: true, fileId: FILE, path: PATH, lines: LINES }; },
    },
    drill: {
      start: async () => { calls.push('drill:start'); return { ok: true, drillId: 'd'.repeat(22), symptom: 'Totals are off by one.', error: 'Error: sum', step: 'planet', hintsUsed: 0 }; },
      answer: async () => { calls.push('drill:answer'); return { ok: false, error: 'not-found' }; },
      hint: async () => { calls.push('drill:hint'); return { ok: false, error: 'not-found' }; },
      file: async () => { calls.push('drill:file'); return { ok: false, error: 'not-found' }; },
    },
    chain: {
      start: async () => { calls.push('chain:start'); return { ok: true, chainId: 'c'.repeat(22), at: HEAD, start: STEP, hop: HOP }; },
      answer: async () => { calls.push('chain:answer'); return { ok: false, error: 'not-found' }; },
    },
  };
  let model: SystemModel | null = null;
  const view = {
    pass: { canvas: Object.assign(new EventTarget(), { focus() {}, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) }) },
    labels: { px: 2, canvas: { width: 0, height: 0, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) } },
    fog: null as unknown, get model() { return model; }, onFog: null as unknown, reducedMotion: false, fogChange: { cleared: 0, refogged: 0 },
    fogTicket: () => 1, applyFog: () => true, async load(layout: typeof miniLayout) { model = systemModel(layout); },
    selectedDrone: null as string | null, droneAt: null as string | null, drawn: [] as unknown[], setDrones: async (e: unknown[]) => { view.drawn = e; return true; }, selectedPerson: null, selectedName: '', setCrew: async () => true, pickCrewAt: () => null, crewSpec: null, crewSeat: () => null,
    homePose: (frame = 0) => (model ? startPoseAt(model, frame) : null), setBeacons: () => true, setCoChange: () => true, coChangeLines: () => [] as string[],
    focusFile: null, focusSince: 0, arrowAt: () => null, pickDroneAt: () => view.droneAt, debris: new DebrisState(), setDebris: () => true, pickDebrisAt: () => null, debrisPiece: () => null,
    pickAt: () => null, resize: () => {}, draw: () => ({}), focusTarget: () => null, setChain: () => {},
  };
  const hud = { announce: () => {}, summary: () => {}, scale: () => {}, clearError: () => {}, error: () => {}, setReducedMotion: () => {}, bottom: () => 0 };
  await runLive(view as unknown as View, hud as unknown as Hud, client as unknown as DataClient);
  await settle();
  const panel = (id: 'mission' | 'drill' | 'chain') => doc.body.children.find((e) => e.id === id) ?? els.get(id)!;
  /** Presses a start control: it takes the keyboard focus first, as a click does. */
  const press = async (control: FakeEl, start: () => unknown) => { control.focus(); start(); await settle(); };
  const button = (label: string) => { const b = new FakeEl('button'); b.textContent = label; return b; };
  const host = review.host!;
  const chip = () => els.get('hud')!.all().find((e) => e.id === 'daily')!.children[0]!;
  const open = () => (['mission', 'drill', 'chain'] as const).filter((id) => !panel(id).hidden);
  /** #213's debrief notice, made on its first offer. */
  const notice = () => doc.body.children.find((e) => e.id === 'debrief-notice') ?? els.get('debrief-notice');
  const offered = () => notice()?.hidden === false;
  /** The next snapshot brings an agent session the map hasn't drawn: the debrief notice offers it unless it waits. */
  const arrive = async () => {
    droneAnswers.push(droneView(HEAD, [session(7, miniLayout.planets[0]!.dirId as DroneView['sessions'][number]['home'])]));
    onEvent({ type: 'snapshot', head: HEAD });
    await settle();
  };
  const debriefIt = () => notice()!.all().find((e) => e.textContent === 'debrief it')!;
  /** Clicks the drone the last arrive() drew: its panel opens. */
  const pickDrone = () => {
    view.droneAt = session(7, null).key;
    const ev = (type: string) => Object.assign(new Event(type), { button: 0, pointerId: 1, clientX: 5, clientY: 5, movementX: 0, movementY: 0 });
    view.pass.canvas.dispatchEvent(ev('pointerdown'));
    view.pass.canvas.dispatchEvent(ev('pointerup'));
    expect(view.selectedDrone, 'the drone panel is open').toBe(view.droneAt);
  };
  return { host, calls, panel, open, press, button, chip, offered, arrive, debriefIt, pickDrone, dronePanel: () => review.dronePanel!, send: (ev: LiveEvent) => onEvent(ev) };
}

describe('the mission, drill and call-chain panels: one at a time (#311)', () => {
  it('starting any of them from the review panel leaves only that one open, whichever was open (AC 1, 2, 5)', async () => {
    const l = await live();
    const mission = () => l.host.startMission!(null, { fileId: FILE, path: PATH });
    const drill = () => l.host.startDrill!();
    const chain = () => l.host.startChain!({ fileId: FILE, path: PATH });
    await l.press(l.button('incident drill'), drill);
    expect(l.open()).toEqual(['drill']);
    await l.press(l.button('start mission'), mission);
    expect(l.open(), 'a mission over a drill').toEqual(['mission']);
    await l.press(l.button('incident drill'), drill);
    expect(l.open(), 'a drill over a mission').toEqual(['drill']);
    await l.press(l.button('call chain'), chain);
    expect(l.open(), 'a chain over a drill').toEqual(['chain']);
    await l.press(l.button('start mission'), mission);
    expect(l.open(), 'a mission over a chain').toEqual(['mission']);
    await l.press(l.button('call chain'), chain);
    expect(l.open(), 'a chain over a mission').toEqual(['chain']);
    await l.press(l.button('incident drill'), drill);
    expect(l.open(), 'a drill over a chain').toEqual(['drill']);
  });

  it('today\'s-mission chip closes an open drill or chain too (AC 2)', async () => {
    const l = await live();
    expect(l.chip().tag, 'the chip offers today\'s mission').toBe('button');
    await l.press(l.button('incident drill'), () => l.host.startDrill!());
    await l.press(l.chip(), () => l.chip().click());
    expect(l.open()).toEqual(['mission']);
    l.panel('mission').fire('keydown', 'Escape');
    await l.press(l.button('call chain'), () => l.host.startChain!({ fileId: FILE, path: PATH }));
    await l.press(l.chip(), () => l.chip().click());
    expect(l.open()).toEqual(['mission']);
  });

  it('a switch moves no focus: Escape on the new panel goes back to the control that started it (AC 3)', async () => {
    const l = await live();
    const drillButton = l.button('incident drill'), missionButton = l.button('start mission'), chainButton = l.button('call chain');
    await l.press(drillButton, () => l.host.startDrill!());
    await l.press(missionButton, () => l.host.startMission!(null, { fileId: FILE, path: PATH }));
    l.panel('mission').fire('keydown', 'Escape');
    expect(doc.activeElement?.textContent, 'back to "start mission", not to the closed drill\'s "incident drill"').toBe(missionButton.textContent);
    await l.press(drillButton, () => l.host.startDrill!());
    await l.press(chainButton, () => l.host.startChain!({ fileId: FILE, path: PATH }));
    l.panel('chain').fire('keydown', 'Escape');
    expect(doc.activeElement?.textContent, 'back to the chain\'s control, not to the closed drill\'s').toBe(chainButton.textContent);
    await l.press(chainButton, () => l.host.startChain!({ fileId: FILE, path: PATH }));
    await l.press(drillButton, () => l.host.startDrill!());
    l.panel('drill').fire('keydown', 'Escape');
    expect(doc.activeElement?.textContent, 'back to "incident drill", not to the closed chain\'s control').toBe(drillButton.textContent);
  });

  it('the drone panel\'s debrief closes an open drill or chain too, and so does its notice\'s (AC 2, #213)', async () => {
    const l = await live();
    await l.arrive();
    expect(l.offered(), 'nothing open: the new session is offered').toBe(true);
    await l.press(l.debriefIt(), () => l.debriefIt().click());
    expect(l.open(), 'the notice\'s debrief').toEqual(['mission']);
    await l.press(l.button('incident drill'), () => l.host.startDrill!());
    l.pickDrone();
    await l.press(l.button('debrief'), () => l.dronePanel().onDebrief());
    expect(l.open(), 'a debrief over a drill').toEqual(['mission']);
    await l.press(l.button('call chain'), () => l.host.startChain!({ fileId: FILE, path: PATH }));
    await l.press(l.button('debrief'), () => l.dronePanel().onDebrief());
    expect(l.open(), 'a debrief over a chain').toEqual(['mission']);
    expect(l.calls.filter((c) => c === 'quiz:start:debrief')).toHaveLength(3);
  });

  it('the debrief notice waits out an open drill or chain as it does a mission, and a switch keeps it waiting (#213)', async () => {
    const l = await live();
    await l.press(l.button('incident drill'), () => l.host.startDrill!());
    await l.arrive();
    expect(l.offered(), 'not over a drill').toBe(false);
    await l.press(l.button('call chain'), () => l.host.startChain!({ fileId: FILE, path: PATH }));
    expect(l.offered(), 'a switch to the chain: the place is still taken').toBe(false);
    await l.press(l.button('start mission'), () => l.host.startMission!(null, { fileId: FILE, path: PATH }));
    expect(l.offered(), 'nor over the mission it switched to').toBe(false);
    l.panel('mission').fire('keydown', 'Escape');
    await settle();
    expect(l.offered(), 'the place is free: offered now').toBe(true);
  });

  it('a switch clears nothing: the closed run\'s server is never asked anything (AC 4)', async () => {
    const l = await live();
    await l.press(l.button('start mission'), () => l.host.startMission!(null, { fileId: FILE, path: PATH }));
    await l.press(l.button('incident drill'), () => l.host.startDrill!());
    await l.press(l.button('call chain'), () => l.host.startChain!({ fileId: FILE, path: PATH }));
    await l.press(l.button('start mission'), () => l.host.startMission!(null, { fileId: FILE, path: PATH }));
    expect(l.calls.filter((c) => c !== 'daily' && c !== 'quiz:file'), 'only starts: no answer, flag or hint that could record a pass or a find').toEqual(['quiz:start', 'drill:start', 'chain:start', 'quiz:start']);
  });
});
