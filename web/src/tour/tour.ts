// The first-run tour (onboarding O4, O5, O7): a short, skippable walk through what's on screen, on the real
// scene. Each card moves the camera to its subject (a cut under reduced motion, which the host's focus already
// does) and opens its panel, and the card sits where it covers no control or open panel. It starts on its
// own once per repo, after the first map is drawn, when the server's flag says it hasn't been seen; ending
// it, finished or skipped, sets the flag. The help control replays it. Reading the flag can fail: then it
// isn't started (Rule 6: never a repeated nag) and the status line says why.
import type { FogView } from '../../../src/core/contract/fog.js';
import { ViewError } from '../data/client.js';
import { planetTally, systemTally } from '../model/fog.js';
import type { SystemModel } from '../model/system.js';
import { TourCard, type CardActions, type CardLike } from './card.js';
import { placeCard, stillClear, type Box } from './place.js';
import { tourSteps, type Point, type Stop, type Suggestion, type TourFacts, type TourStep } from './steps.js';

export interface TourHost {
  /** The map drawn and its fog; null before the first one. */
  scene(): { model: SystemModel; fog: FogView | null } | null;
  /** What this scan draws: drones, anyone aboard the ship, debris. */
  has(): { drones: boolean; crew: boolean; debris: boolean };
  /** The start-here list's first suggestion (#210) and today's mission (#205), when the view shows them. */
  suggestions(): { startHere: Suggestion | null; mission: Suggestion | null };
  /** Moves the camera to a stop and opens its panel, closing what the last stop opened. */
  go(stop: Stop): void;
  /** Closes the panels the tour opened (a drone's, a crew member's, a piece's); the camera stays. */
  clear(): void;
  announce(text: string): void;
  /** Hands the keyboard to the map. */
  release(): void;
  /** What the card must not cover: the HUD's controls and every open panel, window CSS px. */
  avoid(): Box[];
  /** What it should rather not cover, when it can help it: the info lines, the planets' discs. */
  prefer?(): Box[];
  /** The window's size, CSS px. */
  window(): { w: number; h: number };
  /** The element a card points at, outlined while it shows; null when the view has none. */
  target(point: Point): HTMLElement | null;
  /** O5: whether this repo's tour was seen; null when the server keeps no such flag. Absent or null: it's never started on its own. */
  seen?(): Promise<boolean | null>;
  /** O5: records that it was. */
  markSeen?(): Promise<void>;
  /**
   * Settles once the drones, crew and debris of the map drawn are in, so `has` says what the scan holds. A
   * reload replaces it (a new promise), so the tour waits until it stops changing.
   */
  ready?(): Promise<unknown>;
  /** Whether the user hasn't started exploring yet: the camera still where the first map put it, nothing selected. */
  idle?(): boolean;
}

/** The class a pointed-at element wears while its card shows (style.css). */
export const TARGET_CLASS = 'tour-target';

/** Reloads an automatic start waits through before it goes ahead with what's drawn. */
const READY_RELOADS = 20;

const describe = (e: unknown) => (e instanceof ViewError ? e.title : e instanceof Error ? e.message : 'something went wrong');

export class Tour {
  private readonly card: CardLike;
  private steps: TourStep[] = [];
  private index = -1;
  /** The flag was written this launch (or is being): never twice. */
  private marked = false;
  /** Bumped by every start and end: an automatic start still waiting when one happens is dropped (Qodo c6598487). */
  private epoch = 0;
  private pointed: HTMLElement | null = null;

  constructor(private readonly host: TourHost, makeCard: (on: CardActions) => CardLike = (on) => new TourCard(on)) {
    this.card = makeCard({ next: () => this.next(), back: () => this.back(), skip: () => this.end('skipped') });
  }

  get running(): boolean { return this.index >= 0; }
  /** The step on show, or null. */
  get step(): TourStep | null { return this.steps[this.index] ?? null; }
  get count(): number { return this.running ? this.steps.length : 0; }

