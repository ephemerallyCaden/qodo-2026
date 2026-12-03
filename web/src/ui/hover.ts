// Hover feedback for what a click would pick: a pointer cursor, a pixel bracket round the thing's screen box in
// the low-resolution target (Rule 4: whole internal px, no blur, glow or animation; Rule 5: the UI's ink, never
// the event teal), and a short tooltip of what the view already knows, ending with what a click does. Hovering
// never moves the camera or changes a selection. Picking runs at most once a loop tick. Touch gets no
// hover. Everything here is pure except the Hover class, which owns the listeners and the tooltip element.
import type { FogView } from '../../../src/core/contract/fog.js';
import type { CrewMember } from '../../../src/core/contract/crew.js';
import type { DroneSession } from '../../../src/core/contract/drones.js';
import { masteryPercent } from '../../../src/core/mastery.js';
import { fovOf, project, projectedRadius, type OrbitPose } from '../camera/pose.js';
import { crewName } from '../crew/select.js';
import { AGE_LABEL, type Piece } from '../debris/place.js';
import { plain, utc } from '../drones/select.js';
import type { Rect } from '../labels/place.js';
import { planetTally, systemTally, type FogTally } from '../model/fog.js';
import type { PlanetModel, SystemModel } from '../model/system.js';
import type { Sphere } from '../model/vec.js';
import type { View } from '../view.js';
import { CLASS_LABEL } from '../render/debris-kits.js';
import { UI_COLOURS } from './colours.js';

/** Something the pointer is over that the view can bracket. */
export type HoverTarget =
  | { kind: 'planet'; index: number }
  | { kind: 'star' }
  | { kind: 'drone'; key: string }
  | { kind: 'debris'; id: string }
  | { kind: 'crew'; person: string }
  /** The crew's ship hull (ship-focus: View.pickShipAt, the crew controller's shipText). */
  | { kind: 'ship' }
  /** One file's territory on the focused planet (fu-territory): lit as a preview, not bracketed. */
  | { kind: 'territory'; index: number; fileId: string };

/** What a probe found: the thing, the tooltip's lines (the last one says what a click does), and whether a click acts. */
export interface HoverHit { target: HoverTarget; lines: string[]; click: boolean }

/** The bracket: its line width, its gap from the thing's box and its arm length bounds, internal px. */
export const BRACKET = { width: 2, gap: 2, minArm: 3, maxArm: 8 } as const;
/** The bracket's colour: the UI's ink (palette.world.cloud[3]); the [OIII] teal stays for events (Rule 5). */
export const BRACKET_COLOUR = UI_COLOURS.ink;
const BRACKET_RGBA = Uint8Array.from([...[1, 3, 5].map((k) => parseInt(BRACKET_COLOUR.slice(k, k + 2), 16)), 255]);

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const fogWords = (t: FogTally | null): string => (t ? `${t.fogged} fogged · ${masteryPercent(t.clearWeight, t.weight)}% mastery` : 'fog unreadable');

/** A planet's tooltip: its name, files, fog and mastery, and health band. */
export function planetTip(p: PlanetModel, fog: FogView | null, hint = 'click to focus'): string[] {
  const t = planetTally(fog, p.dirId);
  return [p.path, plural(t?.total ?? p.counts.settlements, 'file'), fogWords(t), `health: ${p.band}`, hint];
}

/** The star's tooltip: the repo and its totals. */
export function starTip(m: SystemModel, fog: FogView | null, hint: string): string[] {
  const t = systemTally(fog);
  const files = t ? ` · ${plural(t.total, 'file')}` : '';
  return ['the star: this repo', `${plural(m.planets.length, 'planet')}${files}`, fogWords(t), hint];
}

/** A drone's tooltip: its agent session and when it ran (the session's own figures only, Rule 6). */
export function droneTip(s: DroneSession, homeName: string): string[] {
  const kind = s.kind === 'subagent' ? `subagent (${plain(s.agentType ?? 'unknown type', 24)})` : 'main session';
  return [`${plain(s.tool, 24)} ${kind}${s.inferred ? ', inferred' : ''}`, `ended ${utc(s.endedAt)}`, `on ${plain(homeName, 48)}`, 'click to open'];
}

