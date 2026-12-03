// The first-run tour (onboarding O4, O5, O7): its cards for what a scan holds (a stop without its subject is
// left out and said in one line), the state machine (next, back, finish, skip, replay), the seen flag (read
// once, written once when the tour ends, a failed read never starts it), the card's keys (Tab trapped,
// Escape skips, arrows step) and its place (inside the window, clear of the controls and open panels).
// The tour is driven with a fake card and host; the card's own DOM against a small fake document.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FogView } from '../../../src/core/contract/fog.js';
import { systemModel, type SystemModel } from '../../../web/src/model/system.js';
import type { View } from '../../../web/src/view.js';
import { PARKED_POSE } from '../../../web/src/camera/pose.js';
import { cardKey, TourCard, type CardActions, type CardLike } from '../../../web/src/tour/card.js';
import { liveTourHost } from '../../../web/src/tour/host.js';
import { cardSpots, CARD_MARGIN, placeCard, stillClear, type Box } from '../../../web/src/tour/place.js';
import { fogPlanet, tourSteps, type Stop, type TourFacts } from '../../../web/src/tour/steps.js';
import { TARGET_CLASS, Tour, type TourHost } from '../../../web/src/tour/tour.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';

const facts = (over: Partial<TourFacts> = {}): TourFacts => ({
  planets: [{ dirId: 'd_a', path: 'src/a', fogged: 2 }, { dirId: 'd_b', path: 'src/b', fogged: 5 }, { dirId: 'd_docs', path: 'docs', fogged: 5 }],
  fog: { fogged: 12, haze: 3, clear: 1, total: 16 }, drones: true, crew: true, debris: true, startHere: null, mission: null, ...over,
});
const all = (steps: ReturnType<typeof tourSteps>) => steps.map((s) => [s.title, ...s.text].join(' ')).join(' ');

describe('the tour\'s cards', () => {
  it('walks the system, fog, drones, crew, debris, clearing the fog and "start here": 7 cards, with no skip line when all are there', () => {
    const steps = tourSteps(facts());
    expect(steps.map((s) => s.id)).toEqual(['welcome', 'fog', 'drones', 'crew', 'debris', 'clear', 'start']);
    expect(steps.map((s) => s.stop)).toEqual([{ kind: 'home' }, { kind: 'planet', dirId: 'd_b' }, { kind: 'drone' }, { kind: 'crew' }, { kind: 'debris' },
      { kind: 'planet', dirId: 'd_b' }, { kind: 'planet', dirId: 'd_b' }]);
    // map chrome C: one short line; the card's tiles say folder = planet, test = moon, unread = cloud (the card's DOM, below)
    expect(steps[0]!.text[0]).toBe('Your repo is a star system: the star is the repo, and a bigger planet holds more code.');
    expect(all(steps)).not.toMatch(/skips/);
    expect(steps[1]!.text[1]).toBe('In this repo: 12 of 16 files under cloud, 3 misted, 1 clear.');
    expect(steps[5]!.point).toBe('review');
    expect(steps.at(-1)!.text[0]).toBe('Start with src/b: it has the most code under cloud.');
    expect(steps.at(-1)!.point).toBe('help');
  });

  it('leaves out a stop whose subject this scan doesn\'t have, and the welcome says so in one line', () => {
    const none = tourSteps(facts({ drones: false, crew: false, debris: false }));
    expect(none.map((s) => s.id)).toEqual(['welcome', 'fog', 'clear', 'start']);
    expect(none[0]!.text).toContain('This scan has no agent sessions, teammates or stale branches, so the tour skips those stops.');
    const one = tourSteps(facts({ crew: false }));
    expect(one.map((s) => s.id)).toEqual(['welcome', 'fog', 'drones', 'debris', 'clear', 'start']);
    expect(one[0]!.text).toContain('This scan has no teammates, so the tour skips that stop.');
    expect(tourSteps(facts({ drones: false, debris: false }))[0]!.text).toContain('This scan has no agent sessions or stale branches, so the tour skips those stops.');
  });

  it('never claims a clear sky it can\'t prove: unknown fog is said, and "start here" never says everything is charted (Rule 1)', () => {
    const unknown = tourSteps(facts({ fog: null, planets: [{ dirId: 'd_a', path: 'src/a', fogged: null }] }));
    expect(unknown[1]!.text[1]).toBe('The fog couldn\'t be read, so every file is drawn under cloud.');
    expect(unknown.at(-1)!.text[0]).toBe('Start with src/a: open a file in the review panel and read it.');
    expect(all(unknown)).not.toMatch(/nothing here is under cloud|charted/i);
    const starOnly = tourSteps(facts({ planets: [{ dirId: 'd_a', path: 'src/a', fogged: 0 }], fog: { fogged: 2, haze: 0, clear: 3, total: 5 } }));
    expect(starOnly.at(-1)!.text[0]).toBe('Start with the star: its files are listed in the review panel.');
    const clear = tourSteps(facts({ planets: [{ dirId: 'd_a', path: 'src/a', fogged: 0 }], fog: { fogged: 0, haze: 0, clear: 5, total: 5 } }));
    expect(clear.at(-1)!.text[0]).toBe('Nothing here is under cloud: fly around and explore.');
    const empty = tourSteps(facts({ planets: [], fog: { fogged: 1, haze: 0, clear: 0, total: 1 } }));
    expect(empty[0]!.text).toContain('There are no planets yet: just the star.');
    expect(empty.map((s) => s.stop.kind)).toEqual(['home', 'home', 'drone', 'crew', 'debris', 'home', 'home']);
  });

  it('ends on the start-here list (#210) or today\'s mission (#205) once the view has them, and only then mentions missions', () => {
    expect(all(tourSteps(facts()))).not.toMatch(/mission/i);
    const listed = tourSteps(facts({ startHere: { text: 'its heaviest files you haven\'t understood yet, in order' }, mission: { text: 'read the scanner' } }));
    expect(listed.at(-1)).toMatchObject({ point: 'start-here', stop: { kind: 'planet', dirId: 'd_b' } }); // the fog card's planet, whose list the panel shows
    expect(listed.at(-1)!.text[0]).toBe('Start with src/b: the start-here list in the review panel shows its heaviest files you haven\'t understood yet, in order.');
    const mission = tourSteps(facts({ mission: { text: 'read the scanner' } }));
    expect(mission.at(-1)).toMatchObject({ point: 'mission', stop: { kind: 'planet', dirId: 'd_b' }, text: ['Today\'s mission: read the scanner.', expect.any(String)] });
    expect(mission.find((s) => s.id === 'clear')!.text.join(' ')).toMatch(/mission/);
  });

  it('shows fog on the planet with the most files under cloud, the first on a tie; the first planet when fog is unknown', () => {
    expect(fogPlanet([{ dirId: 'd_1', path: 'a', fogged: 1 }, { dirId: 'd_2', path: 'b', fogged: 4 }, { dirId: 'd_3', path: 'c', fogged: 4 }])).toBe(1);
    expect(fogPlanet([{ dirId: 'd_1', path: 'a', fogged: null }, { dirId: 'd_2', path: 'b', fogged: null }])).toBe(0);
    expect(fogPlanet([])).toBeNull();
  });

  it('has no per-person number, score or streak anywhere in its words (Rule 6)', () => {
    expect(all(tourSteps(facts()))).not.toMatch(/\b(xp|points?|score|streak|rank|leaderboard|level up)\b/i);
  });
});

