// Click-only mode (docs/features/accessibility-settings.md T3): one prefs key, shown as html[data-click-only], and a
// section of the settings dialog (sections.ts). On, the HUD gets an on-screen button for every key the map answers,
// built from the view's own key tables (ui/input.ts), so a reader who can't use a keyboard can still focus the next
// or previous planet, go home, leave a focus, and fly; and live mode hides the key-only help line. A button presses its
// key on the map itself: a one-press key once on a click; a fly key held while the pointer is down, or while Space or
// Enter is held on the focused button (a keyboard or a switch), and let go on its release or when focus leaves it,
// and a short nudge for a click with no press before it (assistive tech's "press"). The bar is in the
// HUD's column, so the review and docked panels already stay under it (--hud-bottom). Text only ever goes in through
// textContent.
import type { FlyKey } from '../camera/rig.js';
import { byId } from '../ui/dom.js';
import { ACTION_KEYS, FLY_KEYS, type Action } from '../ui/input.js';
import { pref } from './a11y.js';
import { checkbox, el } from './controls.js';
import { addSection } from './sections.js';

export const clickOnly = pref('clickOnly');

/** Each key's button text: short, for the HUD; its full name is the key table's `does`. */
const ACTION_TEXT: Readonly<Record<Action, string>> = { previous: '‹ planet', next: 'planet ›', home: 'home', release: 'free flight' };
const FLY_TEXT: Readonly<Record<FlyKey, string>> = { up: 'rise', forward: 'forward', down: 'fall', left: 'left', back: 'back', right: 'right' };
/** The fly buttons' grid, three a row, as the keys sit: rise, forward, fall over left, back, right. */
const FLY_ORDER: readonly FlyKey[] = ['up', 'forward', 'down', 'left', 'back', 'right'];
/** The keys that press a focused button, held to fly. */
const HOLD_KEYS: ReadonlySet<string> = new Set([' ', 'Enter']);
/** How long a lone click (no pointer or key press before it) holds a fly key: a short step, not a held flight. */
export const NUDGE_MS = 250;

/** A key event on the map, as the keyboard would send it (Input reads `key` for one-press keys, `code` for fly keys). */
const press = (target: HTMLElement, type: 'keydown' | 'keyup', key: string, code: string) =>
  target.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));

function button(text: string, name: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.setAttribute('aria-label', name);
  return b;
}

/** Builds the bar into `#click-bar`, pressing keys on `map` (the view canvas). */
export function clickBar(map: HTMLElement): void {
  const root = byId<HTMLDivElement>('click-bar');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Map controls: a button for every key');
  const actions = document.createElement('div');
  actions.className = 'actions';
  for (const a of ['previous', 'next', 'home', 'release'] as const) {
    const k = ACTION_KEYS.find((b) => b.action === a);
    if (!k) continue;
    const b = button(ACTION_TEXT[a], k.does);
    const value = k.values[0]!;
    b.addEventListener('click', () => { press(map, 'keydown', value, ''); press(map, 'keyup', value, ''); });
    actions.append(b);
  }
  const fly = document.createElement('div');
  fly.className = 'fly';
  for (const f of FLY_ORDER) {
    const k = FLY_KEYS.find((b) => b.fly === f);
    if (!k) continue;
    const b = button(FLY_TEXT[f], k.does);
    const code = k.codes[0]!;
    let held = false;
    // The map keeps focus while a pointer holds the button, as its blur would let go of the key: a mouse moves focus in
    // its mousedown, a touch or a pen in the mouse events that follow its pointerdown, which preventing the pointerdown
    // holds back (Qodo d3274c0f). Neither touches the keyboard hold or the nudge below, which have no pointer.
    b.addEventListener('mousedown', (e) => e.preventDefault());
    const up = () => { if (!held) return; held = false; press(map, 'keyup', '', code); };
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      held = true;
      b.setPointerCapture(e.pointerId);
      press(map, 'keydown', '', code);
    });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    // the keyboard or a switch (Qodo c5f9d870): Space or Enter held on the focused button holds the key; its default
    // (a click) is kept back on both, so a key press is never also taken for a lone click below
    b.addEventListener('keydown', (e) => {
      if (!HOLD_KEYS.has(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (held) return; // a repeat, or already held by the pointer
      held = true;
      press(map, 'keydown', '', code);
    });
    b.addEventListener('keyup', (e) => { if (HOLD_KEYS.has(e.key)) { e.preventDefault(); up(); } });
    b.addEventListener('blur', up); // focus moved on while the key was down: let go
    // a click that came with no press (detail 0: a screen reader's or a switch's "press"): a short nudge
    b.addEventListener('click', (e) => {
      if (e.detail !== 0 || held) return;
      held = true;
      press(map, 'keydown', '', code);
      setTimeout(up, NUDGE_MS);
    });
    fly.append(b);
  }
  root.replaceChildren(actions, fly);
}

let box: HTMLInputElement | null = null;

addSection({
  order: 3,
  build(report) {
    const set = el('fieldset');
    set.append(el('legend', undefined, 'Controls'));
    const on = checkbox(set, 'Click-only mode',
      'A button in the HUD for every key on the map (the next and previous planet, home, free flight, and flying), and no hints that need a keyboard.');
    on.addEventListener('change', () => report(clickOnly.set(on.checked), 'click-only mode'));
    on.checked = clickOnly.get();
    box = on;
    return set;
  },
  sync: () => { if (box) box.checked = clickOnly.get(); },
  reset: () => [clickOnly.set(false)],
});