/** A piece of debris's tooltip: its kind and how old it reads. */
export function debrisTip(p: Pick<Piece, 'cls' | 'ageStep'>): string[] {
  return [CLASS_LABEL[p.cls], `age: ${AGE_LABEL[p.ageStep]}`, 'click to open'];
}

/** A territory's tooltip on the focused planet (fu-territory): its file's path (null: the list isn't loaded yet), its fog level and what a click does. */
export function territoryTip(path: string | null, level: 0 | 1 | 2): string[] {
  return [path ?? 'a file on this planet', ['clear (understood)', 'misted (read)', 'fogged'][level]!, 'click to open'];
}

/** A crew member's tooltip: their name only (Rule 6's astronaut-panel exception holds the rest). */
export function crewTip(m: Pick<CrewMember, 'displayName' | 'captain'>): string[] {
  return [m.captain ? 'you, the captain' : crewName(m, 40), 'click to see what they worked on'];
}

/** The screen box round some spheres (a ship's hull is several) in a W×H target, px from the top left, or null when none is in front of the eye. */
export function screenBox(spheres: readonly Sphere[], pose: OrbitPose, W: number, H: number): Rect | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const sphere of spheres) {
    const p = project(pose, sphere.centre);
    if (!p) continue;
    const r = Math.max(1, projectedRadius(sphere.radius, p.depth, fovOf(pose)) * (H / 2));
    const cx = ((p.x + 1) / 2) * W, cy = ((1 - p.y) / 2) * H;
    x0 = Math.min(x0, cx - r); y0 = Math.min(y0, cy - r); x1 = Math.max(x1, cx + r); y1 = Math.max(y1, cy + r);
  }
  return x0 === Infinity ? null : { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
}

/**
 * Draws the bracket's four corners round `box` into `rgba` (top-down RGBA rows of a W×H target, the pixel pass's
 * overlay), allocating it when null. Without a box it returns `rgba` as given, so an unhovered frame is exactly as before.
 */
export function markHover(rgba: Uint8Array | null, box: Rect | null, W: number, H: number): Uint8Array | null {
  if (!box) return rgba;
  const out = rgba ?? new Uint8Array(W * H * 4);
  const { width: lw, gap } = BRACKET;
  const arm = Math.max(BRACKET.minArm, Math.min(BRACKET.maxArm, Math.round(Math.min(box.w, box.h) / 3)));
  const x0 = box.x - gap - lw, y0 = box.y - gap - lw, x1 = box.x + box.w + gap + lw, y1 = box.y + box.h + gap + lw; // outer edges
  const fill = (x: number, y: number, w: number, h: number) => {
    for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) out.set(BRACKET_RGBA, 4 * (j * W + i));
    }
  };
  for (const [cx, sx] of [[x0, 1], [x1, -1]] as const) {
    for (const [cy, sy] of [[y0, 1], [y1, -1]] as const) {
      const left = sx > 0 ? cx : cx - arm, top = sy > 0 ? cy : cy - lw;
      fill(left, top, arm, lw); // the corner's arm along x
      fill(sx > 0 ? cx : cx - lw, sy > 0 ? cy : cy - arm, lw, arm); // and along y
    }
  }
  return out;
}

/**
 * markHover(null, box) for the frames that draw no other overlay, kept while the box and the target's size stay the
 * same: a pointer resting on something draws one buffer, never a new W×H one a frame, and the pixel pass skips the
 * upload of a buffer it was given last (pixel.ts). A new box gets a new buffer, so a kept one is never written again.
 */
export function cachedMark(): (box: Rect | null, W: number, H: number) => Uint8Array | null {
  let key = '', buf: Uint8Array | null = null;
  return (box, W, H) => {
    if (!box) return null;
    const k = `${box.x},${box.y},${box.w},${box.h},${W},${H}`;
    if (k !== key || !buf) { key = k; buf = markHover(null, box, W, H); }
    return buf;
  };
}

/** The view canvas's box in the window, as read on the pointer's last move. */
export type CanvasRect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** What the Hover class needs of the page. */
export interface HoverHost {
  /** The view canvas: its pointer events and its cursor. */
  canvas: HTMLElement;
  /** What a click at this point (CSS px from the canvas's top left, whose box is `rect`) would pick, in the click's order, or null. */
  probe(cssX: number, cssY: number, rect: CanvasRect): HoverHit | null;
  /** The thing to bracket changed (null: none); redraw. */
  mark(target: HoverTarget | null): void;
  /** A modal dialog or the tour holds the keyboard: no hover. */
  blocked(): boolean;
  /** Ask the animation loop for a tick, which calls tick(). */
  wake(): void;
}