describe('the card\'s place', () => {
  const win = { w: 1280, h: 720 };
  const card = { w: 360, h: 180 };
  it('tries bottom centre first, every spot inside the window by the margin', () => {
    const spots = cardSpots(card, win);
    expect(spots[0]).toEqual({ x: 460, y: 720 - CARD_MARGIN - 180, w: 360, h: 180 });
    for (const s of spots) {
      expect(s.x).toBeGreaterThanOrEqual(CARD_MARGIN);
      expect(s.y).toBeGreaterThanOrEqual(CARD_MARGIN);
      expect(s.x + s.w).toBeLessThanOrEqual(win.w - CARD_MARGIN);
      expect(s.y + s.h).toBeLessThanOrEqual(win.h - CARD_MARGIN);
    }
  });

  it('moves off the controls and open panels, then off the subject, and stays put while its spot is clear', () => {
    const review: Box = { x: 735, y: 56, w: 537, h: 656 };
    const drone: Box = { x: 8, y: 400, w: 290, h: 280 };
    expect(placeCard(card, win, [])).toMatchObject({ x: 460 });
    const a = placeCard(card, win, [review]); // the review panel reaches the bottom: bottom centre clips it
    expect(a).toMatchObject({ x: 8, y: 532 });
    const b = placeCard(card, win, [review, drone]); // and a drone panel docked bottom left
    expect(stillClear(b, win, [review, drone])).toBe(true);
    const soft = placeCard(card, win, [], [{ x: 500, y: 600, w: 10, h: 10 }]);
    expect(soft).not.toMatchObject({ x: 460, y: 532 });
    expect(stillClear(a, win, [review])).toBe(true);
    expect(stillClear(a, win, [review, drone])).toBe(false);
    expect(stillClear({ ...a, x: 1000 }, win, [])).toBe(false); // off the window's edge
  });

  it('pins a card bigger than the window to the margin', () => {
    for (const s of cardSpots({ w: 2000, h: 900 }, win)) expect([s.x, s.y]).toEqual([CARD_MARGIN, CARD_MARGIN]);
  });
});

describe('the card\'s keys', () => {
  it('Escape skips, the arrows step, Tab and Shift+Tab cycle its buttons round (the focus trap), others are the button\'s own', () => {
    expect(cardKey('Escape', false, 0, 3)).toEqual({ do: 'skip' });
    expect(cardKey('ArrowRight', false, 0, 3)).toEqual({ do: 'next' });
    expect(cardKey('ArrowLeft', false, 0, 3)).toEqual({ do: 'back' });
    expect([0, 1, 2, -1].map((at) => cardKey('Tab', false, at, 3))).toEqual([1, 2, 0, 0].map((index) => ({ do: 'focus', index })));
    expect([0, 1, 2, -1].map((at) => cardKey('Tab', true, at, 3))).toEqual([2, 0, 1, 2].map((index) => ({ do: 'focus', index })));
    for (const key of ['Enter', ' ', 'a', 'w', ']']) expect(cardKey(key, false, 1, 3), key).toBeNull();
    expect(cardKey('Tab', false, -1, 0)).toBeNull();
  });
});

