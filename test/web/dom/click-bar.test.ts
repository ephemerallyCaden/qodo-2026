// Click-only mode's fly buttons by keyboard or a switch (accessibility-settings.md T3, Qodo c5f9d870): Space or Enter
// held on a focused fly button holds its key on the map, let go on the key's release or when focus leaves; a click
// with no press before it (a screen reader's or a switch's "press") is a short nudge; a pointer's own click adds
// nothing. Vitest has no DOM, so the page is EventTargets with just what click-bar.ts touches.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clickBar, NUDGE_MS } from '../../../web/src/settings/click-bar.js';
import { FLY_KEYS, Input } from '../../../web/src/ui/input.js';

class El extends EventTarget {
  children: El[] = [];
  attrs: Record<string, string> = {};
  textContent = '';
  className = '';
  type = '';
  constructor(readonly tag: string) { super(); }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  append(...c: El[]): void { this.children.push(...c); }
  replaceChildren(...c: El[]): void { this.children = c; }
  setPointerCapture(): void {}
  focus(): void {}
}
class KeyboardEventStub extends Event {
  readonly key: string;
  readonly code: string;
  constructor(type: string, init: { key: string; code: string; bubbles?: boolean; cancelable?: boolean }) {
    super(type, init);
    this.key = init.key;
    this.code = init.code;
  }
}

let root: El, map: El, log: string[];
beforeEach(() => {
  root = new El('div');
  vi.stubGlobal('document', { getElementById: (id: string) => (id === 'click-bar' ? root : null), createElement: (tag: string) => new El(tag) });
  vi.stubGlobal('KeyboardEvent', KeyboardEventStub);
  map = new El('canvas');
  log = [];
  for (const type of ['keydown', 'keyup'] as const) map.addEventListener(type, (e) => log.push(`${type} ${(e as KeyboardEventStub).code}`));
  clickBar(map as unknown as HTMLElement);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const rise = FLY_KEYS.find((k) => k.fly === 'up')!;
const button = (name: string): El => root.children[1]!.children.find((b) => b.attrs['aria-label'] === name)!;
const key = (target: El, type: 'keydown' | 'keyup', k: string, repeat = false) => {
  const e = Object.assign(new Event(type, { cancelable: true }), { key: k, repeat, altKey: false, ctrlKey: false, metaKey: false });
  target.dispatchEvent(e);
  return e.defaultPrevented;
};
const click = (target: El, detail: number) => target.dispatchEvent(Object.assign(new Event('click'), { detail }));
/**
 * A pointer pressed on a fly button, as the browser runs it: a mouse moves focus off the map in its mousedown's
 * default; a touch or a pen in its pointerdown's (the press and the mouse events it sends after, with no mousedown
 * the button sees in time), so the map blurs unless that default was prevented.
 */
function pointerDown(b: El, pointerType: 'mouse' | 'touch' | 'pen'): void {
  const down = Object.assign(new Event('pointerdown', { cancelable: true }), { button: 0, pointerId: 1, pointerType });
  b.dispatchEvent(down);
  let moves = !down.defaultPrevented;
  if (pointerType === 'mouse') {
    const mouse = new Event('mousedown', { cancelable: true });
    b.dispatchEvent(mouse);
    moves = !mouse.defaultPrevented;
  }
  if (moves) map.dispatchEvent(new Event('blur'));
}

describe('a fly button by pointer, keyboard or switch (T3)', () => {
  it('holds its key on the map while Space is held, once, and lets go on the release', () => {
    const b = button(rise.does);
    expect(key(b, 'keydown', ' '), 'no click of its own, no scroll').toBe(true);
    key(b, 'keydown', ' ', true); // the key's auto-repeat
    expect(log).toEqual([`keydown ${rise.codes[0]}`]);
    expect(key(b, 'keyup', ' '), 'no click on the release either').toBe(true);
    expect(log).toEqual([`keydown ${rise.codes[0]}`, `keyup ${rise.codes[0]}`]);
  });

  it('holds it while Enter is held, and lets go when focus moves on with the key still down', () => {
    const b = button(rise.does);
    key(b, 'keydown', 'Enter');
    b.dispatchEvent(new Event('blur'));
    expect(log).toEqual([`keydown ${rise.codes[0]}`, `keyup ${rise.codes[0]}`]);
    key(b, 'keyup', 'Enter'); // the release lands after: nothing more
    expect(log).toHaveLength(2);
  });

  it('leaves other keys alone', () => {
    const b = button(rise.does);
    expect(key(b, 'keydown', 'a')).toBe(false);
    key(b, 'keydown', 'Tab');
    expect(log).toEqual([]);
  });

  it('nudges for a click that came with no press (a screen reader\'s or a switch\'s), and not for a pointer\'s own click', () => {
    vi.useFakeTimers();
    const b = button(rise.does);
    click(b, 1);
    expect(log, 'a pointer click: its pointerdown and pointerup already held and let go').toEqual([]);
    click(b, 0);
    expect(log).toEqual([`keydown ${rise.codes[0]}`]);
    vi.advanceTimersByTime(NUDGE_MS);
    expect(log).toEqual([`keydown ${rise.codes[0]}`, `keyup ${rise.codes[0]}`]);
  });

  it('keeps the map focused under a held mouse, touch or pen, so the map\'s held key survives the press (Qodo d3274c0f)', () => {
    const input = new Input(map as unknown as HTMLElement, { wake: () => {}, click: () => {}, cycle: () => {}, release: () => {}, home: () => {} });
    for (const type of ['mouse', 'touch', 'pen'] as const) {
      pointerDown(button(rise.does), type);
      expect(input.take().keys?.has('up'), `${type}: rise is still held`).toBe(true);
      button(rise.does).dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 1 }));
      expect(input.take().keys?.has('up'), `${type}: let go`).toBe(false);
    }
  });

  it('gives every fly key a button that does this', () => {
    for (const k of FLY_KEYS) {
      log = [];
      const b = button(k.does);
      key(b, 'keydown', ' ');
      key(b, 'keyup', ' ');
      expect(log, k.does).toEqual([`keydown ${k.codes[0]}`, `keyup ${k.codes[0]}`]);
    }
  });
});
