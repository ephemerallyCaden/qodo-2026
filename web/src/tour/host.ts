// The tour's view of live mode (onboarding O4, O5): what runLive hands it, wired to the camera, the panels and
// the data client, so live.ts only builds it. The things a card can point at are found in the page, so the
// start-here list (#210) and the daily mission (#205) light up when they land: any element marked
// `data-tour="start-here"` or `data-tour="mission"` (its `data-tour-text` saying what it suggests).
import type { OrbitPose } from '../camera/pose.js';
import type { DataClient } from '../data/client.js';
import { discBoxes } from '../drones/dock.js';
import type { View } from '../view.js';
import type { Box } from './place.js';
import type { Point, Stop, Suggestion } from './steps.js';
import type { TourHost } from './tour.js';

export interface LiveTourDeps {
  view: View;
  client: Pick<DataClient, 'tour' | 'tourSeen'>;
  announce(text: string): void;
  release(): void;
  redraw(): void;
  /** The start pose, in free flight (live mode's Home). */
  home(): void;
  /** Focuses planet i, as a click on it does. */
  focus(i: number): void;
  /** Focuses the crew's ship, as a click on its hull does (#207); false with nobody aboard. */
  focusShip(): boolean;
  /** Closes the drone, crew and debris panels. */
  deselect(): void;
  /**
   * Closes the review card without moving keyboard focus: a step that opens a drone's, the crew's or a piece's panel
   * shows that card alone, so the tour's card has room beside it (demo.spec O8 at 1280×720).
   */
  hideReview?(): void;
  drones: { readonly drawn: number; selectFirst(): string | null };
  crew: { readonly aboard: boolean; selectFirst(): boolean };
  debris: { readonly drawn: number; selectFirst(): string | null };
  /** Settles once the first map's drones, crew and debris are in. */
  ready(): Promise<unknown>;
  /** The camera is still where the first map put it: not moved, not focused. */
  still(): boolean;
  /** The HUD's bottom edge (Hud.bottom(): its controls and count lines), the frame drawn, the camera and the focused planet. */
  hudBottom(): number;
  frame(): number;
  pose(): OrbitPose;
  focused(): number | null;
  /** Told once the tour ends (#213: a debrief notice held while a card was open shows then). */
  ended?(): void;
  /** Told when its first card opens (#213: a debrief notice on show steps aside). */
  started?(): void;
}

/** The elements the card stays clear of: the HUD's controls, its corner block, chips and keys (map chrome C), every panel and the demo's badge. */
export const AVOID = ['hud', 'uncharted', 'counts', 'keys-corner', 'keys-panel', 'panel', 'drone-panel', 'crew-panel', 'debris-panel', 'tree', 'connections', 'help-panel', 'demo-badge'] as const;

/** An element's box when it's shown and laid out, else null. */
function shownBox(e: Element | null): Box | null {
  if (!(e instanceof HTMLElement) || e.hidden || e.closest('[hidden]')) return null;
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
}

const marked = (kind: 'start-here' | 'mission'): HTMLElement | null => {
  const e = document.querySelector<HTMLElement>(`[data-tour="${kind}"]`);
  return e && shownBox(e) ? e : null;
};

const suggestion = (kind: 'start-here' | 'mission'): Suggestion | null => {
  const e = marked(kind);
  return e ? { text: e.dataset['tourText'] ?? (kind === 'start-here' ? 'its heaviest files you haven\'t understood yet, in order' : 'it is beside the map') } : null;
};

export function liveTourHost(d: LiveTourDeps): TourHost {
  /** Focuses the planet `home` names, or goes home for the star (or a body not on this map). */
  const toHome = (home: string | null) => {
    const i = home === null || home === 'star' ? -1 : d.view.model?.planets.findIndex((p) => p.dirId === home) ?? -1;
    if (i < 0) d.home();
    else d.focus(i);
  };
  const client = d.client;
  /** What the map's own inert was before the tour held it (the demo's title screen sets it too). */
  let wasInert = false;
  return {
    scene: () => (d.view.model ? { model: d.view.model, fog: d.view.fog } : null),
    has: () => ({ drones: d.drones.drawn > 0, crew: d.crew.aboard, debris: d.debris.drawn > 0 }),
    suggestions: () => ({ startHere: suggestion('start-here'), mission: suggestion('mission') }),
    go(stop: Stop) {
      d.deselect();
      if (stop.kind === 'home') { if (!d.still()) d.home(); } // already there: nothing to move, nothing to say over the status line
      else if (stop.kind === 'planet') toHome(stop.dirId); // gone from the map drawn: Home
      else if (stop.kind === 'drone') toHome(d.drones.selectFirst());
      else if (stop.kind === 'crew') { if (!d.focusShip()) d.home(); d.crew.selectFirst(); } // the ship in focus, as its hull's click frames it; Home without one
      else if (stop.kind === 'debris') toHome(d.debris.selectFirst());
      // focusing the thing's planet opened its review card: the step's own card is the one docked
      if (stop.kind === 'drone' || stop.kind === 'crew' || stop.kind === 'debris') d.hideReview?.();
      d.redraw();
    },
    clear: () => d.deselect(),
    announce: (t) => d.announce(t),
    release: () => d.release(),
    avoid: () => AVOID.flatMap((id) => shownBox(document.getElementById(id)) ?? []),
    // rather not over the HUD's band and the info lines under it (top left), nor a planet's disc (the panels' docks do the same, #198)
    prefer: () => {
      const m = d.view.model, canvas = d.view.labels.canvas, c = canvas.getBoundingClientRect();
      if (!m || c.height === 0 || canvas.height === 0) return [];
      const info = c.top + (d.view.infoEnd(d.focused()) * c.height) / canvas.height;
      return [{ x: 0, y: 0, w: innerWidth, h: Math.max(d.hudBottom(), info) }, ...discBoxes(m, d.frame(), d.pose(), { x: c.left, y: c.top, w: c.width, h: c.height })];
    },
    window: () => ({ w: innerWidth, h: innerHeight }),
    target(point: Point) {
      if (point === 'start-here' || point === 'mission') return marked(point);
      const e = document.getElementById(point === 'review' ? 'panel' : 'help-toggle');
      return shownBox(e) ? e : null;
    },
    ...(client.tour ? { seen: async () => (await client.tour!())?.seen ?? null } : {}),
    ...(client.tourSeen ? { markSeen: async () => { await client.tourSeen!(); } } : {}),
    ready: () => d.ready(),
    // the map (#stage: the view and label canvases) takes no click or key while a card is open
    modal(on: boolean) {
      const stage = document.getElementById('stage');
      if (!stage) return;
      if (on) { wasInert = stage.inert; stage.inert = true; } else stage.inert = wasInert;
    },
    ended: () => d.ended?.(),
    started: () => d.started?.(),
    // the user is exploring once the camera moved, something is selected, or the legend, the directory view or the
    // connections panel (#212) is open
    idle: () => d.still() && d.view.selectedDrone === null && d.view.selectedPerson === null && d.view.debris.selected === null
      && !['help-panel', 'tree', 'connections'].some((id) => shownBox(document.getElementById(id))),
  };
}
