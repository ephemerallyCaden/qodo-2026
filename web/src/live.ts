// Live mode: data from the local server (or a dev fixture), the animation loop, free-flight input,
// planet focus, the HUD and live updates. Reduced motion freezes the frame, draws only on input and
// cuts instead of gliding (AC7).
import type { FogView } from '../../src/core/contract/fog.js';
import { liveBeacons } from './beacons/live.js';
import { liveChain } from './chain/live.js';
import { liveCoChange } from './cochange/live.js';
import { PARKED_POSE, type OrbitPose } from './camera/pose.js';
import { liveConnections } from './connections/live.js';
import { FreeFlightRig, GLIDE_MS } from './camera/rig.js';
import { followCameraSpeed } from './settings/camera.js';
import { ViewError, type DataClient } from './data/client.js';
import { liveCrew } from './crew/live.js';
import { liveDebris } from './debris/live.js';
import { liveDrones } from './drones/live.js';
import type { LiveFeature, LiveHost } from './features.js';
import { coveredBy } from './labels/overlay.js';
import { onLabelFont } from './labels/provider.js';
import { onPixelHeight, pixelHeightNow } from './settings/pixels.js';
import { mapText, onMapText } from './settings/reader.js';
import { startLoop } from './loop.js';
import { planetLines } from './model/describe.js';
import { fileAtCell } from './model/highlight.js';
import { FPS } from './model/motion.js';
import { surfaceDirection } from './model/system.js';
import { noFlashes, pauseAnimation, reduceMotion, textPx, textSize } from './settings/a11y.js';
import { liveTour } from './tour/live.js';
import { startPlace, startText, type Place } from './tree/model.js';
import { byId } from './ui/dom.js';
import type { Hud } from './ui/hud.js';
import { Input } from './ui/input.js';
import { startHover } from './ui/hover.js';
import { liveTerritory } from './territory/live.js';
import type { Legend } from './ui/legend.js';
import { clickOnly } from './settings/click-bar.js';
import { artefacts } from './settings/artefacts.js';
import { CardResize } from './ui/card-resize.js';
import { Panel } from './ui/panel.js';
import type { CornerHud } from './ui/corner-hud.js';
import { nextFile, nextText } from './ui/next-file.js';
import { liveDrill } from './drill/live.js';
import { liveMission } from './mission/live.js';
import type { View } from './view.js';
import type { DirId } from '../../src/core/snapshot/types.js';

const REDUCE = '(prefers-reduced-motion: reduce)';
/** A focus glide in loop frames: a settlement is turned to where it will be when the glide ends (#209). */
const GLIDE_FRAMES = Math.round((GLIDE_MS * FPS) / 1000);

const describeError = (e: unknown): ViewError =>
  e instanceof ViewError ? e : new ViewError('The view hit an internal error.', [e instanceof Error ? e.message : String(e)]);
