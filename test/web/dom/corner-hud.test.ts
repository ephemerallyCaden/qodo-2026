// Map chrome C's count chips (web/src/ui/corner-hud.ts) repaint on every change their drawing depends on: the count,
// the scale, the tour, and the reader's font and contrast (PR #440 bar-raiser: a font or contrast change left them in
// the old one). Vitest has no DOM, so the document is a stub that records what is built.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  hidden = false;
  type = '';
  tabIndex = -1;
  width = 0;
  height = 0;
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  readonly classList = {
    add: (c: string) => { if (!this.className.split(' ').includes(c)) this.className = `${this.className} ${c}`.trim(); },
    toggle: (c: string, on?: boolean) => { const has = this.className.split(' ').includes(c); if (on ?? !has) this.classList.add(c); else this.className = this.className.split(' ').filter((x) => x !== c).join(' '); },
  };
  constructor(readonly tag: string) {}
  get childElementCount(): number { return this.children.length; }
  append(...c: FakeEl[]) { this.children.push(...c); }
  prepend(...c: FakeEl[]) { this.children.unshift(...c); }
  insertBefore(c: FakeEl) { this.children.push(c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v); }
  addEventListener() {}
  getContext() { return null; }
  getBoundingClientRect() { return { left: 1280, top: 0, right: 1280, bottom: 0, width: 0, height: 0 }; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
}

beforeEach(() => {
  vi.stubGlobal('HTMLElement', FakeEl);
  vi.stubGlobal('MutationObserver', class { observe() {} });
  vi.stubGlobal('document', {
    documentElement: { dataset: {} as Record<string, string> },
    body: new FakeEl('body'),
    activeElement: null,
    getElementById: () => null,
    querySelector: () => null,
    createElement: (tag: string) => new FakeEl(tag),
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('the corner HUD\'s count chips (map chrome C)', () => {
  it('repaint when the reader\'s font or contrast changes, not only on a count or scale', async () => {
    const { setPref } = await import('../../../web/src/ui/prefs.js');
    const { CornerHud } = await import('../../../web/src/ui/corner-hud.js');
    const hud = new CornerHud(new FakeEl('div') as unknown as HTMLElement);
    hud.wire({ next: () => {}, review: () => {}, counts: () => ({ drones: 2, crew: 0, debris: 0 }), pick: () => {} });
    const chip = (hud.elements as unknown as FakeEl[]).find((e) => e.dataset['kind'] === 'drones')!;
    const text = () => chip.all().some((e) => e.className.split(' ').includes('ui-text'));
    expect(chip.hidden).toBe(false);
    expect(text(), 'the bitmap font: canvases, no DOM text').toBe(false);
    setPref('font', 'plain');
    expect(text(), 'a reading font: its count is DOM text in that font').toBe(true);
    const drawn = chip.children;
    setPref('contrast', 'high');
    expect(chip.children, 'high contrast repaints it (its dim words in cream)').not.toBe(drawn);
    setPref('font', 'pixel');
    expect(text()).toBe(false);
  });
});
