// The help legend's pictures follow the device pixel ratio (PR #440, demo.spec "a display change while the legend is
// open"): a ratio that changes with no resize event to say so (the window's size and its ratio can change in separate
// steps) still rebuilds them at the new ratio, keyboard focus kept. Vitest has no DOM: a stub document and matchMedia.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Legend } from '../../../web/src/ui/legend.js';

class El {
  children: El[] = [];
  parent: El | null = null;
  textContent = '';
  className = '';
  id = '';
  type = '';
  hidden = false;
  width = 0;
  height = 0;
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly classList = {
    add: (...c: string[]) => { for (const x of c) if (!this.classes().includes(x)) this.className = `${this.className} ${x}`.trim(); },
    contains: (c: string) => this.classes().includes(c),
  };
  constructor(readonly tag: string) {}
  classes(): string[] { return this.className.split(' ').filter(Boolean); }
  private adopt(c: El[]) { for (const x of c) { x.parent?.remove.call(x); x.parent = this; } return c; }
  append(...c: (El | string)[]) { this.children.push(...this.adopt(c.filter((x): x is El => typeof x !== 'string'))); }
  prepend(...c: El[]) { this.children.unshift(...this.adopt(c)); }
  replaceChildren(...c: El[]) { this.children = []; this.append(...c); }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null; } }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v); }
  removeAttribute(k: string) { delete this.attrs[k]; }
  hasAttribute(k: string) { return k in this.attrs; }
  addEventListener() {}
  focus() { page.active = this; }
  contains(n: unknown): boolean { return n === this || this.children.some((c) => c.contains(n)); }
  getContext() { return null; }
  all(): El[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(sel: string): El[] {
    if (sel === '.bitmap-host') return this.all().filter((e) => e.classList.contains('bitmap-host'));
    if (sel === ':scope > .sr') return this.children.filter((e) => e.classList.contains('sr'));
    if (sel === ':scope > canvas.bitmap') return this.children.filter((e) => e.tag === 'canvas' && e.classList.contains('bitmap'));
    const key = /^\[data-key="(.+)"\]$/.exec(sel)?.[1];
    if (key) return this.all().filter((e) => e.dataset['key'] === key);
    throw new Error(`fake querySelectorAll: ${sel}`);
  }
  querySelector(sel: string): El | null { return this.querySelectorAll(sel)[0] ?? null; }
}

let page: { active: El | null; dpr: number; queries: { query: string; listeners: (() => void)[] }[] };

beforeEach(() => {
  page = { active: null, dpr: 1, queries: [] };
  const win = {
    get devicePixelRatio() { return page.dpr; },
    matchMedia: (query: string) => {
      const q = { query, listeners: [] as (() => void)[] };
      page.queries.push(q);
      return { addEventListener: (_: string, fn: () => void) => q.listeners.push(fn), removeEventListener: (_: string, fn: () => void) => { q.listeners = q.listeners.filter((x) => x !== fn); } };
    },
  };
  vi.stubGlobal('window', win);
  vi.stubGlobal('devicePixelRatio', 1);
  Object.defineProperty(globalThis, 'devicePixelRatio', { configurable: true, get: () => page.dpr });
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  vi.stubGlobal('HTMLElement', El);
  vi.stubGlobal('HTMLButtonElement', class {});
  vi.stubGlobal('HTMLAnchorElement', class {});
  vi.stubGlobal('document', { get activeElement() { return page.active; }, createElement: (t: string) => new El(t) });
});
afterEach(() => { vi.unstubAllGlobals(); });

/** The first legend picture's width in device px: 13 icon px at 2 CSS px each, times the ratio it was drawn at. */
const pictureWidth = (root: El) => root.all().find((e) => e.tag === 'canvas' && e.classList.contains('icon'))!.width;

describe('the help legend at a new device pixel ratio', () => {
  it('rebuilds its pictures when the ratio changes with no resize event, and keeps keyboard focus on the same control', () => {
    const root = new El('aside');
    root.id = 'help-panel';
    root.hidden = true;
    const legend = new Legend({ root: root as unknown as HTMLElement, toggles: [], titleId: 'help-panel-title' });
    legend.open();
    expect(pictureWidth(root)).toBe(26);
    expect(page.active?.dataset['key']).toBe('close');
    // a 200% zoom: the ratio is 2, and the media query for 1dppx no longer matches; no resize handler runs
    page.dpr = 2;
    const armed = page.queries.filter((q) => q.listeners.length > 0);
    expect(armed.map((q) => q.query)).toEqual(['(resolution: 1dppx)']);
    for (const fn of armed[0]!.listeners.slice()) fn();
    expect(pictureWidth(root)).toBe(52);
    expect(page.active?.dataset['key']).toBe('close');
    // re-armed at the new ratio, so the way back is caught too
    expect(page.queries.filter((q) => q.listeners.length > 0).map((q) => q.query)).toEqual(['(resolution: 2dppx)']);
  });
});
