// #205: the daily mission chip against a small fake document: a button until it's done, then plain text;
// hidden with no mission; text only through textContent; and its checks refuse a malformed answer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyView } from '../../../src/core/contract/daily.js';
import { checkDaily, DAILY_EVERY_MS, DailyChip, dailyText, refreshOnWake } from '../../../web/src/mission/daily.js';

class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  id = '';
  hidden = false;
  type = '';
  readonly dataset: Record<string, string> = {};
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
    // The first-run tour's card points at it while there is one to start.
    expect(el.dataset).toEqual({ tour: 'mission', tourText: 'chart src/sync/queue.ts, a short quiz on one file' });
    for (const fn of b.on.get('click') ?? []) fn();
    expect(started).toEqual(['src/sync/queue.ts']);
    chip.set(view(true));
    expect(el.children[0]!.tag).toBe('p');
    expect(el.children[0]!.textContent).toBe("Today's mission done: src/sync/queue.ts");
    expect(el.dataset).toEqual({}); // done: nothing to suggest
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

describe('today\'s mission follows a new day while the page is open (Qodo 598579be)', () => {
  it('asks again when the tab shows or the window gets focus, and every ten minutes; never reads a clock', () => {
    let asked = 0;
    const on = new Map<string, () => void>();
    const timers: { fn: () => void; ms: number }[] = [];
    const doc = { hidden: true, addEventListener: (t: string, fn: () => void) => { on.set(`doc:${t}`, fn); }, removeEventListener: (t: string) => { on.delete(`doc:${t}`); } };
    const win = { addEventListener: (t: string, fn: () => void) => { on.set(`win:${t}`, fn); }, removeEventListener: (t: string) => { on.delete(`win:${t}`); } };
    let stopped: unknown = null;
    const stop = refreshOnWake(() => { asked++; }, { doc, win, every: (fn, ms) => { timers.push({ fn, ms }); return 7; }, stop: (h) => { stopped = h; } });
    on.get('doc:visibilitychange')!();
    expect(asked).toBe(0); // hidden: nothing to show it on
    doc.hidden = false;
    on.get('doc:visibilitychange')!();
    on.get('win:focus')!();
    expect(asked).toBe(2);
    expect(timers).toEqual([{ fn: expect.any(Function), ms: DAILY_EVERY_MS }]);
    expect(DAILY_EVERY_MS).toBe(600_000);
    timers[0]!.fn();
    expect(asked).toBe(3);
    stop();
    expect(on.size).toBe(0);
    expect(stopped).toBe(7);
  });
});
