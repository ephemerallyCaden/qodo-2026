// The reader's prefs record (docs/features/accessibility-settings.md "Contract: the prefs record"; readable-fonts
// R5): one versioned JSON record, each key checked on its own, blocked or full storage, test mode, set and subscribe;
// the text a reading font draws (readable-fonts R3); and the vendored OpenDyslexic file being exactly the pinned,
// reviewed upstream one (R7, R8). Vitest has no DOM, so the document is a stub with just what the modules read.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PINNED_BINARIES } from '../../../.claude/skills/visual-proof/scripts/privacy.js';
import { UI_COLOURS } from '../../../web/src/ui/colours.js';
import { onFontChange, readingFont, uiText } from '../../../web/src/ui/font-pref.js';
import { DEFAULT_PREFS, defaultPref, FONTS, getPref, PREFS_KEY, PREFS_VERSION, readPrefs, setPref, startPrefs, subscribe, writePrefs } from '../../../web/src/ui/prefs.js';

const FONTS_DIR = join(import.meta.dirname, '../../../web/src/fonts');
const record = (o: Record<string, unknown>) => JSON.stringify(o);

/** A Storage stand-in over a map; `fail` makes a call throw as blocked or full storage does. */
function store(init: Record<string, string> = {}, fail: { get?: boolean; set?: boolean } = {}) {
  const m = new Map(Object.entries(init));
  return {
    m,
    getItem: (k: string) => { if (fail.get) throw new DOMException('blocked', 'SecurityError'); return m.get(k) ?? null; },
    setItem: (k: string, v: string) => { if (fail.set) throw new DOMException('full', 'QuotaExceededError'); m.set(k, v); },
  };
}

/** Just enough of a document: the root element's dataset, and elements that record their text, attributes and style. */
function page(local: unknown) {
  const root = { dataset: {} as Record<string, string> };
  vi.stubGlobal('document', {
    documentElement: root,
    createElement: (tag: string) => {
      const attrs: Record<string, string> = {};
      return { tag, textContent: '', className: '', style: {} as Record<string, string>, attrs, width: 0, height: 0,
        setAttribute: (k: string, v: string) => { attrs[k] = v; }, getContext: () => null };
    },
  });
  vi.stubGlobal('localStorage', local);
  return root;
}
afterEach(() => {
  vi.unstubAllGlobals();
  page(null);
  startPrefs('?test=1'); // back to the defaults for the next test
  vi.unstubAllGlobals();
});