/** A fake card: what it was shown, and whether it holds the keyboard. */
function fakeCard() {
  const shown: { id: string; index: number; count: number }[] = [];
  let actions!: CardActions;
  const card: CardLike & { open: boolean; at: Box | null; hidden: number } = {
    open: false, at: null, hidden: 0,
    show(step, index, count) { card.open = true; shown.push({ id: step.id, index, count }); },
    hide(fallback) { card.open = false; card.at = null; card.hidden++; fallback(); },
    size: () => ({ w: 360, h: 180 }),
    moveTo(at) { card.at = at; },
    scale() {},
  };
  return { card, shown, make: (on: CardActions) => { actions = on; return card; }, press: () => actions };
}

/** A fake host over the mini fixture, with what the scan has and the seen flag's answers. */
function fakeHost(opts: { has?: Partial<ReturnType<TourHost['has']>>; seen?: () => Promise<boolean | null>; markSeen?: () => Promise<void>; scene?: boolean } = {}) {
  const model: SystemModel = systemModel(miniLayout);
  const went: Stop[] = [];
  const said: string[] = [];
  const log: string[] = [];
  const target = { classList: { set: new Set<string>(), add(c: string) { this.set.add(c); }, remove(c: string) { this.set.delete(c); } } };
  const scene = { model };
  const host: TourHost = {
    scene: () => (opts.scene === false ? null : { model: scene.model, fog: miniFog as FogView }),
    has: () => ({ drones: true, crew: true, debris: true, ...opts.has }),
    suggestions: () => ({ startHere: null, mission: null }),
    go: (s) => { went.push(s); },
    clear: () => { log.push('clear'); },
    announce: (t) => { said.push(t); },
    release: () => { log.push('release'); },
    avoid: () => [{ x: 1100, y: 8, w: 172, h: 90 }],
    window: () => ({ w: 1280, h: 720 }),
    target: (p) => (p === 'review' || p === 'help' ? (target as unknown as HTMLElement) : null),
    ...(opts.seen ? { seen: opts.seen } : {}),
    ...(opts.markSeen ? { markSeen: opts.markSeen } : {}),
  };
  return { host, went, said, log, target, model, scene };
}

