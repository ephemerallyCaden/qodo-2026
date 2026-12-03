// Follow-up D: the side card's width handle (web/src/ui/card-resize.ts) against a small fake document. It sits on the
// shown card's map-side edge as a separator with its value; the arrow keys, Home and End and a drag set the width,
// clamped, and the prefs record keeps it (--card-w on the page). Vitest has no DOM, so the document is a stub.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (e: Record<string, unknown>) => void;
class FakeEl {
  children: FakeEl[] = [];
  id = '';
  className = '';
  textContent = '';
  hidden = false;
  type = '';
  tabIndex = -1;
  rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly on = new Map<string, Handler[]>();
  /** Code is open in it (a diff, a file): querySelector finds it. */
  code = false;
  constructor(readonly tag: string) {}
  querySelector() { return this.code ? this : null; }
  append(...c: FakeEl[]) { this.children.push(...c); }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v); }
  addEventListener(type: string, fn: Handler) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  fire(type: string, e: Record<string, unknown> = {}) { for (const fn of this.on.get(type) ?? []) fn({ preventDefault: () => {}, ...e }); }
  getBoundingClientRect() { return this.rect; }
  setPointerCapture() {}
}

let panel: FakeEl;
let rootStyle: Map<string, string>;
let saved: string | null;
beforeEach(() => {
  panel = new FakeEl('aside');
  // the review card at its default 440 px, docked right under the HUD at 1280×720
  panel.rect = { left: 832, top: 56, right: 1272, bottom: 600, width: 440, height: 544 };
  rootStyle = new Map();
  saved = null;
  const body = new FakeEl('body');
  vi.stubGlobal('innerWidth', 1280);
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_: string, v: string) => { saved = v; } });
  vi.stubGlobal('document', {
    body,
    documentElement: { dataset: {}, style: { setProperty: (k: string, v: string) => { rootStyle.set(k, v); }, removeProperty: (k: string) => { rootStyle.delete(k); }, getPropertyValue: (k: string) => rootStyle.get(k) ?? '' } },
    createElement: (tag: string) => new FakeEl(tag),
    getElementById: (id: string) => (id === 'panel' ? panel : null),
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function handle() {
  const prefs = await import('../../../web/src/ui/prefs.js');
  prefs.startPrefs('');
  const { CardResize } = await import('../../../web/src/ui/card-resize.js');
  let changed = 0;
  const r = new CardResize({ changed: () => { changed++; } });
  return { h: r.handle as unknown as FakeEl, prefs, changed: () => changed };
}

describe('the side card\'s width handle (follow-up D)', () => {
  it('is a separator on the shown card\'s map-side edge, with its value and bounds', async () => {
    const { h } = await handle();
    expect(h.hidden).toBe(false);
    expect(h.attrs['role']).toBe('separator');
    expect(h.attrs['aria-orientation']).toBe('vertical');
    expect(h.tabIndex).toBe(0);
    expect([h.attrs['aria-valuemin'], h.attrs['aria-valuemax'], h.attrs['aria-valuenow']]).toEqual(['440', '896', '440']);
    expect(h.style['left']).toBe('826px'); // just inside the map, on the card's left edge
    expect(rootStyle.get('--card-max')).toBe('896px');
  });

  it('takes the arrow keys, Home and End, clamped, and keeps the width in the prefs record', async () => {
    const { h, prefs, changed } = await handle();
    h.fire('keydown', { key: 'ArrowLeft' }); // wider: the handle is on the left edge
    expect(prefs.getPref('cardWidth')).toBe(456);
    expect(rootStyle.get('--card-w')).toBe('456px');
    expect(JSON.parse(saved!).cardWidth).toBe(456);
    expect(changed()).toBeGreaterThan(0); // the map redraws so its labels clear the card
    panel.rect = { ...panel.rect, left: 816, width: 456 };
    h.fire('keydown', { key: 'ArrowLeft', shiftKey: true });
    expect(prefs.getPref('cardWidth')).toBe(456 + 64);
    h.fire('keydown', { key: 'End' });
    expect(prefs.getPref('cardWidth')).toBe(896); // 70% of the window
    h.fire('keydown', { key: 'Home' });
    expect(prefs.getPref('cardWidth')).toBe(440);
    panel.rect = { ...panel.rect, left: 832, width: 440 };
    h.fire('keydown', { key: 'ArrowRight' }); // never narrower than the card's own 440 px
    expect(prefs.getPref('cardWidth')).toBe(440);
  });

  it('follows a drag live and keeps the width once, when the drag ends, clamped to the window', async () => {
    const { h, prefs } = await handle();
    h.fire('pointerdown', { button: 0, pointerId: 1, clientX: 832 });
    h.fire('pointermove', { pointerId: 1, clientX: 600 });
    expect(rootStyle.get('--card-w')).toBe('672px'); // 1272 - 600
    expect(saved, 'not written while dragging').toBeNull();
    h.fire('pointermove', { pointerId: 1, clientX: 100 });
    expect(rootStyle.get('--card-w')).toBe('896px'); // at most 70% of 1280
    h.fire('pointerup', { pointerId: 1, clientX: 500 });
    expect(prefs.getPref('cardWidth')).toBe(772);
    expect(JSON.parse(saved!).cardWidth).toBe(772);
  });

  it('keeps nothing in test mode (?test=1): the reader\'s saved record is never touched', async () => {
    const prefs = await import('../../../web/src/ui/prefs.js');
    prefs.startPrefs('?test=1');
    const { CardResize } = await import('../../../web/src/ui/card-resize.js');
    const h = new CardResize({ changed: () => {} }).handle as unknown as FakeEl;
    h.fire('keydown', { key: 'ArrowLeft' });
    expect(prefs.getPref('cardWidth')).toBe(456); // this page only
    expect(saved).toBeNull();
  });

  it('is kept in the prefs record only as a whole width in range; anything else reads as the default', async () => {
    const prefs = await import('../../../web/src/ui/prefs.js');
    const store = (rec: unknown) => ({ getItem: (k: string) => (k === prefs.PREFS_KEY ? JSON.stringify(rec) : null) });
    expect(prefs.CARD_WIDTH_MIN).toBe(440);
    for (const ok of [null, 440, 640, 4000]) expect(prefs.validCardWidth(ok)).toBe(true);
    for (const bad of [439, 4001, 600.5, '600', NaN, Infinity, -1, true, {}]) expect(prefs.validCardWidth(bad)).toBe(false);
    const v = prefs.readPrefs(store({ v: 1, cardWidth: 720 })).cardWidth;
    expect(v).toBe(720);
    expect(prefs.readPrefs(store({ v: 1, cardWidth: '720px' })).cardWidth).toBeNull();
    expect(prefs.readPrefs(store({ v: 1, cardWidth: 100 })).cardWidth).toBeNull();
  });

  it('follows a mission, drill or chain card made after it, in the review card\'s place, and comes back to the review card (#440 video capture)', async () => {
    // ResizeObserver and MutationObserver stand-ins: what each watches, and a way to call them as the page would
    const sizes: { cb: () => void; els: Set<unknown> }[] = [];
    const adds: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class { private readonly els = new Set<unknown>(); constructor(cb: () => void) { sizes.push({ cb, els: this.els }); } observe(e: unknown) { this.els.add(e); } });
    vi.stubGlobal('MutationObserver', class { constructor(cb: (records: unknown[]) => void) { adds.push(() => cb([])); } observe() {} });
    const resized = (e: FakeEl) => { for (const s of sizes) if (s.els.has(e)) s.cb(); };
    let mission: FakeEl | null = null;
    (document as unknown as { getElementById: (id: string) => FakeEl | null }).getElementById = (id) => (id === 'panel' ? panel : id === 'mission' ? mission : null);
    const { h } = await handle();
    expect(h.style['left']).toBe('826px'); // on the review card
    expect(rootStyle.get('--side-card-w'), 'the connections panel docks beside this width').toBe('440px');
    // a mission opens for the first time: its card is made now and stands in the review card's place, wider (code open)
    mission = new FakeEl('aside');
    mission.rect = { left: 632, top: 56, right: 1272, bottom: 600, width: 640, height: 544 };
    panel.rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; // hidden by card.css while the mission shows
    for (const cb of adds) cb(); // the page gained a card
    expect(h.style['left'], 'on the mission card\'s own edge, not through its text').toBe('626px');
    // its file opens: it grows, and the handle follows its edge
    mission.rect = { ...mission.rect, left: 376, width: 896 };
    resized(mission);
    expect(h.style['left']).toBe('370px');
    expect(h.attrs['aria-valuenow']).toBe('896');
    expect(rootStyle.get('--side-card-w')).toBe('896px');
    // the mission ends: the review card is back, and so is the handle on it
    mission.hidden = true;
    panel.rect = { left: 832, top: 56, right: 1272, bottom: 600, width: 440, height: 544 };
    resized(mission);
    expect(h.style['left']).toBe('826px');
    expect(h.hidden).toBe(false);
  });

  it('marks the side crowded where a connections panel would not fit beside the card, and lets a card opened then close it (#440 render: fonts.spec at 1024x768)', async () => {
    const shows: ((records: { target: unknown }[]) => void)[] = [];
    vi.stubGlobal('ResizeObserver', class { observe() {} });
    vi.stubGlobal('MutationObserver', class { private readonly cb: (r: { target: unknown }[]) => void; constructor(cb: (r: { target: unknown }[]) => void) { this.cb = cb; } observe(_: unknown, o?: { attributes?: boolean }) { if (o?.attributes) shows.push(this.cb); } });
    vi.stubGlobal('innerWidth', 1024);
    const connections = new FakeEl('aside');
    let mission: FakeEl | null = null;
    (document as unknown as { getElementById: (id: string) => FakeEl | null }).getElementById = (id) =>
      (id === 'panel' ? panel : id === 'connections' ? connections : id === 'mission' ? mission : null);
    const dataset = (document as unknown as { documentElement: { dataset: Record<string, string> } }).documentElement.dataset;
    const prefs = await import('../../../web/src/ui/prefs.js');
    prefs.startPrefs('');
    const { CardResize } = await import('../../../web/src/ui/card-resize.js');
    let out = 0;
    const r = new CardResize({ changed: () => {}, crowdedOut: () => { out++; connections.hidden = true; } });
    expect(dataset['sideCrowded'], '1024 at 100%, the list: 552 px beside the card').toBeUndefined();
    panel.code = true; // a diff opens: 512 px, 480 beside it
    r.place();
    expect(dataset['sideCrowded']).toBeUndefined();
    prefs.setPref('textSize', '200'); // 880 px: 112 px beside it, too narrow at 200%
    expect(dataset['sideCrowded'], 'card.css steps the card aside while the connections panel is open').toBe('');
    expect(out, 'nothing closes the connections panel for a text size').toBe(0);
    // a mission opens meanwhile (its own card, asked for): it wins, and the connections panel closes
    mission = new FakeEl('aside');
    mission.hidden = true;
    r.place(); // the page gained it: now watched
    mission.hidden = false;
    for (const cb of shows) cb([{ target: mission }]);
    expect(out).toBe(1);
    expect(connections.hidden).toBe(true);
    prefs.setPref('textSize', '100');
    expect(dataset['sideCrowded'], 'room again at 100%').toBeUndefined();
  });

  it('says whether the review card would crowd the connections panel out while it is still closed, for its openers (#440 review: live.ts closeCards)', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} });
    vi.stubGlobal('innerWidth', 1024);
    panel.hidden = true; // closed, as it starts (map chrome C)
    const dataset = (document as unknown as { documentElement: { dataset: Record<string, string> } }).documentElement.dataset;
    const prefs = await import('../../../web/src/ui/prefs.js');
    prefs.startPrefs('');
    const { CardResize } = await import('../../../web/src/ui/card-resize.js');
    const r = new CardResize({ changed: () => {} });
    expect(r.wouldCrowd(), '1024 at 100%: 480 px beside its diff').toBe(false);
    prefs.setPref('textSize', '200');
    expect(r.crowded, 'no card open, so nothing is crowded yet').toBe(false);
    expect(dataset['sideCrowded']).toBeUndefined();
    expect(r.wouldCrowd(), '880 px once open: 112 px beside it').toBe(true);
    vi.stubGlobal('innerWidth', 1280);
    prefs.setPref('textSize', '100');
    expect(r.wouldCrowd(), '1280 at 100%').toBe(false);
  });

  it('decides the crowding from where card.css puts the card, not its drawn box, which is empty while it steps aside: a kept width never flips it on each pass (#440 review)', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} });
    vi.stubGlobal('innerWidth', 1024);
    // the corner HUD at the top left; at 150% even the card's narrowest (660 px) reaches it, so the card opens under it
    // (hud.ts: --hud-bottom at its bottom) and the corner doesn't bound its width
    const corner = new FakeEl('div');
    corner.rect = { left: 8, top: 8, right: 400, bottom: 120, width: 392, height: 112 };
    rootStyle.set('--hud-bottom', '120px');
    const connections = new FakeEl('aside'); // open
    (document as unknown as { getElementById: (id: string) => FakeEl | null }).getElementById = (id) =>
      (id === 'panel' ? panel : id === 'connections' ? connections : id === 'uncharted' ? corner : null);
    const dataset = (document as unknown as { documentElement: { dataset: Record<string, string> } }).documentElement.dataset;
    // card.css: the kept width within [660, --card-max], under the HUD; not drawn while crowded with the connections panel open
    panel.getBoundingClientRect = () => {
      if ('sideCrowded' in dataset) return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
      const w = Math.max(660, Math.min(716, parseInt(rootStyle.get('--card-max') ?? '716', 10)));
      return { left: 1016 - w, top: 128, right: 1016, bottom: 700, width: w, height: 572 };
    };
    const prefs = await import('../../../web/src/ui/prefs.js');
    prefs.startPrefs('');
    prefs.setPref('textSize', '150');
    prefs.setPref('cardWidth', 716); // dragged to 70% of the window: 276 px beside it, under 300 at 150%
    const { CardResize } = await import('../../../web/src/ui/card-resize.js');
    const r = new CardResize({ changed: () => {} });
    const passes = [dataset['sideCrowded']];
    for (let i = 0; i < 3; i++) { r.place(); passes.push(dataset['sideCrowded']); } // the ResizeObserver passes that follow
    expect(passes, 'crowded on every pass: the card stays stepped aside').toEqual(['', '', '', '']);
    expect(rootStyle.get('--card-max')).toBe('716px');
  });

  it('bounds the card by the corner HUD only where it docks beside it: at 720 px and narrower it is a bottom sheet (#440 review L4)', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} });
    // the corner HUD at the top left, reaching below the card's top edge (--hud-bottom unset: 48 + 8 px)
    const corner = new FakeEl('div');
    corner.rect = { left: 8, top: 8, right: 400, bottom: 200, width: 392, height: 192 };
    (document as unknown as { getElementById: (id: string) => FakeEl | null }).getElementById = (id) => (id === 'panel' ? panel : id === 'uncharted' ? corner : null);
    const prefs = await import('../../../web/src/ui/prefs.js');
    prefs.startPrefs('');
    const { CardResize } = await import('../../../web/src/ui/card-resize.js');
    const r = new CardResize({ changed: () => {} });
    expect(r.bounds().max, 'docked beside it at 1280: short of its right edge').toBe(1280 - 8 - 400 - 8);
    vi.stubGlobal('innerWidth', 700); // style.css, mission.css: a bottom sheet, nowhere near the corner HUD's band
    expect(r.bounds().max, '70% of the window, not cut short by the corner HUD').toBe(Math.floor(0.7 * 700));
    vi.stubGlobal('innerWidth', 720);
    expect(r.bounds().max).toBe(Math.floor(0.7 * 720));
    vi.stubGlobal('innerWidth', 721); // docked on the right again
    expect(r.bounds().max).toBe(Math.max(440, 721 - 8 - 400 - 8));
  });
});