const short = (head: string) => head.slice(0, 7);
const files = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`;

/** A fog fetch's outcome: it never rejects, so a fetch running beside the layout's is never unhandled. */
type Fetched = { fog: FogView } | { error: unknown };

/**
 * The fog to keep over a layout of `head` (#64): the fetched one when it's of that scan, else the
 * one the view had when it is, else none, so one scan's fog is never applied over another's
 * layout (a scan can land between the layout and fog fetches). A refused or failed fog is said in
 * the HUD status line, not fatal (Rule 1: never silent), and `held` stays set until a fog of the
 * drawn layout is applied again, which is said too. The next fog event fetches again.
 */
function pairFog(head: string, got: Fetched, had: FogView | null, held: boolean): { fog: FogView | null; notice: string | null; held: boolean } {
  if ('fog' in got && got.fog.head === head) return { fog: got.fog, notice: held ? `fog view updated (${short(head)})` : null, held: false };
  const notice = 'fog' in got
    ? `fog not applied: the fog is of ${short(got.fog.head)} but the layout of ${short(head)} (different scans); waiting for the next update`
    : `fog view unavailable: ${describeError(got.error).message}`;
  return { fog: had?.head === head ? had : null, notice, held: true };
}

/**
 * `help`: the legend behind the help control (onboarding O6), when the page builds its own (the demo's). `chrome`: map
 * chrome C's corner HUD (ui/corner-hud.ts), when the page has one: its fog count and "review next file", and the chips.
 * `cardWidth`: the side card's width handle (ui/card-resize.ts, follow-up D), on the pages that draw the cards.
 */
export interface LiveOptions { help?: Legend; chrome?: CornerHud; cardWidth?: boolean }

export async function runLive(view: View, hud: Hud, client: DataClient, opts: LiveOptions = {}): Promise<void> {
  const media = matchMedia(REDUCE);
  // S8 (accessibility settings): a reduce-motion choice wins over the system's setting; none follows it.
  let reduced = reduceMotion.get() ?? media.matches;
  /** S8: "pause all animation" holds every layer still, as reduced motion does, but the camera still glides. */
  let still = pauseAnimation.get();
  /** The loop's clock holds still: reduced motion or pause. */
  const frozen = () => reduced || still;
  let pixelHeight = pixelHeightNow(); // the settings' pixel size, which the reader may have set before Play (the demo)
  let focus: number | null = null;
  /** #207: the crew's ship is focused (with `focus` null): Esc, Home, ]/[ and a planet's focus leave it, as they leave a planet. */
  let shipFocused = false;
  /** The focused planet's dirId: what survives a reload, whenever the user changed focus. */
  let focusId: string | null = null;
  let dirty = true;
  let lastFrame = -1;
  let frame = 0;
  let loaded = false;
  /** Whether the start pose was framed on planets (false: on a star alone). */
  let framedPlanets = false;
  /** The drawn layout's head: the only head a fog may be applied at (#64). */
  let drawnHead: string | null = null;
  /** A fog was refused or failed and the HUD said so (pairFog). */
  let fogHeld = false;
  /** #95: what the HUD says while the server's own rescans fail; null once one works again. */
  let rescanFailed: string | null = null;
  const rig = new FreeFlightRig(PARKED_POSE); // replaced by the start pose once a layout loads
  followCameraSpeed(rig); // T1: the reader's camera and mouse speed
  /**
   * The start pose the camera was last put at (first load, Home), while the user hasn't moved it since: a crew
   * that arrives or changes then reframes it, so Home's framing includes the ship (#207). Null once moved.
   */
  let atHome: OrbitPose | null = null;
  /** The camera to the start pose at the frame shown, the crew's ship framed too (View.homePose). */
  const goHome = () => {
    const p = view.homePose(shown());
    if (!p) return;
    atHome = p;
    rig.reset(p);
  };
  /** Whether the camera is still where Home put it: not moved, focused or moving since. */
  const stillAtHome = () => atHome !== null && rig.pose() === atHome && !rig.focused() && !rig.moving();
  const release = () => view.pass.canvas.focus({ preventScroll: true });
  /** The last layout load's drones, crew and debris (each feature's `refresh`), settled: what the first-run tour waits for. */
  let extras: Promise<unknown> = Promise.resolve();
  const chrome = opts.chrome;
  // What each feature's view wiring may use (features.ts). Every method reads this function's state when it's called.
  const host: LiveHost = {
    view, client, hud,
    announce: (t) => hud.announce(t),
    release,
    redraw: () => redraw(),
    head: () => drawnHead,
    update: (kind) => update(kind),
    frame: () => shown(),
    pose: () => rig.pose(),
    focus: () => focus,
    setFocus: (i) => setFocus(i),
    focusShip: () => { if (!view.shipTarget(shown())) return false; setFocus(null, null, true); return true; },
    goHome: () => goHome(),
    stillAtHome,
    deselect: () => deselect(),
    extras: () => extras,
    hudBottom: () => hud.bottom(),
    // the review panel, the directory view, the connections and the corner HUD (map chrome C)
    others: () => [byId('panel'), byId('tree'), byId('connections'), ...(chrome?.elements ?? [])],
    openPlace: (place, said) => openPlace(place, said),
    fileFocus: (id) => fileFocus(id),
    summarise: () => summarise(),
  };
  // #75: review and chart the focused planet's unseen files (the star's in free flight).
  const panel = new Panel({ client, fogTicket: () => view.fogTicket(), applyFog: (f, t) => view.applyFog(f, t),
    announce: (t) => hud.announce(t), release: () => view.pass.canvas.focus({ preventScroll: true }),
    beaconTicket: () => beacons.beacons.ticket(), applyBeacons: (b, t) => beacons.beacons.apply(b, drawnHead, t), // #79: a note left with a chart
    focusFile: (id) => {
      const was = reviewed;
      reviewed = id;
      bottomLeft.reviewing(id); // #211: the open diff's constellation
      if (id !== null || view.highlight === was) lightFile(id, true); // file-highlight: closing the diff clears only its own light
    },
    openStart: (f, home) => { const place = startPlace(view.model, f.fileId, home); openPlace(place, startText(f, place, view.model)); }, // #210
    connections: (f) => bottomLeft.open({ fileId: f.fileId, path: f.path, home: null }, false), // #212
    startMission: (home, file) => void mission.start(home, file), // #203: a quiz on the body's top file, or on the open diff's
    startChain: (f) => chain.start(f), // #204: a call chain from the open diff's file
    startDrill: () => void drill.start(), // #206: where the chain panel sits, one at a time
    covered: () => mission.open || drill.open || chain.open || crowdedOut() }); // they stand in its place: nothing opens or reads behind them
  // Follow-up D: the side card's width handle; a new width redraws the map so its labels clear the card again (#198).
  const resize = opts.cardWidth ? new CardResize({ changed: () => redraw(), crowdedOut: () => bottomLeft.connections.close(false) }) : null;
  /** No room for the side card beside the connections panel, which is open: the card has stepped aside (card.css). */
  const crowdedOut = () => resize?.crowded === true && !byId('connections').hidden;
  /** file-highlight: the open diff's file, whose light closing the diff clears. */
  let reviewed: string | null = null;
  const fileFocus = (id: string | null) => { view.focusFile = id; view.focusSince = shown(); summarise(); redraw(); };
  /**
   * file-highlight: lights file `id`'s own area on its planet (null: none), drawn while that planet is in focus.
   * `turn`: also turns the focused planet so the area faces the camera once the glide ends, as setFocus does.
   */
  const lightFile = (id: string | null, turn = false) => {
    view.highlight = id;
    const p = focus === null ? undefined : view.model?.planets[focus];
    const cell = id === null ? undefined : p?.surface.settlements.find((s) => s.fileId === id)?.cell;
    const target = turn && p && cell !== undefined ? view.focusTarget(focus!, shown()) : null;
    if (target) rig.focus(target, reduced, surfaceDirection(p!, cell!, shown() + (frozen() ? 0 : GLIDE_FRAMES)));
    redraw();
  };

  /** Something changed that needs a redraw: mark it and wake the loop. */
  const redraw = () => { dirty = true; loop.wake(); };
  const fit = () => {
    const dpr = devicePixelRatio || 1;
    view.resize(pixelHeight, innerWidth, innerHeight, dpr);
    const ui = textPx(view.labels.px); // S5: the UI's bitmap text at the reader's text size, in whole device px
    hud.scale(ui, dpr);
    panel.scale(ui, dpr);
    for (const f of features) f.scale?.(ui, dpr); // the directory view, the help legend and the tour (O6, O7)
    chrome?.scale(ui, dpr);
    redraw();
  };

  // The frame drawn. Under reduced motion the loop's clock holds still, so this freezes on the frame where
  // it was switched on (frame 0 when it is on from the start) and resumes from there: switching it never
  // moves the planets (Qodo d094226d). The render hook draws frame 0 for reducedMotion (hook.ts).
  const shown = () => frame;
  /** The screen-reader summary: what the canvas shows, the focus's co-change links and the flags included (#211). */
  const summarise = () => {
    const m = view.model;
    if (m) hud.summary([...(shipFocused ? [`focused ${crew.crew.shipText}`] : []), mapText(m, focus, view.fog, view.beacons, view.coChangeLines(focus))].join('. ')); // T2: in full or brief
  };
  onMapText(() => summarise());
  const say = () => {
    const m = view.model;
    const p = focus === null ? null : m?.planets[focus];
    hud.announce(p ? `focused ${planetLines(p, view.fog).join(', ')}` : shipFocused ? `focused ${crew.crew.shipText}` : 'free flight');
    summarise();
  };
  /** Focuses planet i (null: free flight, or the crew's ship with `ship`, #207); `cell`, one of its surface cells, is turned to the camera, where it is once the glide ends (#209). */
  const setFocus = (i: number | null, cell: number | null = null, ship = false) => {
    focus = i;
    view.highlight = null; // file-highlight: a new focus clears the lit file; openPlace lights its own after this
    const aim = ship && i === null ? view.shipTarget(shown()) : null; // #207: the ship is framed as a planet is
    shipFocused = aim !== null;
    view.focusSince = shown(); // #211: the constellation draws in from here
    focusId = i === null ? null : view.model?.planets[i]?.dirId ?? null;
    const p = i === null ? undefined : view.model?.planets[i];
    const facing = p && cell !== null ? surfaceDirection(p, cell, shown() + (frozen() ? 0 : GLIDE_FRAMES)) : undefined;
    rig.focus(i === null ? aim?.sphere ?? null : view.focusTarget(i, shown()), reduced, facing ?? aim?.facing);
    panel.select(focusId as DirId | null, i === null ? null : view.model?.planets[i]?.path ?? null);
    say();
    for (const f of features) f.focusChanged?.(); // #206: the drill's planet step answers with the body in focus
    dirty = true;
  };

  // Each feature's view wiring, in the order its hooks run (features.ts). The ones others use are named first.
  // #80, #213: the debrief, and what its notice waits out (a mission, the legend, a tour card); and the drone card's
  // REVIEW ITS FILES (#440): focus the file's planet, then open the review card on its diff
  const drones = liveDrones(host, {
    debrief: (t) => mission.startTarget(t), missionOpen: () => mission.open || drill.open || chain.open, helpOpen: () => tour.help.isOpen, tourOpen: () => tour.tour.running,
    review: (f) => {
      const home = (view.model?.planets.find((p) => f.path.startsWith(`${p.path}/`))?.dirId ?? null) as DirId | null;
      const place = startPlace(view.model, f.fileId, home);
      openPlace(place, `reviewing ${f.path}`);
      closeCards();
      panel.show(f.fileId, f.path);
    } });
  const crew = liveCrew(host); // #207
  const debris = liveDebris(host); // R13
  const beacons = liveBeacons(host); // #79
  const bottomLeft = liveConnections(host, (f) => chain.pickFile(f.id)); // #209, #212: the directory view and the connections panel
  const cochange = liveCoChange(host, () => bottomLeft.connections.refresh(false)); // #211
  const tour = liveTour(host, { drones: drones.drones, crew: crew.crew, debris: debris.debris, hideReview: () => panel.hide() }, opts.help, drones.notice); // O4–O7
  // #311: the mission, drill and call-chain panels share one place, so starting one (from any of its start paths, the
  // debrief's included) closes the others. Closing for a switch moves no focus (the new panel's Escape goes back to the
  // control that started it), clears nothing, and leaves the debrief notice held: the place isn't free.
  const oneAtATime = (keep: unknown) => { for (const p of [mission, drill, chain]) if (p !== keep) p.close(false); };
  const mission = liveMission(host, () => oneAtATime(mission), drones.notice); // #203, #205, #213
  const drill = liveDrill(host, () => oneAtATime(drill), drones.notice); // #206
  const chain = liveChain(host, () => oneAtATime(chain), drones.notice); // #204
  // fu-territory: a click on the focused planet opens the file whose territory it hit, its review card on its diff and its
  // light, as the drones' "review its files" does. Not while a mission, drill or chain card is open: the click is the
  // planet's then (a drill's planet step, a chain's hop), and the card stays (bar-raiser #440).
  const territory = liveTerritory(host, (id, path) => {
    const home = (focus === null ? null : view.model?.planets[focus]?.dirId ?? null) as DirId | null;
    openPlace(startPlace(view.model, id, home), path === null ? 'opened a file on this planet' : `reviewing ${path}`);
    closeCards();
    panel.show(id, path);
  }, () => mission.open || drill.open || chain.open);
  const features: readonly LiveFeature[] = [drones, crew, debris, beacons, cochange, bottomLeft, tour, mission, drill, chain, territory];
  /** Closes every selection's panel (the drones', the crew's and the debris'). */
  const deselect = () => { for (const f of features) f.deselect?.(); };
  /**
   * Before the review card opens on the reader's ask: the mission, drill and chain cards that stand in its place close,
   * so its diff is on screen when read, and so does a connections panel it would crowd out once open (CardResize's
   * closeCrowding; its opening on a focus change closes nothing: ASKED_FOR).
   */
  const closeCards = () => { mission.close(); drill.close(); chain.close(); resize?.closeCrowding(); };
  // Map chrome C: "review next file" focuses the next file's body and opens its diff in the review panel (next-file.ts);
  // the count opens the panel on the body in view; a chip opens the first drone's, crew member's or piece's panel.
  chrome?.wire({
    next: () => {
      const n = nextFile(view.fog, view.model, focusId);
      if (!n) { hud.announce('nothing to review next: every file is understood, or the fog view isn\'t loaded'); return; }
      openPlace(startPlace(view.model, n.fileId, n.home), nextText(n, view.model));
      closeCards();
      panel.show(n.fileId);
    },
    review: () => { closeCards(); panel.show(); },
    counts: () => ({ drones: drones.drones.drawn, crew: crew.crew.count, debris: debris.debris.drawn }),
    pick: (k) => { deselect(); if (k === 'drones') drones.drones.selectFirst(); else if (k === 'crew') crew.crew.selectFirst(); else debris.debris.selectFirst(); },
  });

  /** What the last applied fog changed, in words; a reload says it again after its own status text overwrites it. */
  let fogChanged = '';
  // Fog (#74): every applied fog redraws and refreshes the text; a front starts on the next frame.
  // What changed is announced, since a front can be on the far side, or not drawn under reduced motion.
  view.onFog = (f) => {
    panel.setFog(f); // the review panel follows every applied fog (#75)
    for (const x of features) x.fogApplied?.(f); // so does the directory view (#209)
    chrome?.setFog(f); // and the corner HUD's count
    const { cleared, refogged } = view.fogChange;
    const notice = view.fogNotice;
    if (cleared || refogged) hud.announce(fogChanged = [cleared ? `charted ${files(cleared)}` : '', refogged ? `${files(refogged)} refogged` : ''].filter(Boolean).join(', '));
    else if (notice && notice !== 'no fog view') hud.announce(`${notice}: every file is drawn uncharted until the next update`); // a fog refused through the panel's path
    summarise();
    redraw();
  };
  // the bodies drawing debris changed (a first piece came, a last one was swept): a camera still at Home follows
  view.onHomeMoved = () => { if (stillAtHome()) { goHome(); redraw(); } };

  /** runLive's own start is done (the first load tried, the event stream followed). */
  let up = false;
  let started = false;
  /** The features' `started` (the first-run tour), once: when the first map is drawn and runLive's start is done (#369). */
  const startOnce = () => {
    if (started || !up || !loaded) return;
    started = true;
    for (const f of features) f.started?.(); // O4, O5: the tour, the first time this repo's view opens
  };

  /**
   * Refetches the map's own things (each feature's `refresh`: the drones, the crew, the debris), then the tour
   * rebuilds its stops once they're in: after every layout load, and on a snapshot of the drawn head (#367). The
   * tour waits for the latest of these (`extras`), so an older refresh never decides its stops.
   */
  const refreshThings = (head: string) => {
    extras = Promise.allSettled(features.flatMap((f) => (f.refresh ? [f.refresh(head)] : [])));
    for (const f of features) f.refreshed?.();
  };

  const fetchFog = (): Promise<Fetched> => client.fog().then((fog) => ({ fog }), (error: unknown) => ({ error }));
  const loadOnce = async () => {
    try {
      const ticket = view.fogTicket(); // taken before the fetch, so a newer fog applied meanwhile wins
      const fog = fetchFog(); // in parallel with the layout
      const layout = await client.layout();
      const paired = pairFog(layout.source.head, await fog, view.fog, fogHeld);
      fogChanged = '';
      await view.load(layout, paired.fog, { ticket });
      drawnHead = layout.source.head;
      fogHeld = paired.held;
      hud.clearError();
      const model = view.model!;
      // Later reloads keep the camera (planets keep their slots, append-only, and the frame count runs
      // on, so nothing jumps), except that a system which started empty, framed on its star, is
      // reframed once planets appear. The start pose turns with the orbits (#60): framed as at frame 0.
      if (!loaded || (!framedPlanets && model.planets.length > 0)) goHome();
      framedPlanets = model.planets.length > 0;
      loaded = true;
      // focusId is read now, after the awaits, so a focus change made during the reload wins
      const kept = focusId === null ? -1 : model.planets.findIndex((p) => p.dirId === focusId);
      if (kept >= 0) {
        // still there: keep the user's framing (zoom, angle) and only follow the planet's centre
        focus = kept;
        panel.select(focusId as DirId, model.planets[kept]!.path);
        const t = view.focusTarget(kept, shown());
        if (t) rig.track(t);
      } else if (focus !== null) setFocus(null);
      for (const f of features) f.layout?.(layout); // #209, #212
      say();
      if (fogChanged) hud.announce(fogChanged); // what the reload's fog changed (a rescan's refogs), not overwritten by say()
      if (paired.notice) hud.announce(paired.notice); // after say(), so the status line keeps it
      if (rescanFailed) hud.announce(rescanFailed); // still true after a reload (#95): the drawn scan is the last good one
      const head = layout.source.head;
      refreshThings(head);
      for (const f of features) f.loaded?.(head);
      redraw();
      startOnce(); // #369: a session whose first load failed starts on its first map
    } catch (e) {
      const err = describeError(e);
      hud.error(err.title, err.detail);
    }
  };
  /** A fog event: the fog, paired with the drawn layout. Before any is drawn, the first load fetches its own. */
  const refreshOnce = async () => {
    if (drawnHead === null) return;
    const ticket = view.fogTicket();
    const paired = pairFog(drawnHead, await fetchFog(), view.fog, fogHeld);
    if (paired.fog !== view.fog) view.applyFog(paired.fog, ticket); // a kept fog isn't applied again
    fogHeld = paired.held;
    if (paired.notice) hud.announce(paired.notice);
  };
  // One update at a time: live events that arrive while one runs collapse into a single run after
  // it, and a layout reload (which fetches its own fog) covers a fog refresh. Run in turn, a fog is
  // always paired with the layout drawn while it was fetched (#64), and an older answer never lands
  // after a newer one (Qodo local r1 03ea87ee, 43250c53).
  let running: Promise<void> | null = null;
  let pending: 'layout' | 'fog' | null = null;
  const update = (kind: 'layout' | 'fog'): Promise<void> => {
    if (pending !== 'layout') pending = kind;
    if (running) return running;
    running = (async () => {
      while (pending !== null) {
        const next = pending;
        pending = null;
        await (next === 'layout' ? loadOnce() : refreshOnce());
      }
      running = null;
    })();
    return running;
  };

  const input = new Input(view.pass.canvas, {
    wake: () => loop.wake(),
    click: (x, y) => {
      if (!loaded) return;
      // #211: an edge arrow focuses the partner it points at (the star's: free flight, where the panel lists the star's files)
      const to = view.arrowAt(x, y);
      if (to !== null) { deselect(); setFocus(to < 0 ? null : to); return; }
      // a drone, a crew member or a piece of debris: one selection at a time
      for (const f of features) {
        if (!f.pick?.(x, y, rig.pose(), shown())) continue;
        for (const g of features) if (g !== f) g.deselect?.();
        return;
      }
      if (view.pickShipAt(x, y, rig.pose(), shown())) { deselect(); setFocus(null, null, true); return; } // #207: the hull, past its portholes
      const i = view.pickAt(x, y, rig.pose(), shown());
      if (i !== null) for (const f of features) f.planetPicked?.(i); // #204: a call chain's hop
      if (i !== null) { deselect(); setFocus(i); }
      else if (view.pickStarAt(x, y, rig.pose(), shown())) {
        // its own card, as the directory view's star rows open it: asked for, so a connections panel it would crowd out
        // closes first (the latest asked for wins); an open mission, drill or chain card stays (#440 review)
        resize?.closeCrowding();
        openPlace({ kind: 'star' }, 'the star: its review card, root files and unmatched tests');
      }
    },
    cycle: (dir) => {
      deselect();
      const n = view.model?.planets.length ?? 0;
      if (n === 0) return;
      setFocus(focus === null ? (dir > 0 ? 0 : n - 1) : (focus + dir + n) % n);
    },
    release: () => { deselect(); setFocus(null); },
    home: () => { deselect(); if (view.model) { goHome(); setFocus(null); } },
  });

  const hover = startHover({ view, drones: drones.drones, crew: crew.crew, debris: debris.debris, ship: (x, y, p, f, r) => (view.pickShipAt(x, y, p, f, r) ? crew.crew.shipText : null), focused: () => focus, territory: territory.territory.hover, pose: () => rig.pose(), frame: () => shown(), loaded: () => loaded, redraw, touring: () => tour.tour.running, wake: () => loop.wake() }); // what a click would pick, on hover

  /**
   * #209: the directory view opened a file or folder. Its planet is focused, turned to the settlement or
   * continent when it has one; a root file, unmatched test or a folder with no planet of its own goes
   * home to the star, whose files the review panel then lists. Then `said` is announced over say()'s line.
   */
  const openPlace = (place: Place, said: string) => {
    const m = view.model;
    if (!loaded || !m) return;
    deselect();
    if (place.kind === 'star' || place.kind === 'moonlet') {
      goHome();
      setFocus(null);
      panel.show(); // the star's panel, closed until asked for (map chrome C)
    } else {
      const i = m.planets.findIndex((p) => p.dirId === place.planet);
      if (i < 0) { hud.announce('not focused: its planet isn\'t on the map drawn now; waiting for the next update'); return; }
      setFocus(i, place.kind === 'settlement' || place.kind === 'continent' ? place.cell : null);
      if (place.kind === 'settlement') lightFile(fileAtCell(m.planets[i]!, place.cell)); // file-highlight
    }
    hud.announce(said);
    redraw();
  };

  const loop = startLoop(({ frame: f, dtMs }) => {
    frame = f;
    if (!loaded) return;
    hover.tick(); // at most one hover probe a frame
    const now = shown();
    let changed = rig.step(input.take(), dtMs);
    if (focus !== null && !rig.focused()) { focus = focusId = null; panel.select(null, null); say(); for (const x of features) x.focusChanged?.(); } // flying away left the focus
    if (shipFocused && !rig.focused()) { shipFocused = false; say(); } // #207: flying away (or Home) left the ship
    const t = focus !== null ? view.focusTarget(focus, now) : shipFocused ? view.shipTarget(now)?.sphere : null; // the ship is followed as a planet is
    if (t) changed = rig.track(t) || changed;
    if (!changed && !dirty && now === lastFrame) return;
    for (const f of features) f.dock?.(now, rig.pose(), focus); // the docked panels, before the labels (#169, #189); then the tour's card (O7)
    view.draw(now, rig.pose(), focus);
    lastFrame = now;
    dirty = false;
  }, () => !frozen() || input.busy() || rig.moving() || dirty, () => !frozen());

  const setReduced = (on: boolean) => {
    reduced = on;
    view.reducedMotion = frozen(); // fog changes snap; a front in progress ends
    if (on) rig.settle(); // a glide already running cuts to its end
    redraw();
  };
  onPixelHeight((h) => { pixelHeight = h; fit(); }); // the settings' pixel size; the pixel pass clamps it
  // T3: click-only mode hides the key hints (the help line), where the page shows one
  const helpLine = view.showHelp;
  view.showHelp = helpLine && !clickOnly.get();
  clickOnly.subscribe((on) => { view.showHelp = helpLine && !on; redraw(); });
  view.reducedMotion = frozen();
  view.noFlashes = noFlashes.get();
  // S8: the accessibility settings' motion controls apply at once.
  reduceMotion.subscribe((on) => setReduced(on ?? media.matches));
  pauseAnimation.subscribe((on) => { still = on; setReduced(reduced); });
  noFlashes.subscribe((on) => { view.noFlashes = on; redraw(); });
  view.artefacts = artefacts.get(); // the planet artefacts (art-direction §9): the demo starts with them on
  artefacts.subscribe((on) => { view.artefacts = on; redraw(); });
  media.addEventListener('change', () => { if (reduceMotion.get() === null) setReduced(media.matches); });
  textSize.subscribe(fit); // S5: the HUD's and panels' bitmap text at the new size
  onLabelFont(redraw); // the map's labels in a new font or size, or once a reading font has loaded
  addEventListener('resize', fit);
  // #169: the review and drone panels are DOM laid over the label canvas, so the note and drone labels
  // move out from under the open ones. A panel that opens, closes or grows (a list that loaded) redraws,
  // which reduced motion's still frame would otherwise not.
  const panels = [byId('panel'), ...features.flatMap((f) => f.panels ?? [])];
  view.covered = () => coveredBy(view.labels.canvas, panels);
  const watch = new ResizeObserver(redraw);
  for (const p of panels) watch.observe(p);
  fit();

  await update('layout');
  let paused = false;
  client.follow((ev) => {
    // #95: the server's own rescan failed (its new data would come as layout and fog events), or works again.
    if (ev.type === 'rescan') {
      rescanFailed = ev.ok ? null : `automatic rescan failed (exit ${ev.exitCode}): showing the last scan; the terminal running \`commet open\` says why`;
      hud.announce(rescanFailed ?? 'automatic rescan works again');
    } else if (ev.type === 'layout' || ev.type === 'fog') {
      // #213: once the new fog is drawn, the open drone panel's debriefed mark follows it
      void update(ev.type).then(() => { if (ev.type === 'fog') for (const f of features) f.fogDrawn?.(); });
      if (ev.type === 'fog') for (const f of features) f.fogEvent?.(drawnHead); // #211: a chart may have dismissed a flag; #205: a pass may have done today's mission
    } else if (ev.type === 'snapshot') {
      if (ev.head === drawnHead) { // a new head's layout event refetches for itself
        refreshThings(ev.head); // #367: a running tour's stops follow what the same scan's refresh brings or takes
        for (const f of features) f.snapshot?.(ev.head);
      }
    } else for (const f of features) f.event?.(ev, drawnHead); // #79: a note left here or by `commet beacon`
  }, (status) => {
    // The server keeps no backlog, so a change made while the stream was down (or before it first
    // connected) would be lost: every (re)connect reloads. A resumed stream is announced once.
    if (status === 'live') {
      // #95: a failure that still stands is sent again on every connect, right after this, so one
      // that was cleared while the stream was down isn't said again (Qodo PR #158 61cc96f7).
      rescanFailed = null;
      void update('layout');
      if (paused) hud.announce('live updates resumed');
      paused = false;
      return;
    }
    paused = true;
    hud.announce(status);
  });
  view.pass.canvas.focus({ preventScroll: true });
  up = true;
  startOnce(); // after a first load that drew its map; else after the first later one that does
}