describe('the tour\'s state machine', () => {
  it('steps on and back through every card, moving the camera to each stop, and finishing records it as seen once', async () => {
    const marks: number[] = [];
    const h = fakeHost({ markSeen: async () => { marks.push(1); } });
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    expect(tour.running).toBe(true);
    expect(c.shown.at(-1)).toEqual({ id: 'welcome', index: 0, count: 7 });
    expect(h.went.at(-1)).toEqual({ kind: 'home' });
    tour.back(); // nothing before the first
    expect(c.shown).toHaveLength(1);
    for (let i = 1; i < 7; i++) c.press().next();
    expect(c.shown.map((s) => s.id)).toEqual(['welcome', 'fog', 'drones', 'crew', 'debris', 'clear', 'start']);
    expect(h.went.map((s) => s.kind)).toEqual(['home', 'planet', 'drone', 'crew', 'debris', 'planet', 'planet']);
    c.press().back();
    expect(c.shown.at(-1)).toEqual({ id: 'clear', index: 5, count: 7 });
    expect(h.target.classList.set.has(TARGET_CLASS)).toBe(true); // the review panel, outlined
    c.press().next();
    c.press().next(); // Finish
    expect(tour.running).toBe(false);
    expect(c.card.open).toBe(false);
    expect(h.target.classList.set.has(TARGET_CLASS)).toBe(false);
    expect(h.log).toEqual(['clear', 'release']); // closes what it opened, gives the keyboard back
    expect(h.said.at(-1)).toBe('tour finished');
    await vi.waitFor(() => expect(marks).toEqual([1]));
    tour.start(); // a replay from the help control
    c.press().skip();
    await Promise.resolve();
    expect(marks).toEqual([1]); // recorded once a launch
  });

  it('holds the map out of reach while a card is open, and lets it go before the keyboard goes back to it (Qodo ee4e995e)', () => {
    const h = fakeHost();
    h.host.modal = (on) => { h.log.push(on ? 'modal on' : 'modal off'); };
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    expect(h.log).toEqual(['modal on']);
    c.press().next();
    c.press().next();
    expect(h.log).toEqual(['modal on']); // once, not per card
    c.press().skip();
    expect(h.log).toEqual(['modal on', 'clear', 'modal off', 'release']);
    tour.start();
    expect(h.log.at(-1)).toBe('modal on');
  });

  it('skipping at any card ends it the same way, says the help button replays it, and records it as seen', async () => {
    const marks: number[] = [];
    const h = fakeHost({ markSeen: async () => { marks.push(1); } });
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    c.press().next();
    c.press().skip();
    expect(tour.running).toBe(false);
    expect(c.card.hidden).toBe(1);
    expect(h.said.at(-1)).toBe('tour skipped: the help button replays it');
    await vi.waitFor(() => expect(marks).toEqual([1]));
    c.press().next(); // a stale key after the end does nothing
    expect(c.shown).toHaveLength(2);
  });

  it('tells its host once when its first card opens and once it has ended, finished or skipped (#213: the debrief notice steps aside, then shows)', () => {
    const h = fakeHost();
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    const ends: boolean[] = [];
    let starts = 0;
    h.host.ended = () => { ends.push(tour.running); };
    h.host.started = () => { starts++; };
    tour.start();
    expect(starts).toBe(1);
    c.press().next();
    expect(starts).toBe(1); // once, not per card
    expect(ends).toEqual([]);
    c.press().skip();
    expect(ends).toEqual([false]); // told after it stopped running
    tour.skip(); // not running: nothing to end
    expect(ends).toEqual([false]);
    tour.start();
    for (let i = 1; i < 7; i++) c.press().next();
    expect(ends).toEqual([false]);
    c.press().next(); // Finish
    expect(ends).toEqual([false, false]);
    expect(starts).toBe(2);
  });

  it('replays from the first card, rebuilt for what the scan holds now, even while running', () => {
    const has = { drones: true, crew: true, debris: true };
    const h = fakeHost({ has });
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    c.press().next();
    has.drones = false;
    has.debris = false;
    tour.start();
    expect(c.shown.at(-1)).toEqual({ id: 'welcome', index: 0, count: 5 });
  });

  it('builds its last card from the page as it is when shown: the start-here list the panel draws for the planet in focus (#210)', () => {
    const h = fakeHost();
    let list = false; // the review panel draws its start-here list only once the planet is focused
    h.host.suggestions = () => ({ startHere: list ? { text: 'its heaviest files you haven\'t understood yet, in order' } : null, mission: null });
    const go = h.host.go;
    h.host.go = (s) => { go(s); list = s.kind === 'planet'; };
    const pointed: string[] = [];
    const target = h.host.target;
    h.host.target = (p) => { pointed.push(p); return target(p); };
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start(); // at home: no list on the page yet
    for (let i = 1; i < 7; i++) c.press().next();
    expect(tour.step).toMatchObject({ id: 'start', point: 'start-here' });
    expect(tour.step!.text[0]).toMatch(/^Start with .+: the start-here list in the review panel shows its heaviest files/);
    expect(pointed.at(-1)).toBe('start-here');
  });

  it('a rescan mid-tour rebuilds the cards still to come: planets by dirId, never a stale index, and a stop whose subject went is passed (Qodo 77686829)', async () => {
    const has = { drones: true, crew: true, debris: true };
    const h = fakeHost({ has });
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    c.press().next(); // the fog card, on the planet with the most cloud
    const fogStop = h.went.at(-1)!;
    expect(fogStop.kind).toBe('planet');
    const dirId = (fogStop as { dirId: string }).dirId;
    expect(h.model.planets.some((p) => p.dirId === dirId)).toBe(true);
    c.press().next(); // drones
    // a rescan: the planets come in another order and the drones are gone
    h.scene.model = { ...h.model, planets: [...h.model.planets].reverse() };
    has.drones = false;
    await tour.rescan();
    expect(tour.count).toBe(6);
    expect(c.shown.at(-1)).toMatchObject({ id: 'crew', count: 6 }); // the drone card went: on to the next stop
    for (let i = 0; i < 3; i++) c.press().next();
    expect(tour.step!.id).toBe('start');
    const last = h.went.at(-1)! as { kind: string; dirId?: string };
    expect(last).toEqual({ kind: 'planet', dirId }); // the same planet, wherever the new layout put it
    // a rescan that changes nothing leaves the card as it is
    const shown = c.shown.length;
    await tour.rescan();
    expect(c.shown).toHaveLength(shown);
    // and one with no map left ends the tour
    h.host.scene = () => null;
    await tour.rescan();
    expect(tour.running).toBe(false);
  });

  it('places its card inside the window clear of what the host says to avoid, and moves it only when that changes', () => {
    const h = fakeHost();
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    const first = c.card.at!;
    expect(stillClear(first, { w: 1280, h: 720 }, h.host.avoid())).toBe(true);
    tour.relayout();
    expect(c.card.at).toBe(first); // still clear: not moved
    h.host.avoid = () => [{ ...first }];
    tour.relayout();
    expect(c.card.at).not.toEqual(first);
    expect(stillClear(c.card.at!, { w: 1280, h: 720 }, h.host.avoid())).toBe(true);
  });

  it('keeps pointing at its target when the page rebuilds it under the open card (the review panel re-renders its start-here list once its files load)', () => {
    const h = fakeHost();
    const el = () => ({ classList: { set: new Set<string>(), add(c: string) { this.set.add(c); }, remove(c: string) { this.set.delete(c); } } });
    let now = el();
    h.host.target = (p) => (p === 'review' ? (now as unknown as HTMLElement) : null);
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    while (tour.step?.point !== 'review') c.press().next();
    expect(now.classList.set.has(TARGET_CLASS)).toBe(true);
    const old = now;
    now = el(); // rebuilt: a new element in its place
    tour.relayout(); // the next drawn frame
    expect(now.classList.set.has(TARGET_CLASS)).toBe(true);
    expect(old.classList.set.has(TARGET_CLASS)).toBe(false);
  });

  it('keeps off what the host would rather it didn\'t cover (the info lines, a planet\'s disc) when a spot clear of both exists', () => {
    const h = fakeHost();
    h.host.prefer = () => [{ x: 600, y: 600, w: 80, h: 80 }]; // a disc under the bottom centre
    const c = fakeCard();
    new Tour(h.host, c.make).start();
    expect(c.card.at).toMatchObject({ x: 8, y: 720 - 8 - 180 }); // bottom left, the next spot
  });

  it('starts on its own only when the flag says not seen, after the first drones, crew and debris are in', async () => {
    for (const seen of [true, false]) {
      const h = fakeHost({ seen: async () => seen });
      let ready = false;
      const loaded = (async () => { await Promise.resolve(); ready = true; })();
      h.host.ready = () => loaded; // the same promise until a reload replaces it, as live.ts's
      const c = fakeCard();
      const tour = new Tour(h.host, c.make);
      await tour.autoStart();
      expect(tour.running, String(seen)).toBe(!seen);
      if (!seen) expect(ready).toBe(true);
    }
    const none = new Tour(fakeHost().host, fakeCard().make); // a client with no flag (dev stand-ins, the old tests)
    await none.autoStart();
    expect(none.running).toBe(false);
    const busy = fakeHost({ seen: async () => false }); // the user started exploring while the map's things loaded
    busy.host.idle = () => false;
    const later = new Tour(busy.host, fakeCard().make);
    await later.autoStart();
    expect([later.running, busy.said]).toEqual([false, []]);
    const unwired = fakeHost({ seen: async () => null }); // a server that keeps no flag (501): nothing started, nothing said
    const quiet = new Tour(unwired.host, fakeCard().make);
    await quiet.autoStart();
    expect([quiet.running, unwired.said]).toEqual([false, []]);
  });

  it('waits for the latest map\'s things: a reload while the first ones load means waiting for the new ones too (Qodo 6ea4fbb4)', async () => {
    const has = { drones: false, crew: false, debris: false };
    const h = fakeHost({ seen: async () => false, has });
    let resolveFirst!: () => void, resolveSecond!: () => void;
    const first = new Promise<void>((r) => { resolveFirst = r; });
    const second = new Promise<void>((r) => { resolveSecond = r; });
    let extras: Promise<unknown> = first; // live.ts replaces it on every layout apply
    h.host.ready = () => extras;
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    const started = tour.autoStart();
    await Promise.resolve();
    extras = second; // a reload while the first drones, crew and debris are still out
    resolveFirst();
    await Promise.resolve();
    await Promise.resolve();
    expect(tour.running).toBe(false); // the new map's things aren't in yet
    Object.assign(has, { drones: true, crew: true, debris: true });
    resolveSecond();
    await started;
    expect(c.shown.map((s) => s.id)).toEqual(['welcome']);
    expect(tour.count).toBe(7); // every stop the new scene draws
  });

  it('a replay opened while the automatic start waits cancels it: one tour, never a second after the replay ends (Qodo c6598487)', async () => {
    let answer!: (v: boolean) => void;
    const h = fakeHost({ seen: () => new Promise<boolean>((r) => { answer = r; }) });
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    const started = tour.autoStart();
    tour.start(); // the help button's replay
    c.press().skip();
    answer(false);
    await started;
    expect(tour.running).toBe(false);
    expect(c.shown).toHaveLength(1);
    // and one ended before the flag is read, by finishing it, too
    let answer2!: (v: boolean) => void;
    const h2 = fakeHost({ seen: () => new Promise<boolean>((r) => { answer2 = r; }) });
    let ready!: () => void;
    const loading = new Promise<void>((r) => { ready = r; });
    h2.host.ready = () => loading;
    const c2 = fakeCard();
    const t2 = new Tour(h2.host, c2.make);
    const s2 = t2.autoStart();
    answer2(false);
    await vi.waitFor(() => expect(ready).toBeDefined());
    t2.start();
    for (let i = 0; i < 7; i++) c2.press().next();
    ready();
    await s2;
    expect(t2.running).toBe(false);
    expect(c2.shown.filter((x) => x.id === 'welcome')).toHaveLength(1);
  });

  it('a failed read never starts it and says why once (Rule 6: no nag); a failed write says it may show again', async () => {
    const h = fakeHost({ seen: async () => { throw new Error('GET /api/tour answered 500'); }, markSeen: async () => { throw new Error('disk full'); } });
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    await tour.autoStart();
    expect(tour.running).toBe(false);
    expect(h.said).toEqual(['first-run tour not shown: GET /api/tour answered 500; the help button replays it']);
    tour.start();
    c.press().skip();
    await vi.waitFor(() => expect(h.said.at(-1)).toBe('the tour couldn\'t be recorded as seen (disk full), so it may show again next launch'));
  });

  it('waits for a map: before one is drawn, a replay says so and shows nothing', () => {
    const h = fakeHost({ scene: false });
    const c = fakeCard();
    const tour = new Tour(h.host, c.make);
    tour.start();
    expect(tour.running).toBe(false);
    expect(c.shown).toEqual([]);
    expect(h.said).toEqual(['the tour starts once the map is drawn']);
  });
});

