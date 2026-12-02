// Click-only mode's fly buttons by keyboard or a switch (accessibility-settings.md T3, Qodo c5f9d870): Space or Enter
// held on a focused fly button holds its key on the map, let go on the key's release or when focus leaves; a click
// with no press before it (a screen reader's or a switch's "press") is a short nudge; a pointer's own click adds
// nothing. Vitest has no DOM, so the page is EventTargets with just what click-bar.ts touches.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clickBar, NUDGE_MS } from '../../../web/src/settings/click-bar.js';
import { FLY_KEYS } from '../../../web/src/ui/input.js';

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

describe('a fly button by keyboard (T3)', () => {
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
