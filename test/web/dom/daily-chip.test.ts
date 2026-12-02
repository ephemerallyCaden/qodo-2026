// #205: the daily mission chip against a small fake document: a button until it's done, then plain text;
// hidden with no mission; text only through textContent; and its checks refuse a malformed answer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyView } from '../../../src/core/contract/daily.js';
import { checkDaily, DailyChip, dailyText } from '../../../web/src/mission/daily.js';

class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  id = '';
  hidden = false;
  type = '';
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, (() => void)[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  addEventListener(t: string, fn: () => void) { this.on.set(t, [...(this.on.get(t) ?? []), fn]); }
  contains() { return false; }
  focus() {}
}
const hud = new FakeEl('div');
beforeEach(() => { hud.children = []; vi.stubGlobal('document', { activeElement: null, body: new FakeEl('body'), createElement: (t: string) => new FakeEl(t), getElementById: () => hud }); });
afterEach(() => { vi.unstubAllGlobals(); });

const view = (done: boolean, why: 'foggiest' | 'changed' = 'foggiest'): DailyView => ({ schemaVersion: 'daily.1', day: '2026-12-02', head: 'a'.repeat(40), done,
  mission: { fileId: 'f_00000000000a', path: 'src/sync/queue.ts', home: 'd_000000000001', why } });

describe('the daily mission chip (#205)', () => {
  it('is a button that starts the mission, then plain text once done; hidden without one', () => {
    const started: string[] = [];
    const chip = new DailyChip((m) => started.push(m.path));
    const el = hud.children[0]!;
    expect(el.id).toBe('daily');
    expect(el.hidden).toBe(true);
    chip.set(view(false));
    expect(el.hidden).toBe(false);
    const b = el.children[0]!;
    expect(b.tag).toBe('button');
    expect(b.textContent).toBe("Today's mission: chart src/sync/queue.ts");
    for (const fn of b.on.get('click') ?? []) fn();
    expect(started).toEqual(['src/sync/queue.ts']);
    chip.set(view(true));
    expect(el.children[0]!.tag).toBe('p');
    expect(el.children[0]!.textContent).toBe("Today's mission done: src/sync/queue.ts");
    chip.set({ ...view(false), mission: null });
    expect(el.hidden).toBe(true);
    chip.set(null);
    expect(el.hidden).toBe(true);
  });
  it('says why it was picked, and never counts days', () => {
    expect(dailyText(view(false, 'changed'))!.name).toContain('changed most recently by someone else');
    expect(JSON.stringify([dailyText(view(false)), dailyText(view(true))])).not.toMatch(/streak|day \d|days in a row/i);
  });
  it('checks the answer', () => {
    expect(checkDaily(view(false)).ok).toBe(true);
    expect(checkDaily({ ...view(false), mission: null }).ok).toBe(true);
    expect(checkDaily({ ...view(false), day: 'today' }).ok).toBe(false);
    expect(checkDaily({ ...view(false), mission: { ...view(false).mission, why: 'random' } }).ok).toBe(false);
    expect(checkDaily({ ...view(false), done: 'yes' }).ok).toBe(false);
  });
});