  /**
   * After the first map is drawn: starts the tour when this repo hasn't seen it, unless the user has already
   * started exploring while the map's things loaded (the tour never yanks the camera away; it shows next launch).
   */
  async autoStart(): Promise<void> {
    if (!this.host.seen) return;
    const epoch = this.epoch;
    let seen: boolean | null;
    try {
      seen = await this.host.seen();
    } catch (e) {
      if (epoch === this.epoch) this.host.announce(`first-run tour not shown: ${describe(e)}; the help button replays it`);
      return;
    }
    if (seen !== false || epoch !== this.epoch) return;
    // The latest map's things: a reload while they load replaces the promise, so wait until it holds (Qodo
    // 6ea4fbb4), a bounded number of reloads.
    let p = this.host.ready?.();
    for (let n = 0; p !== undefined && n < READY_RELOADS; n++) {
      await p.catch(() => {});
      const now = this.host.ready!();
      if (now === p) break;
      p = now;
    }
    // a replay opened, or a tour ended, while this waited: that one counts, and none is opened over or after it
    if (epoch !== this.epoch || this.running || (this.host.idle && !this.host.idle())) return;
    this.start();
  }

  /** Starts the tour from its first card (the help control's replay too). */
  start(): void {
    const facts = this.facts();
    if (!facts) { this.host.announce('the tour starts once the map is drawn'); return; }
    this.steps = tourSteps(facts);
    this.index = 0;
    this.epoch++;
    this.show();
  }

  next(): void {
    if (!this.running) return;
    if (this.index >= this.steps.length - 1) { this.end('finished'); return; }
    this.index++;
    this.show();
  }

  back(): void {
    if (!this.running || this.index === 0) return;
    this.index--;
    this.show();
  }

  skip(): void { this.end('skipped'); }

  /** The card stays put while its spot is clear; a panel that opened or docked over it moves it. Call it with every drawn frame and on resize. */
  relayout(): void {
    if (!this.running || !this.card.open) return;
    const at = this.card.at;
    const win = this.host.window();
    const size = this.card.size();
    if (at && at.w === size.w && at.h === size.h && stillClear(at, win, this.host.avoid())) return;
    this.card.moveTo(placeCard(size, win, this.host.avoid(), this.host.prefer?.() ?? []));
  }

  scale(px: number, dpr: number): void {
    this.card.scale(px, dpr);
    this.relayout();
  }

  private facts(): TourFacts | null {
    const s = this.host.scene();
    if (!s) return null;
    const { fog, model } = s;
    return {
      planets: model.planets.map((p) => ({ path: p.path, fogged: fog ? planetTally(fog, p.dirId)?.fogged ?? null : null })),
      fog: systemTally(fog),
      ...this.host.has(),
      ...this.host.suggestions(),
    };
  }

  private show(): void {
    let step = this.steps[this.index]!;
    this.host.go(step.stop);
    // The last card says what the view shows once the camera is there (#210's start-here list is per body, so
    // it's only on the page for the planet in focus): it's rebuilt from the page as it is now.
    if (step.id === 'start') {
      const f = this.facts();
      const fresh = f ? tourSteps(f).at(-1) : undefined;
      if (fresh) step = this.steps[this.index] = fresh; // every version of it stops at the same place, the fog card's planet
    }
    this.point(step.point);
    this.card.show(step, this.index, this.steps.length);
    this.card.moveTo(placeCard(this.card.size(), this.host.window(), this.host.avoid(), this.host.prefer?.() ?? []));
  }

  private point(p: Point | null): void {
    this.pointed?.classList.remove(TARGET_CLASS);
    this.pointed = p === null ? null : this.host.target(p);
    this.pointed?.classList.add(TARGET_CLASS);
  }

  private end(how: 'finished' | 'skipped'): void {
    if (!this.running) return;
    this.epoch++;
    this.index = -1;
    this.steps = [];
    this.point(null);
    this.host.clear();
    this.card.hide(() => this.host.release());
    this.host.announce(how === 'finished' ? 'tour finished' : 'tour skipped: the help button replays it');
    void this.markSeen();
  }

  private async markSeen(): Promise<void> {
    if (this.marked || !this.host.markSeen) return;
    this.marked = true;
    try {
      await this.host.markSeen();
    } catch (e) {
      this.marked = false;
      this.host.announce(`the tour couldn't be recorded as seen (${describe(e)}), so it may show again next launch`);
    }
  }
}