describe('the prefs record (readable-fonts R5)', () => {
  it('is every default when there is none, it is not this version\'s object, its JSON is bad, or the read is refused', () => {
    expect(readPrefs(store())).toEqual(DEFAULT_PREFS);
    expect(readPrefs(null)).toEqual(DEFAULT_PREFS);
    expect(DEFAULT_PREFS.font).toBe('pixel'); // the accessibility settings' keys: a11y-prefs.test.ts
    for (const raw of ['', '{', 'null', '"dyslexic"', '[1]', record({ font: 'plain' }), record({ v: 2, font: 'plain' }), record({ v: '1', font: 'plain' })]) {
      expect(readPrefs(store({ [PREFS_KEY]: raw })), raw).toEqual(DEFAULT_PREFS);
    }
    expect(readPrefs(store({ [PREFS_KEY]: record({ v: 1, font: 'plain' }) }, { get: true })), 'a blocked read').toEqual(DEFAULT_PREFS);
  });

  it('checks each key on its own: a bad one is its default, a good one applies, an unknown one is ignored', () => {
    for (const f of FONTS) expect(readPrefs(store({ [PREFS_KEY]: record({ v: PREFS_VERSION, font: f }) })).font).toBe(f);
    for (const bad of ['', 'comic-sans', 'PIXEL', 'dyslexic ', 1, null, ['plain']]) {
      expect(readPrefs(store({ [PREFS_KEY]: record({ v: 1, font: bad }) })).font, JSON.stringify(bad)).toBe('pixel');
    }
    expect(readPrefs(store({ [PREFS_KEY]: record({ v: 1, font: 'plain', future: 'x' }) }))).toEqual({ ...DEFAULT_PREFS, font: 'plain' });
  });

  it('is one namespaced record, written whole, and a refused write says so without throwing', () => {
    expect(PREFS_KEY).toMatch(/^commet\./);
    const s = store();
    expect(writePrefs(s, { ...DEFAULT_PREFS, font: 'dyslexic' })).toBe(true);
    expect(JSON.parse(s.m.get(PREFS_KEY)!)).toEqual({ v: PREFS_VERSION, ...DEFAULT_PREFS, font: 'dyslexic' });
    expect([...s.m.keys()]).toEqual([PREFS_KEY]);
    expect(writePrefs(store({}, { set: true }), { ...DEFAULT_PREFS, font: 'plain' }), 'a full storage').toBe(false);
    expect(writePrefs(null, { ...DEFAULT_PREFS, font: 'plain' }), 'no storage').toBe(false);
  });

  it('is applied at start as html[data-font], and a page whose storage throws on access starts with the defaults', () => {
    const root = page(store({ [PREFS_KEY]: record({ v: 1, font: 'plain' }) }));
    expect(startPrefs('')).toEqual({ ...DEFAULT_PREFS, font: 'plain' });
    expect([root.dataset['font'], getPref('font'), readingFont()]).toEqual(['plain', 'plain', true]);
    vi.unstubAllGlobals();
    const blocked = page(undefined);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
    try {
      expect(startPrefs('')).toEqual(DEFAULT_PREFS);
      expect(blocked.dataset['font']).toBeUndefined();
    } finally {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });

  it('takes an entry\'s own defaults (the demo\'s plain font) where the record has no choice, and a stored choice wins', () => {
    const demo = { font: 'plain' } as const;
    let root = page(store());
    expect(startPrefs('', demo)).toEqual({ ...DEFAULT_PREFS, font: 'plain' }); // a first visit
    expect([root.dataset['font'], readingFont(), defaultPref('font')]).toEqual(['plain', true, 'plain']);
    root = page(store({ [PREFS_KEY]: record({ v: 1, font: 'pixel' }) }));
    expect(startPrefs('', demo).font, 'a visitor who picked pixel keeps it').toBe('pixel');
    expect(root.dataset['font']).toBeUndefined();
    expect(defaultPref('font'), 'Reset still goes back to the page\'s own default').toBe('plain');
    page(store({ [PREFS_KEY]: record({ v: 1, textSize: '150' }) }));
    expect(startPrefs('', demo), 'a record without a font').toMatchObject({ font: 'plain', textSize: '150' });
    page(store());
    expect(startPrefs('', { font: 'comic' as never }).font, 'an invalid default is ignored').toBe('pixel');
    expect(startPrefs('').font, 'the product\'s default').toBe('pixel');
    expect(defaultPref('font')).toBe('pixel');
  });

  it('keeps the product\'s defaults in test mode, whatever the entry\'s own (goldens draw pixel)', () => {
    const root = page(store());
    expect(startPrefs('?test=1', { font: 'plain' })).toEqual(DEFAULT_PREFS);
    expect([root.dataset['font'], defaultPref('font')]).toEqual([undefined, 'pixel']);
  });

  it('is ignored in test mode (?test=1): nothing is read and the page has the defaults', () => {
    const s = store({ [PREFS_KEY]: record({ v: 1, font: 'dyslexic' }) });
    const get = vi.spyOn(s, 'getItem');
    const root = page(s);
    root.dataset['font'] = 'plain'; // whatever was there
    expect(startPrefs('?test=1')).toEqual(DEFAULT_PREFS);
    expect(root.dataset['font']).toBeUndefined();
    expect(get).not.toHaveBeenCalled();
    expect(startPrefs('?test=0').font).toBe('dyslexic'); // only the test hook's own value
  });

  it('writes nothing in test mode: a change there applies to the page only, and the saved record stays as it was (Qodo 4e22d2b4)', () => {
    const saved = record({ v: 1, font: 'dyslexic', textSize: '150' });
    const s = store({ [PREFS_KEY]: saved });
    const set = vi.spyOn(s, 'setItem');
    const root = page(s);
    startPrefs('?test=1');
    expect(setPref('font', 'plain'), 'not kept').toBe(false);
    expect(root.dataset['font'], 'the change still applies to this page').toBe('plain');
    expect(set).not.toHaveBeenCalled();
    expect(s.m.get(PREFS_KEY), 'the reader\'s record, untouched').toBe(saved);
    // a later visit without the test hook reads it and saves again
    startPrefs('');
    expect([getPref('font'), getPref('textSize')]).toEqual(['dyslexic', '150']);
    expect(setPref('textSize', '200')).toBe(true);
    expect(JSON.parse(s.m.get(PREFS_KEY)!)).toEqual({ v: 1, ...DEFAULT_PREFS, font: 'dyslexic', textSize: '200' });
  });

  it('sets one key: applied at once, saved, subscribers told; a value the key does not allow changes nothing', () => {
    const s = store();
    const root = page(s);
    startPrefs('');
    const told: string[] = [], fonts: string[] = [];
    const stop = subscribe((key, prefs) => told.push(`${key}=${prefs.font}`));
    onFontChange((f) => fonts.push(f));
    expect(setPref('font', 'dyslexic')).toBe(true);
    expect([root.dataset['font'], JSON.parse(s.m.get(PREFS_KEY)!)]).toEqual(['dyslexic', { v: 1, ...DEFAULT_PREFS, font: 'dyslexic' }]);
    expect(setPref('font', 'comic-sans' as 'plain')).toBe(false);
    expect(getPref('font')).toBe('dyslexic');
    expect(setPref('font', 'pixel')).toBe(true);
    expect(root.dataset['font']).toBeUndefined();
    stop();
    setPref('font', 'plain');
    expect(told).toEqual(['font=dyslexic', 'font=pixel']);
    expect(fonts).toEqual(['dyslexic', 'pixel', 'plain']);
    vi.unstubAllGlobals();
    const full = page(store({}, { set: true }));
    expect(setPref('font', 'dyslexic'), 'a write the browser refused').toBe(false);
    expect(full.dataset['font'], 'the change still applies to this page').toBe('dyslexic');
  });
});

describe('UI text in a reading font (readable-fonts R3)', () => {
  it("is the words as DOM text, the bitmap line's height, hidden from assistive tech unless it is the name itself", () => {
    page(store({ [PREFS_KEY]: record({ v: 1, font: 'dyslexic' }) }));
    startPrefs('');
    type El = { tag: string; textContent: string; className: string; style: Record<string, string>; attrs: Record<string, string> };
    const t = uiText('reduce motion', 4, 2, UI_COLOURS.ink) as unknown as El;
    expect([t.tag, t.textContent, t.className]).toEqual(['span', 'reduce motion', 'ui-text']);
    expect(t.style['fontSize']).toBe('12px'); // FONT_HEIGHT 6 × 4 device px per font px ÷ dpr 2
    expect(t.attrs['aria-hidden']).toBe('true');
    expect((uiText('files', 2, 1, UI_COLOURS.ink, true) as unknown as El).attrs['aria-hidden']).toBeUndefined();
    setPref('font', 'pixel');
    expect((uiText('files', 2, 1, UI_COLOURS.ink) as unknown as El).tag, 'pixel: the bitmap canvas').toBe('canvas');
  });
});

describe('the vendored OpenDyslexic (readable-fonts R7, R8)', () => {
  it('is the unmodified upstream v0.990 Regular, byte for byte the hash the privacy gate pins, with its licence beside it', () => {
    const bytes = readFileSync(join(FONTS_DIR, 'OpenDyslexic-Regular.woff2'));
    const sha = createHash('sha256').update(bytes).digest('hex');
    expect(bytes.length).toBe(103_336);
    expect(sha).toBe('0441bc21071e42db57c217f93fbc48d3b55a2987c02814c94dc93621c42e8695');
    expect(PINNED_BINARIES.has(sha), 'the gate pins exactly this file').toBe(true);
    expect([...PINNED_BINARIES.keys()], 'and nothing else').toEqual([sha]);
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('wOF2');
    const ofl = readFileSync(join(FONTS_DIR, 'OFL.txt'), 'utf8');
    expect(ofl).toContain('with Reserved Font Name OpenDyslexic');
    expect(ofl).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(readFileSync(join(FONTS_DIR, 'SOURCE.md'), 'utf8'), 'the source note names the same hash').toContain(sha);
  });
});