describe('the live host\'s idle check (the real one, not a stub; Qodo b726de6a)', () => {
  /** A page element: shown or hidden, and laid out with a size when shown. */
  class Box {
    hidden = true;
    getBoundingClientRect() { return this.hidden ? { left: 0, top: 0, width: 0, height: 0 } : { left: 8, top: 400, width: 300, height: 200 }; }
    closest() { return null; }
  }
  const page = { 'help-panel': new Box(), tree: new Box(), connections: new Box() } as Record<string, Box & { inert?: boolean }>;
  beforeEach(() => {
    for (const b of Object.values(page)) b.hidden = true;
    vi.stubGlobal('HTMLElement', Box);
    vi.stubGlobal('document', { getElementById: (id: string) => page[id] ?? null, querySelector: () => null });
    vi.stubGlobal('innerWidth', 1280);
    vi.stubGlobal('innerHeight', 720);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  function host(still = true) {
    const view = { model: systemModel(miniLayout), fog: miniFog, selectedDrone: null as string | null, selectedPerson: null as string | null, debris: { selected: null as string | null },
      labels: { canvas: { height: 0, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) } } };
    const h = liveTourHost({
      view: view as unknown as View, client: {}, announce: () => {}, release: () => {}, redraw: () => {}, home: () => {}, focus: () => {}, focusShip: () => false, deselect: () => {},
      drones: { drawn: 0, selectFirst: () => null }, crew: { aboard: false, selectFirst: () => false }, debris: { drawn: 0, selectFirst: () => null },
      ready: async () => {}, still: () => still, hudBottom: () => 0, frame: () => 0, pose: () => PARKED_POSE, focused: () => null,
    });
    return { h, view };
  }

  it('is idle only while the camera is still, nothing is selected, and neither the legend nor the directory view is open', () => {
    expect(host().h.idle!()).toBe(true);
    page['help-panel']!.hidden = false; // the legend, opened from the help button
    expect(host().h.idle!()).toBe(false);
    page['help-panel']!.hidden = true;
    page['tree']!.hidden = false; // the directory view
    expect(host().h.idle!()).toBe(false);
    page['tree']!.hidden = true;
    page['connections']!.hidden = false; // the connections panel (#212), in the directory view's place
    expect(host().h.idle!()).toBe(false);
    page['connections']!.hidden = true;
    expect(host(false).h.idle!()).toBe(false); // the camera moved
    const { h, view } = host();
    view.selectedDrone = 's_0123456789abcd';
    expect(h.idle!()).toBe(false);
  });

  it('closes the review card on a drone, crew or debris step, after focusing, so that step\'s card is the one docked (demo.spec O8)', () => {
    const calls: string[] = [];
    const view = { model: systemModel(miniLayout), fog: miniFog, labels: { canvas: { height: 0, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) } } };
    const h = liveTourHost({
      view: view as unknown as View, client: {}, announce: () => {}, release: () => {}, redraw: () => {}, home: () => calls.push('home'), focus: (i) => calls.push(`focus ${i}`),
      deselect: () => calls.push('deselect'), hideReview: () => calls.push('hide review'), focusShip: () => { calls.push('ship'); return true; },
      drones: { drawn: 1, selectFirst: () => { calls.push('drone'); return view.model.planets[0]!.dirId; } },
      crew: { aboard: true, selectFirst: () => { calls.push('crew'); return true; } },
      debris: { drawn: 1, selectFirst: () => { calls.push('debris'); return 'star'; } },
      ready: async () => {}, still: () => true, hudBottom: () => 0, frame: () => 0, pose: () => PARKED_POSE, focused: () => null,
    });
    h.go({ kind: 'drone' });
    expect(calls).toEqual(['deselect', 'drone', 'focus 0', 'hide review']);
    calls.length = 0;
    h.go({ kind: 'crew' });
    expect(calls).toEqual(['deselect', 'ship', 'crew', 'hide review']); // the crew card focuses the ship (#207)
    calls.length = 0;
    h.go({ kind: 'debris' });
    expect(calls).toEqual(['deselect', 'debris', 'home', 'hide review']);
    calls.length = 0;
    h.go({ kind: 'planet', dirId: view.model.planets[0]!.dirId }); // the fog and "clearing the fog" steps show the review card
    expect(calls).toEqual(['deselect', 'focus 0']);
  });

  it('the crew card focuses the ship (#207), and goes home when none is drawn; either way it opens the first seat\'s card', () => {
    for (const drawn of [true, false]) {
      const calls: string[] = [];
      const view = { model: systemModel(miniLayout), fog: miniFog, selectedDrone: null, selectedPerson: null, debris: { selected: null } };
      const h = liveTourHost({
        view: view as unknown as View, client: {}, announce: () => {}, release: () => {}, redraw: () => {}, home: () => calls.push('home'), focus: () => calls.push('focus'),
        focusShip: () => { calls.push('ship'); return drawn; }, deselect: () => calls.push('deselect'),
        drones: { drawn: 0, selectFirst: () => null }, crew: { aboard: true, selectFirst: () => { calls.push('captain'); return true; } }, debris: { drawn: 0, selectFirst: () => null },
        ready: async () => {}, still: () => true, hudBottom: () => 0, frame: () => 0, pose: () => PARKED_POSE, focused: () => null,
      });
      h.go({ kind: 'crew' });
      expect(calls).toEqual(drawn ? ['deselect', 'ship', 'captain'] : ['deselect', 'ship', 'home', 'captain']);
    }
  });

  it('keeps the card off the connections panel (#212) as off every other panel', () => {
    page['connections']!.hidden = false;
    const { h } = host();
    expect(h.avoid()).toContainEqual({ x: 8, y: 400, w: 300, h: 200 });
    page['connections']!.hidden = true;
    expect(h.avoid()).not.toContainEqual({ x: 8, y: 400, w: 300, h: 200 });
  });

  it('makes the map inert while a card is open, so a click or a key never reaches it, and gives back what it had (Qodo ee4e995e)', () => {
    const stage = Object.assign(new Box(), { inert: false });
    page['stage'] = stage;
    const { h } = host();
    h.modal!(true);
    expect(stage.inert).toBe(true);
    h.modal!(false);
    expect(stage.inert).toBe(false);
    stage.inert = true; // already inert (the demo's title screen): left so
    h.modal!(true);
    h.modal!(false);
    expect(stage.inert).toBe(true);
    delete page['stage'];
  });

  it('so an automatic start waiting on the flag doesn\'t open over the legend', async () => {
    const { h } = host();
    h.seen = async () => false;
    page['help-panel']!.hidden = false;
    const c = fakeCard();
    const tour = new Tour(h, c.make);
    await tour.autoStart();
    expect([tour.running, c.shown]).toEqual([false, []]);
    page['help-panel']!.hidden = true; // closed: the next launch's start goes ahead
    await tour.autoStart();
    expect(tour.running).toBe(true);
  });
});