/** The tooltip's offset from the pointer, CSS px. */
const TIP_OFFSET = 16;

/** The pointer listeners and the tooltip. One per view canvas. */
export class Hover {
  private el: HTMLElement | null = null;
  private at: { x: number; y: number } | null = null;
  /** The canvas's box, read once per pointer move: the probe and the tooltip's placement reuse it. */
  private rect: CanvasRect = { left: 0, top: 0, width: 0, height: 0 };
  /** The tooltip's lines shown, and its size measured when they were built: unchanged lines aren't rebuilt or measured. */
  private text = '';
  private size = { w: 0, h: 0 };
  private pending = false;
  /** Whether the pointer cursor is set, so a clear with nothing hovered touches nothing. */
  private pointer = false;
  private key = '';

  constructor(private readonly host: HoverHost) {
    const el = host.canvas;
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return; // touch gets no hover
      if (e.buttons !== 0) { this.clear(); return; } // a drag: no hover while it lasts
      const r = this.rect = el.getBoundingClientRect();
      this.at = { x: e.clientX - r.left, y: e.clientY - r.top };
      this.schedule();
    });
    el.addEventListener('pointerdown', () => this.clear());
    el.addEventListener('pointerleave', () => this.clear());
    el.addEventListener('pointercancel', () => this.clear());
    el.addEventListener('wheel', () => { if (this.at) this.schedule(); }, { passive: true }); // the zoom moved what is under it
  }

  /** The tooltip, made on the first hover (with the listener that hides it when a dialog or the tour takes the keyboard). */
  get tip(): HTMLElement {
    if (this.el) return this.el;
    const tip = this.el = document.createElement('div');
    tip.id = 'hover-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    document.body.append(tip);
    document.addEventListener('focusin', () => { if (this.host.blocked()) this.clear(); });
    return tip;
  }

  /** One probe per animation frame, however many moves arrive: the loop's next tick runs it. */
  private schedule(): void {
    if (this.pending) return;
    this.pending = true;
    this.host.wake();
  }

  /** The loop's tick (live.ts): the probe a move asked for since the last one, if any. */
  tick(): void {
    if (!this.pending) return;
    this.pending = false;
    this.update();
  }

  private update(): void {
    const at = this.at;
    const hit = at && !this.host.blocked() ? this.host.probe(at.x, at.y, this.rect) : null;
    if (!at || !hit) { this.clear(); return; }
    this.cursor(hit.click);
    const key = JSON.stringify(hit.target);
    if (key !== this.key) { this.key = key; this.host.mark(hit.target); }
    const text = hit.lines.join('\n');
    if (text !== this.text) {
      this.tip.replaceChildren(...hit.lines.map((line, i) => {
        const p = document.createElement('p');
        p.textContent = line;
        if (i === hit.lines.length - 1) p.className = 'hint';
        return p;
      }));
      this.tip.hidden = false;
      this.text = text;
      this.size = { w: this.tip.offsetWidth, h: this.tip.offsetHeight };
    }
    const r = this.rect, { w, h } = this.size;
    const x = r.left + at.x + TIP_OFFSET, y = r.top + at.y + TIP_OFFSET;
    this.tip.style.left = `${Math.max(0, x + w > innerWidth ? r.left + at.x - TIP_OFFSET - w : x)}px`;
    this.tip.style.top = `${Math.max(0, y + h > innerHeight ? r.top + at.y - TIP_OFFSET - h : y)}px`;
  }

  private cursor(pointer: boolean): void {
    if (pointer === this.pointer) return;
    this.pointer = pointer;
    this.host.canvas.style.cursor = pointer ? 'pointer' : '';
  }

  /** No hover: the default cursor, no bracket and no tooltip. */
  clear(): void {
    this.pending = false;
    this.at = null;
    this.cursor(false);
    if (this.el) this.el.hidden = true;
    this.text = ''; // shown again, it is rebuilt and measured (the font or text size may have changed meanwhile)
    if (this.key !== '') { this.key = ''; this.host.mark(null); }
  }
}

