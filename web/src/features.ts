// What live mode (live.ts) hands each feature's view wiring, and the hooks a feature gives back. live.ts
// composes the features from one ordered list and calls each hook in that list's order.
import type { LiveEvent } from '../../src/core/contract/api.js';
import type { FogView } from '../../src/core/contract/fog.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import type { OrbitPose } from './camera/pose.js';
import type { DataClient } from './data/client.js';
import type { Place } from './tree/model.js';
import type { Hud } from './ui/hud.js';
import type { View } from './view.js';

/** Live mode's own state and actions, as a feature may use them. Every method reads live.ts's state at the time of the call. */
export interface LiveHost {
  readonly view: View;
  readonly client: DataClient;
  readonly hud: Hud;
  /** Polite screen-reader and status-line announcement. */
  announce(text: string): void;
  /** Keyboard focus back to the map. */
  release(): void;
  /** Something changed that needs a redraw: mark it and wake the loop. */
  redraw(): void;
  /** The drawn layout's head, or null before the first. */
  head(): string | null;
  /** Queues a layout reload or a fog refresh (one update at a time). */
  update(kind: 'layout' | 'fog'): Promise<void>;
  /** The frame shown. */
  frame(): number;
  /** The camera's pose. */
  pose(): OrbitPose;
  /** The focused planet's index, or null in free flight. */
  focus(): number | null;
  /** Focuses planet i (null: free flight). */
  setFocus(i: number | null): void;
  /** #207: focuses the crew's ship, as a click on its hull does; false with nobody aboard (nothing moves). */
  focusShip(): boolean;
  /** The camera to the start pose at the frame shown. */
  goHome(): void;
  /** Whether the camera is still where Home put it: not moved, focused or moving since. */
  stillAtHome(): boolean;
  /** Closes every selection: each feature's `deselect`. */
  deselect(): void;
  /** The last layout load's `refresh` promises, settled (a reload replaces it). */
  extras(): Promise<unknown>;
  /** The HUD's bottom edge, under which the top right's docked panels sit. */
  hudBottom(): number;
  /** The panels a docked panel keeps off: the review panel, the directory view and the connections panel. */
  others(): HTMLElement[];
  /** #209: focuses a file's or folder's place on the map, then announces `said`. */
  openPlace(place: Place, said: string): void;
  /** #211: the file whose constellation is drawn (null: the focused planet's). */
  fileFocus(id: string | null): void;
  /** Refreshes the screen-reader summary of what the canvas shows. */
  summarise(): void;
}

/**
 * One feature's view wiring. Every hook is optional; live.ts calls each in its list's order, at the same
 * point as the others of its kind.
 */
export interface LiveFeature {
  /** DOM laid over the label canvas: labels move out from under it, and a size change redraws. */
  readonly panels?: readonly HTMLElement[];
  /** The bitmap text scale changed (device px per font px). */
  scale?(px: number, dpr: number): void;
  /** A fog was applied to the view (View.onFog). */
  fogApplied?(fog: FogView | null): void;
  /** A layout was drawn, after the focus was kept or dropped. */
  layout?(layout: LayoutV1): void;
  /**
   * A layout was drawn at `head`, or a snapshot event of the drawn head came: refetch the map's own things. The tour
   * waits for the latest set of these (`extras`).
   */
  refresh?(head: string): Promise<unknown>;
  /** Once every `refresh` of a load or a snapshot event was asked for. */
  refreshed?(): void;
  /** A layout was drawn at `head`, after `refreshed`. */
  loaded?(head: string): void;
  /** A snapshot event of the drawn head, after `refreshed`. */
  snapshot?(head: string): void;
  /** A fog event, after the fog refresh is queued. */
  fogEvent?(head: string | null): void;
  /** A fog event's update ran: its fog is drawn. */
  fogDrawn?(): void;
  /** Any other event (not a rescan, layout, fog or snapshot). */
  event?(ev: LiveEvent, head: string | null): void;
  /** The focus changed (a planet, or free flight). */
  focusChanged?(): void;
  /** A click on the map: true when it picked one of this feature's things (every other feature is deselected then). */
  pick?(x: number, y: number, pose: OrbitPose, frame: number): boolean;
  /** A click on the map picked planet i, before it is focused. */
  planetPicked?(i: number): void;
  /** Closes this feature's selection. */
  deselect?(): void;
  /** Each drawn frame, before the view draws: dock a panel, move a card. */
  dock?(frame: number, pose: OrbitPose, focus: number | null): void;
  /** Once, when live mode is running and its first map is drawn: after the first layout load that worked, and the event stream followed. */
  started?(): void;
}
