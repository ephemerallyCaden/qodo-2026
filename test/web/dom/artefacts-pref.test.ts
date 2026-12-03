// The planet artefacts' pref and its settings switch (art-direction §9): off by default for `commet open`, on in the
// demo (its entry default through startPrefs), off in test mode whatever the entry's own, a stored choice wins; the
// Motion pane's "Glitch artefacts" switch sets it, shows it and resets it to the page's own default. Vitest has no
// DOM, so the document is a stub with just what the modules read.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { artefacts } from '../../../web/src/settings/artefacts.js';
import { SECTIONS } from '../../../web/src/settings/sections.js';
import { DEFAULT_PREFS, getPref, PREFS_KEY, PREFS_VERSION, startPrefs } from '../../../web/src/ui/prefs.js';

/** Elements that keep what the switch's builder sets on them, and the listeners it adds. */
class FakeEl {
  textContent = ''; className = ''; id = ''; type = ''; checked = false;
  children: FakeEl[] = []; attrs: Record<string, string> = {}; listeners: Record<string, () => void> = {};
  constructor(readonly tag: string) {}
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  append(...c: FakeEl[]) { this.children.push(...c); }
  get firstElementChild(): FakeEl | null { return this.children[0] ?? null; }
  addEventListener(t: string, fn: () => void) { this.listeners[t] = fn; }
}
const find = (e: FakeEl, tag: string): FakeEl | null => (e.tag === tag ? e : e.children.map((c) => find(c, tag)).find(Boolean) ?? null);
const text = (e: FakeEl): string => e.textContent + e.children.map(text).join('');

function page(record: Record<string, unknown> | null) {
  const m = new Map<string, string>(record ? [[PREFS_KEY, JSON.stringify({ v: PREFS_VERSION, ...record })]] : []);
  vi.stubGlobal('document', { documentElement: { dataset: {}, style: { setProperty() {}, removeProperty() {} } }, createElement: (t: string) => new FakeEl(t) });
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } });
  return m;
}
afterEach(() => { page(null); startPrefs('?test=1'); vi.unstubAllGlobals(); });

describe('the planet artefacts pref', () => {
  it('is off for `commet open`, on for the demo\'s first visit, and a stored choice wins either way', () => {
    expect(DEFAULT_PREFS.artefacts).toBe(false);
    page(null);
    expect(startPrefs('').artefacts).toBe(false); // the product
    expect(startPrefs('', { font: 'plain', artefacts: true }).artefacts).toBe(true); // the demo's entry default
    page({ artefacts: false });
    expect(startPrefs('', { artefacts: true }).artefacts, 'a visitor who turned them off keeps them off').toBe(false);
    page({ artefacts: true });
    expect(startPrefs('').artefacts).toBe(true);
    page({ artefacts: 'yes' });
    expect(startPrefs('', { artefacts: true }).artefacts, 'a bad value is the page\'s default').toBe(true);
  });

  it('is off in test mode, whatever the entry\'s own default or the record (goldens draw none)', () => {
    page({ artefacts: true });
    expect(startPrefs('?test=1', { artefacts: true }).artefacts).toBe(false);
  });
});

describe('the "Glitch artefacts" switch (settings, Motion pane)', () => {
  const section = () => {
    const s = SECTIONS.find((x) => { page(null); startPrefs(''); const row = x.build(() => {}) as unknown as FakeEl; return text(row).includes('Glitch artefacts'); });
    if (!s) throw new Error('no Glitch artefacts section');
    return s;
  };

  it('is a switch in the Motion pane that sets the pref, shows it, and resets to the page\'s own default', () => {
    const s = section();
    expect(s.pane).toBe('motion');
    page(null);
    startPrefs('', { artefacts: true }); // the demo
    const reports: string[] = [];
    const row = s.build((kept, what) => reports.push(`${kept} ${what}`)) as unknown as FakeEl;
    const box = find(row, 'input')!;
    expect(box.type).toBe('checkbox');
    expect(box.checked).toBe(true);
    box.checked = false;
    box.listeners['change']!();
    expect(getPref('artefacts')).toBe(false);
    expect(reports).toEqual(['true glitch artefacts']);
    artefacts.set(true);
    s.sync();
    expect(box.checked).toBe(true);
    artefacts.set(false);
    expect(s.reset()).toEqual([true]);
    expect(getPref('artefacts'), 'Reset: the demo\'s own default').toBe(true);
    startPrefs(''); // the product
    artefacts.set(true);
    s.reset();
    expect(getPref('artefacts'), 'Reset: the product\'s').toBe(false);
  });
});