/** Whether a modal dialog is showing (aria-modal and laid out), or the view sits under one (inert). */
export const modalOpen = (canvas: HTMLElement): boolean =>
  canvas.closest('[inert]') !== null || [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].some((e) => e.getClientRects().length > 0);

/** What live mode hands the hover: the view, the controllers' hover lookups and the camera at the frame shown. */
export interface LiveHoverHost {
  view: Pick<View, 'arrowAt' | 'pickAt' | 'pickStarAt' | 'model' | 'fog' | 'hover' | 'pass'>;
  drones: { at(x: number, y: number, pose: OrbitPose, frame: number): DroneSession | null };
  crew: { at(x: number, y: number, pose: OrbitPose, frame: number): CrewMember | null };
  debris: { at(x: number, y: number, pose: OrbitPose, frame: number): Piece | null };
  /** ship-focus: the ship's hover text when its hull is under the point (`view.pickShipAt(…) ? crew.shipText : null`), asked after the crew. */
  ship?: (x: number, y: number, pose: OrbitPose, frame: number, rect?: CanvasRect) => string | null;
  /** fu-territory: the focused planet's index (null: free flight), whose territories hover in place of its bracket. */
  focused?: () => number | null;
  /** fu-territory: the file whose territory of planet i is under the point, and its tooltip, or null. */
  territory?: (i: number, x: number, y: number, pose: OrbitPose, frame: number) => { fileId: string; lines: string[] } | null;
  pose(): OrbitPose;
  frame(): number;
  loaded(): boolean;
  redraw(): void;
  /** The tour holds the keyboard. */
  touring(): boolean;
  wake(): void;
}

/**
 * The hover for live mode: probes in the click handler's order (an edge arrow, a drone, a crew member, debris, the
 * ship's hull, a territory of the focused planet, a planet, the star, whose click opens its review card).
 */
export function startHover(h: LiveHoverHost): Hover {
  const { view } = h;
  const homeName = (home: string | null) => (home === 'star' ? 'the star' : view.model?.planets.find((p) => p.dirId === home)?.path ?? 'a planet not drawn');
  const planet = (index: number, hint?: string): HoverHit | null => {
    const p = view.model?.planets[index];
    return p ? { target: { kind: 'planet', index }, lines: planetTip(p, view.fog, hint), click: true } : null;
  };
  const probe = (x: number, y: number, rect: CanvasRect): HoverHit | null => {
    const m = view.model;
    if (!h.loaded() || !m) return null;
    const pose = h.pose(), frame = h.frame();
    const to = view.arrowAt(x, y);
    if (to !== null) return to < 0 ? { target: { kind: 'star' }, lines: starTip(m, view.fog, 'click for free flight'), click: true } : planet(to);
    const d = h.drones.at(x, y, pose, frame);
    if (d) return { target: { kind: 'drone', key: d.key }, lines: droneTip(d, homeName(d.home)), click: true };
    const c = h.crew.at(x, y, pose, frame);
    if (c) return { target: { kind: 'crew', person: c.person }, lines: crewTip(c), click: true };
    const b = h.debris.at(x, y, pose, frame);
    if (b) return { target: { kind: 'debris', id: b.id }, lines: debrisTip(b), click: true };
    const ship = h.ship?.(x, y, pose, frame, rect) ?? null;
    if (ship !== null) return { target: { kind: 'ship' }, lines: [ship, 'click to focus'], click: true };
    const i = view.pickAt(x, y, pose, frame);
    // fu-territory: on the focused planet, the territory under the pointer, not the whole planet
    const t = i !== null && i === h.focused?.() ? h.territory?.(i, x, y, pose, frame) ?? null : null;
    if (i !== null && t) return { target: { kind: 'territory', index: i, fileId: t.fileId }, lines: t.lines, click: true };
    if (i !== null) return planet(i);
    if (view.pickStarAt(x, y, pose, frame, rect)) return { target: { kind: 'star' }, lines: starTip(m, view.fog, 'click to open'), click: true };
    return null;
  };
  const canvas = view.pass.canvas;
  return new Hover({ canvas, probe, mark: (t) => { view.hover = t; h.redraw(); }, blocked: () => h.touring() || modalOpen(canvas), wake: h.wake });
}