// ---- the card's DOM, against a small fake document ----

/** Just enough of an element for the card: children, text, data, attributes, listeners and focus. */
class El {
  children: El[] = [];
  parent: El | null = null;
  textContent = '';
  className = '';
  id = '';
  type = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly listeners = new Map<string, ((e: unknown) => void)[]>();
  readonly classList = { add: (c: string) => { this.className = `${this.className} ${c}`.trim(); }, contains: (c: string) => this.className.split(' ').includes(c), remove: () => {} };
  width = 0;
  height = 0;
  constructor(readonly tag: string) {}
  append(...c: El[]) { for (const x of c) { x.parent = this; this.children.push(x); } }
  prepend(...c: El[]) { for (const x of c) x.parent = this; this.children.unshift(...c); }
  replaceChildren(...c: El[]) { this.children = []; this.append(...c); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  addEventListener(type: string, fn: (e: unknown) => void) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
  dispatch(type: string, e: object) { for (const fn of this.listeners.get(type) ?? []) fn(e); }
  click() { if (!this.disabled) this.dispatch('click', {}); }
  focus() { doc.activeElement = this; }
  contains(n: unknown): boolean { return n === this || this.children.some((c) => c.contains(n)); }
  closest(): El | null { return null; }
  all(): El[] { return [this, ...this.children.flatMap((c) => c.all())]; }
  querySelectorAll(sel: string): El[] {
    const rest = this.all().slice(1);
    if (sel === 'button') return rest.filter((e) => e.tag === 'button');
    if (sel === '.bitmap-host') return rest.filter((e) => e.classList.contains('bitmap-host'));
    if (sel === ':scope > .sr') return this.children.filter((e) => e.classList.contains('sr'));
    if (sel === ':scope > canvas.bitmap') return this.children.filter((e) => e.tag === 'canvas');
    const key = /^\[data-key="(.+)"\]$/.exec(sel)?.[1];
    if (key) return rest.filter((e) => e.dataset['key'] === key);
    throw new Error(`fake querySelectorAll: ${sel}`);
  }
  querySelector(sel: string): El | null { return this.querySelectorAll(sel)[0] ?? null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 360, height: 180 }; }
  getContext() { return null; } // no 2D context: the bitmap text is left blank, its DOM name stays
}
const doc = { activeElement: null as El | null, body: new El('body') };
const root = new El('section');
const keydown = (key: string, shiftKey = false) => {
  const e = { key, shiftKey, altKey: false, ctrlKey: false, metaKey: false, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() {} };
  root.dispatch('keydown', e);
  return e.prevented;
};

