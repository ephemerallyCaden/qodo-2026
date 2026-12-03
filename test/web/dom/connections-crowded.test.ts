// #440 (review of 4ab5ca43): where the side card leaves no room for the connections panel (1024x768 at 200% text), the
// card steps aside while that panel is open. Following a row there (Enter) focuses the row's planet, and the focus opens
// the closed review card (live.ts openPlace → setFocus → Panel.select, whose render shows #panel). That is the focus
// moving, not the reader asking for the card: the connections panel stays open with the keyboard in it, and the review
// card stays stepped aside (live.ts covered(): nothing opens or reads behind it, Rule 1). A mission, drill or chain card
// opened meanwhile still closes it (the latest asked for wins). The real ConnectionsPanel and CardResize against one
// small fake document, whose MutationObserver calls back a microtask after a watched element's `hidden` changes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectionsPanel } from '../../../web/src/connections/panel.js';
import { miniLayout } from '../../fixtures/contract/mini.js';
import { COCHANGE, FOG, homeName, IMPORTS, VIEW } from '../../fixtures/connections.js';

type Records = { target: FakeEl }[];
/** The `hidden` watchers (MutationObserver with attributes), by element. */
const watchers = new Map<FakeEl, ((r: Records) => void)[]>();

/** Just enough of an element for both modules: children, text, attributes, listeners, focus, and a drawn box. */
class FakeEl {
  children: FakeEl[] = [];
  id = '';
  textContent = '';
  className = '';
  type = '';
  title = '';
  tabIndex = 0;
  readonly style: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, ((e: unknown) => void)[]>();
  /** The box card.css would draw; null: none. */
  box: () => { left: number; top: number; right: number; bottom: number; width: number; height: number } | null = () => null;
  private shut = true;
  constructor(readonly tag: string) {}
  get hidden(): boolean { return this.shut; }
  set hidden(v: boolean) {
    if (v === this.shut) return;
    this.shut = v;
    for (const cb of watchers.get(this) ?? []) queueMicrotask(() => cb([{ target: this }]));
  }
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute(k: string, v: string) { this.attrs.set(k, String(v)); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  addEventListener(type: string, fn: (e: unknown) => void) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  contains(x: unknown): boolean { return x === this || this.children.some((c) => c.contains(x)); }
  focus() { doc.activeElement = this; }
  click() { for (const fn of this.on.get('click') ?? []) fn({}); }
  querySelector() { return null; }
  getBoundingClientRect() { return this.box() ?? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
}

const els = new Map<string, FakeEl>();
const dataset: Record<string, string> = {};
const doc = {
  activeElement: null as FakeEl | null,
  body: new FakeEl('body'),
  documentElement: { dataset, style: { setProperty: () => {}, removeProperty: () => {}, getPropertyValue: () => '' } },
  createElement: (tag: string) => new FakeEl(tag),
  getElementById: (id: string) => els.get(id) ?? null,
};
const made = (id: string, hidden: boolean) => { const e = new FakeEl('aside'); e.id = id; e.hidden = hidden; els.set(id, e); return e; };

beforeEach(() => {
  els.clear();
  watchers.clear();
  for (const k of Object.keys(dataset)) delete dataset[k];
  doc.activeElement = null;
  vi.stubGlobal('document', doc);
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} });
  vi.stubGlobal('MutationObserver', class {
    constructor(private readonly cb: (r: Records) => void) {}
    observe(t: FakeEl, o?: { attributes?: boolean }) { if (o?.attributes) watchers.set(t, [...(watchers.get(t) ?? []), this.cb]); }
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

const settle = () => new Promise((r) => setTimeout(r, 0));

/** The page at `width` px and `text`% text: the review card closed, the connections panel open on fog.ts from the tree. */
async function page(width: number, text: '100' | '200') {
  vi.stubGlobal('innerWidth', width);
  const prefs = await import('../../../web/src/ui/prefs.js');
  prefs.startPrefs('');
  prefs.setPref('textSize', text);
  const root = made('connections', true);
  const review = made('panel', true); // the review card starts closed (map chrome C)
  const k = Number(text) / 100;
  // card.css: 440 px a text step (min the window), on the right under the HUD; not drawn while it steps aside
  review.box = () => {
    if (review.hidden || ('sideCrowded' in dataset && !root.hidden)) return null;
    const w = Math.min(440 * k, width - 16);
    return { left: width - 8 - w, top: 56, right: width - 8, bottom: 600, width: w, height: 544 };
  };
  const focused: string[] = [];
  const connections = new ConnectionsPanel({ client: { imports: async () => IMPORTS }, cochange: () => COCHANGE, homeName, homeLook: () => null,
    // live.ts: openPlace focuses the row's planet (setFocus → Panel.select), which shows the closed review card
    focus: (f) => { focused.push(f.path); review.hidden = false; },
    announce: () => {}, release: () => {} });
  connections.setLayout(miniLayout);
  const { CardResize } = await import('../../../web/src/ui/card-resize.js');
  const resize = new CardResize({ changed: () => {}, crowdedOut: () => connections.close(false) }); // as live.ts wires it
  connections.open(FOG);
  await settle();
  return { root, review, connections, resize, focused };
}

/** Enter on the focused row, as a keydown bubbling from it would. */
const enter = (root: FakeEl) => { for (const fn of root.on.get('keydown') ?? []) fn({ key: 'Enter', altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} }); };

describe('following a connections row where the side card leaves it no room (#440)', () => {
  it('focuses that place and keeps the connections panel open, the keyboard in it; the review card stays stepped aside (1024x768, 200%)', async () => {
    const { root, review, resize, focused } = await page(1024, '200');
    const row = root.all().find((e) => e.className.startsWith('row') && e.getAttribute('aria-label')?.startsWith(VIEW.path));
    expect(doc.activeElement, 'the keyboard starts on the first row: web/model/view.ts, on another planet').toBe(row);
    enter(root);
    await settle(); // the review card's `hidden` change reaches CardResize's observer
    expect(focused).toEqual([VIEW.path]);
    expect(root.hidden, 'the connections panel stays open').toBe(false);
    expect(root.contains(doc.activeElement), 'the keyboard stays in it, never dropped to <body>').toBe(true);
    expect(review.hidden, 'the focus opened the review card').toBe(false);
    expect(dataset['sideCrowded'], 'no room beside it: card.css steps it aside').toBe('');
    expect(review.getBoundingClientRect().height, 'not drawn').toBe(0);
    expect(resize.crowded, 'live.ts covered(): no diff opens or is marked read behind the connections panel').toBe(true);
    // a mission opened meanwhile was asked for: it wins, and the connections panel closes
    const mission = made('mission', true);
    resize.place(); // the page gained it: now watched
    mission.hidden = false;
    await settle();
    expect(root.hidden).toBe(true);
  });

  it('where there\'s room (1280x720, 100%), changes nothing: the review card shows beside the connections panel', async () => {
    const { root, review, resize } = await page(1280, '100');
    enter(root);
    await settle();
    expect(root.hidden).toBe(false);
    expect(root.contains(doc.activeElement)).toBe(true);
    expect(dataset['sideCrowded']).toBeUndefined();
    expect(resize.crowded).toBe(false);
    expect(review.getBoundingClientRect().width, 'drawn beside it').toBe(440);
  });
});
