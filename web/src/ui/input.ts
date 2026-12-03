// DOM input → camera rig input. Pointer drags and the wheel accumulate until the next tick; fly
// keys are held state. A click (a primary press that barely moved) picks a planet. A secondary press
// (a trackpad's two-finger click) or a middle one pans, and so does a trackpad's two-finger scroll
// (ui/gesture.ts tells it from a mouse wheel and a pinch, which zoom). Keys only act while the view
// has keyboard focus, so the HUD controls keep their own keys.
import { panOf } from '../camera/pan.js';
import type { FlyKey, RigInput } from '../camera/rig.js';
import { classifyWheel, isMac, pressMode, type PressMode, type WheelBurst } from './gesture.js';

/** One of the view's keys, as the accessibility settings list it (S9): the key names, and what it does. */
export interface KeyBinding { keys: readonly string[]; does: string }

/** The held fly keys, by physical key (`code`), with their names and what they do. */
export const FLY_KEYS: readonly (KeyBinding & { codes: readonly string[]; fly: FlyKey })[] = [
  { codes: ['KeyW', 'ArrowUp'], keys: ['W', '↑'], fly: 'forward', does: 'fly forward' },
  { codes: ['KeyS', 'ArrowDown'], keys: ['S', '↓'], fly: 'back', does: 'fly back' },
  { codes: ['KeyA', 'ArrowLeft'], keys: ['A', '←'], fly: 'left', does: 'fly left' },
  { codes: ['KeyD', 'ArrowRight'], keys: ['D', '→'], fly: 'right', does: 'fly right' },
  { codes: ['KeyR'], keys: ['R'], fly: 'up', does: 'rise' },
  { codes: ['KeyF'], keys: ['F'], fly: 'down', does: 'fall' },
];
export type Action = 'next' | 'previous' | 'release' | 'home';
/** The one-press keys, by the character they type (`key`), with their names and what they do. */
export const ACTION_KEYS: readonly (KeyBinding & { values: readonly string[]; action: Action })[] = [
  { values: [']', 'n'], keys: [']', 'N'], action: 'next', does: 'focus the next planet' },
  { values: ['[', 'p'], keys: ['[', 'P'], action: 'previous', does: 'focus the previous planet' },
  { values: ['Escape'], keys: ['Esc'], action: 'release', does: 'back to free flight' },
  { values: ['Home', 'h'], keys: ['Home', 'H'], action: 'home', does: 'back to the start view' },
];
const FLY: ReadonlyMap<string, FlyKey> = new Map(FLY_KEYS.flatMap((b) => b.codes.map((c) => [c, b.fly] as const)));
const ACTIONS: ReadonlyMap<string, Action> = new Map(ACTION_KEYS.flatMap((b) => b.values.map((v) => [v, b.action] as const)));
/** Every key the view itself answers, from the same tables its handler reads, so the list can't drift from what the keys do. */
export const VIEW_KEYS: readonly KeyBinding[] = [...FLY_KEYS, ...ACTION_KEYS].map(({ keys, does }) => ({ keys, does }));
/** A press that moves less than this (CSS px) is a click, not a drag. */
const CLICK_SLOP = 4;

export interface InputHandlers {
  /** Something changed: wake the loop. */
  wake(): void;
  click(cssX: number, cssY: number): void;
  /** Focus the next (+1) or previous (-1) planet. */
  cycle(dir: 1 | -1): void;
  /** Back to free flight. */
  release(): void;
  /** Back to the start pose. */
  home(): void;
}

export class Input {
  private drag: [number, number] = [0, 0];
  private wheel = 0;
  private pan: [number, number] = [0, 0];
  private burst: WheelBurst | null = null;
  private readonly keys = new Set<FlyKey>();
  private readonly mac: boolean;
  private press: { id: number; x: number; y: number; moved: number; mode: PressMode } | null = null;

  /** `platform` is navigator.platform: on macOS the wheel classifier knows every mouse wheel step (ui/gesture.ts). */
  constructor(private readonly el: HTMLElement, private readonly h: InputHandlers, platform: string = globalThis.navigator?.platform ?? '') {
    this.mac = isMac(platform);
    el.addEventListener('pointerdown', (e) => {
      const mode = pressMode(e.button);
      if (!mode) return;
      if (mode === 'pan') e.preventDefault(); // a middle press would start the browser's autoscroll
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      this.press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, mode };
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.press || e.pointerId !== this.press.id) return;
      if (this.press.mode === 'look') {
        this.drag[0] += e.movementX;
        this.drag[1] += e.movementY;
      } else this.addPan(e.movementX, e.movementY);
      this.press.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
      h.wake();
    });
    // the map has no menu of its own: a two-finger click (or right click) on it pans, never opens the browser's
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    const end = (e: PointerEvent, completed: boolean) => {
      if (!this.press || e.pointerId !== this.press.id) return;
      const wasClick = completed && this.press.mode === 'look' && this.press.moved < CLICK_SLOP;
      this.press = null;
      if (!completed) { this.drag = [0, 0]; this.pan = [0, 0]; } // a cancelled drag never moves the camera
      if (wasClick) {
        const r = el.getBoundingClientRect();
        h.click(e.clientX - r.left, e.clientY - r.top);
      }
      h.wake();
    };
    el.addEventListener('pointerup', (e) => end(e, true));
    el.addEventListener('pointercancel', (e) => end(e, false));
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      // deltaMode first: Firefox reports a wheel in lines only to a page that asks for the mode before the deltas
      const sample = { deltaMode: e.deltaMode, deltaX: e.deltaX, deltaY: e.deltaY, ctrlKey: e.ctrlKey, timeStamp: e.timeStamp };
      const { action, burst } = classifyWheel(sample, this.burst, this.mac);
      this.burst = burst;
      if (action === 'pan') this.addPan(-sample.deltaX, -sample.deltaY); // a scroll moves the content against its delta
      else this.wheel += sample.deltaMode === 1 ? sample.deltaY * 16 : sample.deltaY; // lines → px
      h.wake();
    }, { passive: false });
    el.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const fly = FLY.get(e.code);
      if (fly) { this.keys.add(fly); e.preventDefault(); h.wake(); return; }
      const action = ACTIONS.get(e.key);
      if (!action) return;
      if (action === 'next') h.cycle(1);
      else if (action === 'previous') h.cycle(-1);
      else if (action === 'release') h.release();
      else h.home();
      e.preventDefault();
      h.wake();
    });
    el.addEventListener('keyup', (e) => { const fly = FLY.get(e.code); if (fly) this.keys.delete(fly); });
    el.addEventListener('blur', () => this.keys.clear()); // a key released elsewhere must not stick
  }

  /** True while input is still arriving (held keys or a drag), so the loop keeps ticking. */
  busy(): boolean { return this.keys.size > 0 || this.press !== null; }

  /** The input since the last call, then reset. */
  take(): RigInput {
    const out: RigInput = { drag: this.drag, wheel: this.wheel, pan: this.pan, keys: new Set(this.keys) };
    this.drag = [0, 0];
    this.wheel = 0;
    this.pan = [0, 0];
    return out;
  }

  /** Adds a pan of CSS px, in the view's normalised device units, from the canvas's CSS box as picking measures it. */
  private addPan(dx: number, dy: number): void {
    const r = this.el.getBoundingClientRect();
    const [x, y] = panOf(dx, dy, r.width, r.height);
    this.pan[0] += x;
    this.pan[1] += y;
  }
}
