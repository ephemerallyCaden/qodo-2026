// The accessibility settings' keys in the prefs record (docs/features/accessibility-settings.md S5–S8, S11, S12):
// each checked on its own (a bad one is its default, the rest still apply), applied as html data attributes only
// away from their defaults (S10), ignored in test mode; the bitmap text's whole-pixel scale; the high-contrast
// colours (S7: every UI text colour at least 7:1 on space); and the keyboard list (S9) drawn from the same tables
// the view's key handler reads. Vitest has no DOM, so the document is a stub with just what the modules read.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { contrastColour, textPx, TEXT_SIZES } from '../../../web/src/settings/a11y.js';
import { LISTED_KEYS, SETTINGS_KEY } from '../../../web/src/settings/dialog.js';
import { UI_COLOURS } from '../../../web/src/ui/colours.js';
import { Input, VIEW_KEYS } from '../../../web/src/ui/input.js';
import { DEFAULT_PREFS, getPref, PREFS_KEY, readPrefs, setPref, startPrefs } from '../../../web/src/ui/prefs.js';

const record = (o: Record<string, unknown>) => JSON.stringify({ v: 1, ...o });
const store = (raw: string | null) => ({ getItem: () => raw, setItem: () => {} });

function page(raw: string | null) {
  const root = { dataset: {} as Record<string, string> };
  vi.stubGlobal('document', { documentElement: root });
  vi.stubGlobal('localStorage', store(raw));
  return root;
}
afterEach(() => {
  page(null);
  startPrefs('?test=1');
  vi.unstubAllGlobals();
});

describe('the accessibility keys (S11)', () => {
  it('default to the page as it was: 100% text, normal spacing and contrast, motion as the system says, nothing paused, flashes on', () => {
    // tier 2's keys have their own tests, beside their own modules' (camera-speed, reader, click-only)
    expect(DEFAULT_PREFS).toMatchObject({ font: 'pixel', textSize: '100', spacing: 'normal', contrast: 'normal', reduceMotion: null, pauseAnimation: false, noFlashes: false });
  });

  it('take every allowed value', () => {
    for (const textSize of TEXT_SIZES) expect(readPrefs(store(record({ textSize }))).textSize).toBe(textSize);
    expect(readPrefs(store(record({ spacing: 'wide', contrast: 'high', reduceMotion: false, pauseAnimation: true, noFlashes: true }))))
      .toEqual({ ...DEFAULT_PREFS, spacing: 'wide', contrast: 'high', reduceMotion: false, pauseAnimation: true, noFlashes: true });
    expect(readPrefs(store(record({ reduceMotion: true }))).reduceMotion).toBe(true);
  });

  it('check each key on its own: a bad one falls back to its default and the others still apply', () => {
    const bad = { textSize: 150, spacing: 'WIDE', contrast: true, reduceMotion: 'yes', pauseAnimation: 1, noFlashes: 'false' };
    for (const [key, value] of Object.entries(bad)) {
      const got = readPrefs(store(record({ font: 'plain', [key]: value, contrast: key === 'contrast' ? value : 'high' })));
      expect(got[key as keyof typeof got], `${key}: ${JSON.stringify(value)}`).toEqual(DEFAULT_PREFS[key as keyof typeof DEFAULT_PREFS]);
      expect(got.font, 'a good key beside it still applies').toBe('plain');
      if (key !== 'contrast') expect(got.contrast).toBe('high');
    }
    for (const textSize of ['', '125', '100%', '300', null, ['150']]) expect(readPrefs(store(record({ textSize }))).textSize, JSON.stringify(textSize)).toBe('100');
  });

  it('fall back to the defaults, without throwing, for a record that is not one', () => {
    for (const raw of ['', '{', 'null', '[]', JSON.stringify({ v: 2, contrast: 'high' }), JSON.stringify({ contrast: 'high' })]) {
      expect(readPrefs(store(raw)), raw).toEqual(DEFAULT_PREFS);
    }
    expect(readPrefs({ getItem: () => { throw new DOMException('blocked', 'SecurityError'); } })).toEqual(DEFAULT_PREFS);
  });

  it('show on the page as data attributes only away from their defaults, and test mode reads none', () => {
    const root = page(record({ textSize: '200', spacing: 'wide', contrast: 'high', noFlashes: true }));
    startPrefs('');
    expect(root.dataset).toEqual({ textSize: '200', spacing: 'wide', contrast: 'high' });
    expect(getPref('noFlashes')).toBe(true);
    setPref('textSize', '100');
    setPref('spacing', 'normal');
    setPref('contrast', 'normal');
    expect(root.dataset, 'every default: no attribute, the page as it was').toEqual({});
    const test = page(record({ textSize: '200', contrast: 'high', reduceMotion: true }));
    expect(startPrefs('?test=1')).toEqual(DEFAULT_PREFS);
    expect(test.dataset).toEqual({});
  });

  it('are saved in the one namespaced record', () => {
    const saved = new Map<string, string>();
    page(null);
    vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => { saved.set(k, v); } });
    startPrefs('');
    expect(setPref('reduceMotion', false)).toBe(true);
    expect(setPref('textSize', '150')).toBe(true);
    expect([...saved.keys()]).toEqual([PREFS_KEY]);
    expect(JSON.parse(saved.get(PREFS_KEY)!)).toEqual({ v: 1, ...DEFAULT_PREFS, reduceMotion: false, textSize: '150' });
  });
});