describe('the card\'s DOM', () => {
  beforeEach(() => {
    root.replaceChildren();
    root.hidden = true;
    root.listeners.clear();
    doc.activeElement = null;
    vi.stubGlobal('document', { get activeElement() { return doc.activeElement; }, body: doc.body, createElement: (t: string) => new El(t), getElementById: (id: string) => (id === 'tour' ? root : null) });
    vi.stubGlobal('HTMLElement', El);
    vi.stubGlobal('devicePixelRatio', 1);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  const step = tourSteps(facts())[1]!;
  function card() {
    const pressed: string[] = [];
    const c = new TourCard({ next: () => pressed.push('next'), back: () => pressed.push('back'), skip: () => pressed.push('skip') });
    return { c, pressed };
  }
  const keyed = (k: string) => (root.querySelector(`[data-key="${k}"]`) as El);

  it('shows the step as a dialog\'s words (text only through textContent), takes the keyboard on Next, and gives it back on close', () => {
    const map = new El('canvas');
    doc.activeElement = map;
    const { c } = card();
    c.show(step, 1, 7);
    expect(root.hidden).toBe(false);
    expect(doc.activeElement).toBe(keyed('next'));
    const text = root.all().filter((e) => e.tag === 'p' && e.parent?.id === 'tour-text').map((e) => e.textContent);
    expect(text).toEqual(step.text);
    expect(root.all().find((e) => e.id === 'tour-title')).toBeDefined();
    expect(root.all().some((e) => e.className === 'tour-logo')).toBe(false); // only the welcome card has the logo's hook
    expect(root.all().filter((e) => e.tag === 'button').map((b) => b.dataset['key'])).toEqual(['skip', 'back', 'next']);
    c.hide(() => { throw new Error('the map was still there'); });
    expect(root.hidden).toBe(true);
    expect(doc.activeElement).toBe(map);
  });

  it('titles the welcome card in plain DOM text under an empty logo hook: no wordmark drawn', () => {
    const { c } = card();
    c.show(tourSteps(facts())[0]!, 0, 7);
    const kids = root.children;
    const logo = kids.findIndex((e) => e.className === 'tour-logo');
    const title = kids.findIndex((e) => e.id === 'tour-title');
    expect([logo, title]).toEqual([1, 2]);
    expect(kids[logo]!.children).toEqual([]);
    expect(kids[title]!.textContent).toBe('welcome aboard, captain');
    expect(kids[title]!.classList.contains('bitmap-host')).toBe(false);
    expect(root.all().some((e) => /commet/i.test(e.dataset['text'] ?? ''))).toBe(false);
  });

  it('teaches the glyphs in three tiles after its one line, and Next is the one filled button (map chrome C)', () => {
    const { c } = card();
    c.show(tourSteps(facts())[0]!, 0, 7);
    const tiles = root.all().find((e) => e.className === 'tiles')!;
    expect(tiles.parent?.id).toBe('tour-text'); // inside the dialog's description, so it's said
    expect(tiles.children.map((li) => li.all().find((e) => e.classList.contains('bitmap-host'))?.dataset['text'])).toEqual(['folder = planet', 'test = moon', 'unread = cloud']);
    expect(tiles.children.map((li) => li.children[0]!.tag)).toEqual(['canvas', 'canvas', 'canvas']); // the legend's own pictures
    expect(root.all().filter((e) => e.tag === 'button' && e.classList.contains('filled')).map((b) => b.dataset['key'])).toEqual(['next']);
    expect(keyed('next').dataset['text']).toBe('next >');
    expect(keyed('next').children[0]!.textContent).toBe('Next step');
  });

  it('traps Tab in its buttons, Escape skips, arrows step, and Back is off on the first card', () => {
    const { c, pressed } = card();
    c.show(tourSteps(facts())[0]!, 0, 7);
    expect(keyed('back').disabled).toBe(true);
    expect(doc.activeElement).toBe(keyed('next'));
    expect(keydown('Tab')).toBe(true);
    expect(doc.activeElement).toBe(keyed('skip')); // round from the last enabled button to the first; Back is skipped
    expect(keydown('Tab', true)).toBe(true);
    expect(doc.activeElement).toBe(keyed('next'));
    keydown('ArrowRight');
    keydown('ArrowLeft');
    keydown('Escape');
    expect(pressed).toEqual(['next', 'back', 'skip']);
    expect(keydown('Enter')).toBe(false); // the focused button's own
    keyed('next').click();
    keyed('skip').click();
    expect(pressed).toEqual(['next', 'back', 'skip', 'next', 'skip']);
  });

  it('says Finish on the last card, and hands the keyboard to the map when what had it is gone', () => {
    const gone = new El('button');
    gone.isConnected = false;
    doc.activeElement = gone;
    const { c } = card();
    c.show(tourSteps(facts()).at(-1)!, 6, 7);
    expect(keyed('next').dataset['text']).toBe('finish');
    expect(keyed('next').children[0]!.textContent).toBe('Finish the tour'); // its name, beside the filled bitmap (map chrome C)
    let released = 0;
    c.hide(() => { released++; });
    expect(released).toBe(1);
  });

  it('takes the keyboard back when a click lands on nothing focusable (the inert map), not when it goes to another control', async () => {
    const { c } = card();
    c.show(step, 1, 7);
    const next = keyed('next');
    doc.activeElement = doc.body; // a click on the map: nothing there takes focus
    root.dispatch('focusout', { relatedTarget: null });
    await Promise.resolve();
    expect(doc.activeElement).toBe(next);
    const hudButton = new El('button');
    doc.activeElement = hudButton; // a click on a HUD control: it keeps it
    root.dispatch('focusout', { relatedTarget: hudButton });
    await Promise.resolve();
    expect(doc.activeElement).toBe(hudButton);
  });

  it('leaves the keyboard where the user put it when they clicked away before it closed', () => {
    const { c } = card();
    c.show(step, 1, 7);
    const map = new El('canvas');
    doc.activeElement = map; // a click on the map
    c.hide(() => { throw new Error('not taken back'); });
    expect(doc.activeElement).toBe(map);
  });
});
