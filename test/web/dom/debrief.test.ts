// The debrief in the drone panel and the notice (#213 AC 1–3), against a small fake document: the panel offers
// "quiz me on what this session changed" only where a debrief can run, says "debriefed" once it is, and the
// notice is dismissable and never takes the keyboard.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DroneSession } from '../../../src/core/contract/drones.js';
import type { SessionKey } from '../../../src/core/snapshot/types.js';
import { DEBRIEF_BUTTON, markText } from '../../../web/src/drones/debrief.js';
import { DebriefNotice } from '../../../web/src/drones/notice.js';
import { DronePanel } from '../../../web/src/drones/panel.js';

type Listener = (e: { key: string; preventDefault(): void }) => void;
class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  hidden = true;
  type = '';
  id = '';
  focused = 0;
  readonly style: Record<string, string> = {};
  readonly on = new Map<string, Listener[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute() {}
  addEventListener(type: string, fn: Listener) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  contains() { return false; }
  focus() { this.focused++; }
  getBoundingClientRect() { return { width: 300, height: 200 }; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
  click() { this.on.get('click')?.forEach((f) => f({ key: '', preventDefault() {} })); }
  button(text: string) { return this.all().find((c) => c.tag === 'button' && c.textContent === text); }
}

let root: FakeEl;
let body: FakeEl;
beforeEach(() => {
  root = new FakeEl('aside');
  body = new FakeEl('body');
  vi.stubGlobal('document', {
    activeElement: null, body, createElement: (tag: string) => new FakeEl(tag),
    getElementById: (id: string) => (id === 'drone-panel' ? root : body.children.find((c) => c.id === id) ?? null),
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

const session: DroneSession = {
  key: 's_000000000001' as SessionKey, seed: 1, tool: 'claude-code', kind: 'main', parentKey: null, agentType: null,
  startedAt: '2026-12-02T10:00:00Z', endedAt: '2026-12-02T11:00:00Z', branch: 'main', model: null, inferred: false, home: 'd_00000000000a',
};
const debriefRow = () => root.children.find((c) => c.className === 'debrief');

describe('the drone panel offers the debrief (#213 AC 1, 3)', () => {
  it('shows the button as a ghost under the card\'s REVIEW ITS FILES, and asks when it is pressed', () => {
    const p = new DronePanel();
    let asked = 0;
    p.onDebrief = () => { asked++; };
    p.show(session, 'src/core', true, { offer: true, mark: null });
    // the drone card (#440's panels redesign): kicker, title, line, the timeline and files, the one CTA, the debrief
    // ghost, then the session's rows behind "details"; the detail scrolls, so the button below it is always in view
    expect(root.children.map((c) => c.className || c.tag)).toEqual(['card-kicker', 'card-title', 'card-line', 'detail', 'card-cta', 'debrief', 'card-more']);
    expect(debriefRow()!.text()).toBe(DEBRIEF_BUTTON);
    debriefRow()!.button(DEBRIEF_BUTTON)!.click();
    expect(asked).toBe(1);
  });

  it('has no debrief where one cannot run (an inferred session, nothing at HEAD)', () => {
    const p = new DronePanel();
    p.show({ ...session, inferred: true }, 'src/core');
    expect(debriefRow()).toBeUndefined();
    p.showDebrief(markText({ kind: 'debriefed' })); // nothing to mark
    expect(debriefRow()).toBeUndefined();
  });

  it('says "debriefed" once it is, how many files a partial debrief cleared, and keeps the button for another round', () => {
    const p = new DronePanel();
    p.show(session, 'src/core', true, { offer: true, mark: null });
    p.showDebrief(markText({ kind: 'debriefed' }));
    expect(debriefRow()!.text()).toBe(`${DEBRIEF_BUTTON} debriefed: what it changed has been quizzed and cleared`);
    p.showDebrief(markText({ kind: 'partly', cleared: 2, total: 3 }));
    expect(debriefRow()!.text()).toBe(`${DEBRIEF_BUTTON} debriefed: 2 of 3 files cleared`);
    p.showDebrief(null);
    expect(debriefRow()!.text()).toBe(DEBRIEF_BUTTON);
  });
});

describe('the notice (#213 AC 2)', () => {
  it('shows the offer without taking the keyboard, and starts the debrief from "debrief it"', () => {
    const n = new DebriefNotice();
    let asked = 0;
    n.onDebrief = () => { asked++; };
    n.show('A new claude-code session changed files on src/core. Debrief it: a short quiz on what it changed.');
    const el = n.element as unknown as FakeEl;
    expect(el.hidden).toBe(false);
    expect(el.all().filter((c) => c.tag === 'button').map((b) => b.textContent)).toEqual(['debrief it', 'not now']);
    expect(el.all().some((c) => c.focused > 0)).toBe(false);
    el.button('debrief it')!.click();
    expect(asked).toBe(1);
    expect(el.hidden).toBe(true);
  });

  it('offers "don\'t offer again" where the switch can be kept, which closes it and turns the offers off (#213 AC 2: "you can turn it off")', () => {
    const n = new DebriefNotice();
    let asked = 0, off = 0;
    n.onDebrief = () => { asked++; };
    n.show('x', { onOff: () => { off++; } });
    const el = n.element as unknown as FakeEl;
    expect(el.all().filter((c) => c.tag === 'button').map((b) => b.textContent)).toEqual(['debrief it', 'not now', "don't offer again"]);
    el.button("don't offer again")!.click();
    expect([n.open, asked, off]).toEqual([false, 0, 1]);
    n.show('x'); // a page that can't keep it: no switch
    expect(el.all().filter((c) => c.tag === 'button').map((b) => b.textContent)).toEqual(['debrief it', 'not now']);
  });

  it('"not now" only closes it, starting nothing', () => {
    const n = new DebriefNotice();
    let asked = 0;
    n.onDebrief = () => { asked++; };
    n.show('x');
    (n.element as unknown as FakeEl).button('not now')!.click();
    expect(n.open).toBe(false);
    expect(asked).toBe(0);
  });
});