describe('text size in the bitmap font (S5)', () => {
  it('is the label scale at 100%, and at least one whole device px more at each larger size, never less than the one before', () => {
    for (const px of [1, 2, 3, 4, 6, 8]) {
      const steps = TEXT_SIZES.map((s) => textPx(px, s));
      expect(steps[0]).toBe(px);
      for (const n of steps) expect(Number.isInteger(n)).toBe(true);
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i]!).toBeGreaterThan(px);
        expect(steps[i]!).toBeGreaterThanOrEqual(steps[i - 1]!);
      }
    }
    expect(TEXT_SIZES.map((s) => textPx(2, s)), 'at 1280x720 (2 px per font px): three sizes').toEqual([2, 3, 4]);
  });
});

/** WCAG 2 contrast ratio of two #rrggbb colours. */
function ratio(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b2] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b2!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('high contrast (S7)', () => {
  it('draws every UI text colour at least 7:1 on space: the dim text, under 7:1, becomes the cream', () => {
    expect(ratio(UI_COLOURS.dim, UI_COLOURS.space), 'the default dim text is why').toBeLessThan(7);
    for (const role of ['ink', 'dim', 'accent', 'added', 'removed'] as const) {
      const c = contrastColour(UI_COLOURS[role], true);
      expect(ratio(c, UI_COLOURS.space), role).toBeGreaterThanOrEqual(7);
    }
    expect(contrastColour(UI_COLOURS.dim, true)).toBe(UI_COLOURS.dimHigh);
    expect(contrastColour(UI_COLOURS.dim, false), 'off: unchanged').toBe(UI_COLOURS.dim);
    expect(contrastColour(UI_COLOURS.accent, true), 'other colours: unchanged').toBe(UI_COLOURS.accent);
  });
});

describe('the keyboard list (S9)', () => {
  /** An Input on a fake element: the keydown listener it adds, and what each key press made it do. */
  function keys() {
    const listeners = new Map<string, (e: unknown) => void>();
    const did: string[] = [];
    const el = { addEventListener: (type: string, fn: (e: unknown) => void) => listeners.set(type, fn), focus() {}, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
    const input = new Input(el as unknown as HTMLElement, { wake: () => {}, click: () => {}, cycle: (d) => did.push(d > 0 ? 'next' : 'previous'), release: () => did.push('release'), home: () => did.push('home') });
    const press = (key: string, code = '') => {
      did.length = 0;
      listeners.get('keydown')!({ key, code, altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} });
      const held = [...(input.take().keys ?? [])];
      listeners.get('keyup')!({ key, code });
      return [...did, ...held];
    };
    return press;
  }

  it('lists what each key really does: the handler reads the same tables', () => {
    const press = keys();
    expect(press('w', 'KeyW')).toEqual(['forward']);
    expect(press('ArrowLeft', 'ArrowLeft')).toEqual(['left']);
    expect(press('r', 'KeyR')).toEqual(['up']);
    expect(press(']', 'BracketRight')).toEqual(['next']);
    expect(press('n', 'KeyN')).toEqual(['next']);
    expect(press('p', 'KeyP')).toEqual(['previous']);
    expect(press('Escape', 'Escape')).toEqual(['release']);
    expect(press('h', 'KeyH')).toEqual(['home']);
    expect(press('Home', 'Home')).toEqual(['home']);
    expect(press(SETTINGS_KEY.value, 'KeyO'), 'the settings key is the dialog\'s, not the view\'s').toEqual([]);
    expect(VIEW_KEYS.map((b) => `${b.keys.join(' ')}: ${b.does}`)).toEqual([
      'W ↑: fly forward', 'S ↓: fly back', 'A ←: fly left', 'D →: fly right', 'R: rise', 'F: fall',
      '] N: focus the next planet', '[ P: focus the previous planet', 'Esc: back to free flight', 'Home H: back to the start view',
    ]);
  });

  it('names every key once, and the settings key clashes with none of the view\'s', () => {
    const names = LISTED_KEYS.flatMap((b) => b.keys.map((k) => k.toLowerCase()));
    expect(new Set(names).size).toBe(names.length);
    expect(LISTED_KEYS.at(-1)).toBe(SETTINGS_KEY);
    expect(VIEW_KEYS.flatMap((b) => b.keys).map((k) => k.toLowerCase())).not.toContain(SETTINGS_KEY.value);
  });
});
