// #440 (review of 4ab5ca43): where the side card leaves no room for the connections panel (1024x768 at 200% text), the
// card steps aside while that panel is open. Following a row there (Enter) focuses the row's planet, and the focus opens
// the closed review card (live.ts openPlace → setFocus → Panel.select, whose render shows #panel). That is the focus
// moving, not the reader asking for the card: the connections panel stays open with the keyboard in it, and the review
// card stays stepped aside (live.ts covered(): nothing opens or reads behind it, Rule 1). A mission, drill or chain card
// opened meanwhile still closes it (the latest asked for wins). A row that leads to the star (a root file, an unmatched
// test) opens the star's review card, whose list takes the keyboard as it renders (openPlace → Panel.show): the
// connections panel takes it back, at every size, so it is never left on a card that then steps aside. The real
// ConnectionsPanel and CardResize against one small fake document, whose MutationObserver calls back a microtask after a
// watched element's `hidden` changes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectionsPanel } from '../../../web/src/connections/panel.js';
import { miniLayout } from '../../fixtures/contract/mini.js';
import type { ConnFile } from '../../../web/src/connections/model.js';
import { COCHANGE, FOG, homeName, IMPORTS, README, VIEW } from '../../fixtures/connections.js';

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

/** The page at `width` px and `text`% text: the review card closed, the connections panel open on `start` (fog.ts) from the tree. */
async function page(width: number, text: '100' | '200', start: ConnFile = FOG) {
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
  const reviewClose = new FakeEl('button');
  review.append(reviewClose);
  const focused: string[] = [];
  const connections = new ConnectionsPanel({ client: { imports: async () => IMPORTS }, cochange: () => COCHANGE, homeName, homeLook: () => null,
    // live.ts: openPlace focuses the row's planet (setFocus → Panel.select), which shows the closed review card; a star or
    // moonlet place goes home to the star instead, and Panel.show renders the star's list, which takes the keyboard
    // (panel.ts render('list'): its first file, else its close button)
    focus: (f, place) => {
      focused.push(f.path);
      review.hidden = false;
      if (place.kind === 'star' || place.kind === 'moonlet') reviewClose.focus();
    },
    announce: () => {}, release: () => {} });
  connections.setLayout(miniLayout);
  const { CardResize } = await import('../../../web/src/ui/card-resize.js');
  const resize = new CardResize({ changed: () => {}, crowdedOut: () => connections.close(false) }); // as live.ts wires it
  connections.open(start);
  await settle();
  return { root, review, reviewClose, connections, resize, focused };
}

/** `key` on the focused row, as a keydown bubbling from it would. */
const press = (root: FakeEl, key: string) => { for (const fn of root.on.get('keydown') ?? []) fn({ key, altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} }); };
/** Enter on the focused row. */
const enter = (root: FakeEl) => press(root, 'Enter');
/** The row for `path`. */
const rowOf = (root: FakeEl, path: string) => root.all().find((e) => e.className.startsWith('row') && e.getAttribute('aria-label')?.startsWith(`${path},`));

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

  // #440 review L1: the review card's openers (live.ts closeCards: review next file, the count, REVIEW ITS FILES, a
  // territory click) and a star click on the map ask for the card while it is still closed, so nothing is crowded yet:
  // closeCrowding asks whether it would be once open (wouldCrowd), never whether it is now (crowded)
  it('an opener of the closed review card closes the connections panel it would crowd out once open (1024x768, 200%)', async () => {
    const { root, review, resize } = await page(1024, '200');
    expect(review.hidden, 'the review card is closed').toBe(true);
    expect(resize.crowded, 'so nothing is crowded yet: asking crowded would close nothing').toBe(false);
    resize.closeCrowding();
    expect(root.hidden, 'the connections panel closes: the card asked for shows').toBe(true);
  });

  it('where there\'s room (1280x720, 100%), an opener of the review card leaves the connections panel open', async () => {
    const { root, resize } = await page(1280, '100');
    resize.closeCrowding();
    expect(root.hidden).toBe(false);
  });

  // #440 review M1: a row whose file is on the star (README.md, a root file: a moonlet) opens the star's review card,
  // whose list takes the keyboard as it renders; where crowded, card.css then steps that card aside, and the keyboard
  // would be left on a hidden element with the connections panel still open
  for (const [width, text, crowded] of [[1024, '200', true], [1280, '100', false]] as const) {
    it(`Enter on a row that leads to the star keeps the keyboard in the connections panel (${width}, ${text}%)`, async () => {
      const { root, review, reviewClose, resize, focused } = await page(width, text);
      press(root, 'ArrowRight'); // the out column: territory.ts, then README.md
      while (doc.activeElement !== rowOf(root, README.path) && root.contains(doc.activeElement)) press(root, 'ArrowDown');
      expect(doc.activeElement, 'on the README.md row').toBe(rowOf(root, README.path));
      enter(root);
      await settle();
      expect(focused).toEqual([README.path]);
      expect(review.hidden, 'the star\'s review card opened').toBe(false);
      expect(root.hidden, 'the connections panel stays open').toBe(false);
      expect(doc.activeElement, 'not on the review card\'s control').not.toBe(reviewClose);
      expect(root.contains(doc.activeElement), 'the keyboard is back in the connections panel').toBe(true);
      expect(resize.crowded, crowded ? 'stepped aside: covered(), nothing opens or reads behind it (Rule 1)' : 'room for both').toBe(crowded);
      press(root, 'Backspace'); // and the keys still reach it
      await settle();
      expect(focused).toEqual([README.path, FOG.path]);
      expect(root.contains(doc.activeElement)).toBe(true);
    });

    it(`Backspace back to a file on the star keeps the keyboard in the connections panel (${width}, ${text}%)`, async () => {
      const { root, review, reviewClose, focused } = await page(width, text, README);
      expect(doc.activeElement, 'README.md\'s first row: fog.ts, which imports it').toBe(rowOf(root, FOG.path));
      enter(root); // to fog.ts, on a planet: the focus moves, the review card takes no keys
      await settle();
      press(root, 'Backspace'); // back to README.md: the star's review card
      await settle();
      expect(focused).toEqual([FOG.path, README.path]);
      expect(review.hidden).toBe(false);
      expect(root.hidden, 'the connections panel stays open').toBe(false);
      expect(doc.activeElement).not.toBe(reviewClose);
      expect(root.contains(doc.activeElement), 'the keyboard is back in the connections panel').toBe(true);
    });
  }
});
