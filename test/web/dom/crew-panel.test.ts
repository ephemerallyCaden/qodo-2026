// The crew panel's DOM (#207 C5) against a small fake document, as the drone panel's test does: what it holds
// for each state, that the captain's says it's you, that text only goes in through textContent, and that Escape
// closes it. Vitest has no DOM, so the fake records what is built.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CrewDetail, CrewView } from '../../../src/core/contract/crew.js';
import { CrewPanel } from '../../../web/src/crew/panel.js';
import { RESCAN_NOTE, TOUCH_NOTE } from '../../../web/src/crew/detail.js';
import { SUMMARY_BUTTON, SUMMARY_LOADING, SUMMARY_NOTE, SUMMARY_WAIT, summaryState } from '../../../web/src/crew/summary.js';

const GOLDEN = JSON.parse(readFileSync(join(import.meta.dirname, '../../golden/crew.json'), 'utf8')) as { crew: CrewView; panels: CrewDetail[] };

/** Just enough of an element: children, text, class, attributes and its listeners. */
class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  hidden = true;
  type = '';
  focused = 0;
  readonly style: Record<string, string> = {};
  readonly on = new Map<string, ((e: { key: string; preventDefault(): void }) => void)[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute() {}
  addEventListener(type: string, fn: (e: { key: string; preventDefault(): void }) => void) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  contains() { return false; }
  focus() { this.focused++; }
  tabIndex = 0;
  querySelector(tag: string): FakeEl | null { return this.all().find((c) => c.tag === tag) ?? null; }
  click() { this.on.get('click')?.forEach((f) => f({ key: '', preventDefault() {} })); }
  getBoundingClientRect() { return { width: 300, height: 200 }; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
}

let root: FakeEl;
beforeEach(() => {
  root = new FakeEl('aside');
  vi.stubGlobal('document', { activeElement: null, getElementById: (id: string) => (id === 'crew-panel' ? root : null), createElement: (tag: string) => new FakeEl(tag) });
});
afterEach(() => { vi.unstubAllGlobals(); });

const panelOf = (name: string) => GOLDEN.panels.find((p) => p.displayName === name)!;
const memberOf = (d: CrewDetail) => GOLDEN.crew.members.find((m) => m.person === d.person)!;
const names: Record<string, string> = { d_b7c04fef35e2: 'ui', d_00178f31922e: 'docs', d_69c6fa4ac535: 'engine' };
const nameOf = (h: string) => names[h] ?? null;
const detail = () => root.children.find((c) => c.className === 'detail')!;
/** The planets and files part of the detail (#208 put a teammate's summary above it, in the same scroller). */
const section = () => detail().children.find((c) => c.className === 'files')!;
const rows = () => root.children.find((c) => c.tag === 'dl')!.children.map((c) => c.textContent);
/** The line under the title: roughly what they worked on (#207). */
const lead = () => root.children.find((c) => c.className.split(' ').includes('lead'))!; // the card's line (card-line) too

describe('the crew panel (#207 C5)', () => {
  it('opens with the close button focused, the name and role, and "loading" until the answer comes', () => {
    const d = panelOf('Bram Tiller');
    const p = new CrewPanel();
    p.show(memberOf(d));
    p.showDetail({ kind: 'loading' }, nameOf);
    expect(root.hidden).toBe(false);
    // the card (the panels redesign): kicker row (role and ×), the name as the title, the lead line (#207) as its one
    // sentence, then the rows and the detail
    expect(root.children.map((c) => c.tag)).toEqual(['div', 'p', 'p', 'dl', 'section']);
    expect(root.children[0]!.text()).toBe('crew member ×');
    expect(root.children[1]!.textContent).toBe('Bram Tiller');
    expect(root.children[2]).toBe(lead());
    expect(lead().hidden).toBe(true); // nothing to say until the answer comes
    expect(root.all().find((c) => c.tag === 'button')!.focused).toBe(1);
    expect(rows()).toEqual(['name', 'Bram Tiller', 'role', 'teammate', 'last active', '…']);
    expect(section().text()).toBe('loading planets and files…');
  });

  it('the captain\'s panel says it\'s you', () => {
    const d = GOLDEN.panels.find((x) => x.captain)!;
    const p = new CrewPanel();
    p.show(memberOf(d));
    p.showDetail({ kind: 'ready', detail: d }, nameOf);
    expect(root.children[0]!.text()).toBe('you, the captain ×');
    expect(rows().slice(2, 4)).toEqual(['role', 'captain: you']);
  });

  it('lists the planets, then the files by folder, each with its touch count, and no total anywhere', () => {
    const d = panelOf('Esme Holt');
    const p = new CrewPanel();
    p.show(memberOf(d));
    p.showDetail({ kind: 'ready', detail: d }, nameOf);
    expect(rows()).toEqual(['name', 'Esme Holt', 'role', 'teammate', 'last active', '2026-10-09 10:00:00 UTC']);
    expect(section().children.map((c) => c.text())).toEqual([
      'planets touched', 'the star (root files) 1 touch docs 1 touch',
      'files touched', 'top level', 'README.md 1 touch', 'docs/', 'guide.md 1 touch',
      TOUCH_NOTE,
    ]);
  });

  it('says first, under the title, roughly what they worked on: their most-touched planet and file (#207)', () => {
    const d = panelOf('Ada Quill');
    const p = new CrewPanel();
    p.show(memberOf(d));
    p.showDetail({ kind: 'ready', detail: d }, nameOf);
    expect(root.children[2]).toBe(lead()); // under the card's title, before their rows and the lists
    expect(lead().hidden).toBe(false);
    expect(lead().textContent).toBe('worked mostly on engine · most often engine/physics.ts');
    p.showDetail({ kind: 'failed', text: 'offline' }, nameOf); // a failed refresh says so below, and the line goes
    expect(lead().hidden).toBe(true);
  });

  it('shows "rescan" for an old snapshot, not an empty panel', () => {
    const d = panelOf('Bram Tiller');
    const p = new CrewPanel();
    p.show(memberOf(d));
    p.showDetail({ kind: 'note', text: RESCAN_NOTE }, nameOf);
    expect(section().text()).toBe(RESCAN_NOTE);
    expect(rows().slice(4)).toEqual(['last active', 'unknown']);
  });

  it('puts every string in through textContent: a hostile name stays text', () => {
    const d = panelOf('Bram Tiller');
    const p = new CrewPanel();
    p.show({ ...memberOf(d), displayName: '<img src=x onerror=alert(1)>' });
    expect(rows()[1]).toBe('<img src=x onerror=alert(1)>');
    expect(root.all().some((c) => c.tag === 'img')).toBe(false);
  });

  it('closes on Escape and on its button, and hides with nothing left behind', () => {
    const p = new CrewPanel();
    let closed = 0;
    p.onClose = () => { closed++; };
    p.show(memberOf(panelOf('Dax Imura')));
    root.on.get('keydown')![0]!({ key: 'Escape', preventDefault() {} });
    root.on.get('keydown')![0]!({ key: 'a', preventDefault() {} });
    expect(closed).toBe(1);
    p.hide();
    expect(root.hidden).toBe(true);
    expect(root.children).toEqual([]);
    expect(p.docked).toBeNull();
  });
});

describe("a teammate's AI summary in the panel (#208)", () => {
  const summaryBox = () => detail().children.find((c) => c.className === 'summary');
  const RANGE = { from: 'a'.repeat(40), to: 'b'.repeat(40), commits: 4 };

  it('offers the button above the planets and files on a teammate\'s panel, never the captain\'s', () => {
    const p = new CrewPanel();
    let asked = 0;
    p.onSummarise = () => { asked++; };
    p.show(memberOf(panelOf('Bram Tiller')));
    expect(detail().children.map((c) => c.className)).toEqual(['summary', 'files']);
    expect(summaryBox()!.text()).toBe(`AI summary ${SUMMARY_BUTTON} ${SUMMARY_NOTE}`);
    summaryBox()!.querySelector('button')!.click();
    expect(asked).toBe(1);
    p.show(memberOf(GOLDEN.panels.find((x) => x.captain)!));
    expect(summaryBox()).toBeUndefined();
    p.showSummary(SUMMARY_LOADING); // nothing to show it in
    expect(detail().children.map((c) => c.className)).toEqual(['files']);
  });

  it('waits without a button, then shows the bullets as plain text with the range footer', () => {
    const p = new CrewPanel();
    p.show(memberOf(panelOf('Bram Tiller')));
    p.showSummary(SUMMARY_LOADING);
    expect(summaryBox()!.text()).toBe(`AI summary ${SUMMARY_WAIT}`);
    expect(summaryBox()!.querySelector('button')).toBeNull();
    const hostile = 'Added <img src=x onerror=alert(1)> to `ui/menu.ts` for the menu.';
    p.showSummary(summaryState({ ok: true, bullets: ['Changed the menu copy in `ui/menu.ts` to shorter words.', hostile], range: RANGE, cached: true }));
    const items = summaryBox()!.all().filter((c) => c.tag === 'li');
    expect(items.map((c) => c.textContent)).toEqual(['Changed the menu copy in `ui/menu.ts` to shorter words.', hostile]);
    expect(root.all().some((c) => c.tag === 'img')).toBe(false);
    expect(summaryBox()!.children.at(-1)!.textContent).toBe('summary by your agent · covers aaaaaaa…bbbbbbb · cached');
    expect(summaryBox()!.text()).not.toMatch(/\b4\b|commits/); // the range, never a count of their commits (Rule 6)
  });

  it('says each failure plainly, with "try again" only where trying again can help', () => {
    const p = new CrewPanel();
    let asked = 0;
    p.onSummarise = () => { asked++; };
    p.show(memberOf(panelOf('Bram Tiller')));
    p.showSummary(summaryState({ ok: false, error: 'unavailable', reason: 'cap-reached' }));
    expect(summaryBox()!.text()).toContain("Today's cap of agent calls is used.");
    expect(summaryBox()!.querySelector('button')).toBeNull();
    p.showSummary(summaryState({ ok: false, error: 'unavailable', reason: 'timeout' }));
    expect(summaryBox()!.text()).toBe('AI summary The agent took too long to answer. Try again. try again');
    summaryBox()!.querySelector('button')!.click();
    expect(asked).toBe(1);
    p.showSummary(summaryState({ ok: false, error: 'not-sendable', why: 'secret' }));
    expect(summaryBox()!.querySelector('button')).toBeNull();
  });

  it('keeps the planets and files when the summary changes, and the summary when they load', () => {
    const d = panelOf('Esme Holt');
    const p = new CrewPanel();
    p.show(memberOf(d));
    p.showDetail({ kind: 'ready', detail: d }, nameOf);
    p.showSummary(SUMMARY_LOADING);
    expect(section().children[0]!.text()).toBe('planets touched');
    p.showDetail({ kind: 'loading' }, nameOf);
    expect(summaryBox()!.text()).toBe(`AI summary ${SUMMARY_WAIT}`);
  });
});
