// #206: the incident drill panel's DOM states against a small fake document, with a fake drill client:
// the symptom and error, the planet step answered with the body in the map's focus (a redraw for the
// map never takes the keyboard), a wrong answer and a hint ("hints used" counted in the panel only), the
// file step, the read-only copy's keyboard, the diff after, giving up, and text only through textContent.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrillAnswerBody, DrillDone } from '../../../src/core/contract/drill.js';
import type { DirId, FileId } from '../../../src/core/snapshot/types.js';
import type { DrillClient } from '../../../web/src/data/client.js';
import { checkDrillAnswer, checkDrillFile, checkDrillHint } from '../../../web/src/drill/check.js';
import { DrillPanel, type DrillHost } from '../../../web/src/drill/panel.js';

type Listener = (e: { key: string; preventDefault(): void }) => void;

/** Just enough of an element. */
class FakeEl {
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  textContent = '';
  className = '';
  id = '';
  hidden = false;
  type = '';
  tabIndex = -1;
  focused = 0;
  readonly dataset: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, Listener[]>();
  readonly classList = { add: (c: string) => { if (!this.className.split(' ').includes(c)) this.className = `${this.className} ${c}`.trim(); },
    remove: (c: string) => { this.className = this.className.split(' ').filter((x) => x !== c).join(' '); } };
  constructor(readonly tag: string) {}
  get isConnected(): boolean { return true; }
  append(...c: FakeEl[]) { for (const x of c) { x.parent = this; this.children.push(x); } }
  replaceChildren(...c: FakeEl[]) { this.children = []; this.append(...c); }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  addEventListener(type: string, fn: Listener) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  fire(type: string, key = '') { for (const fn of this.on.get(type) ?? []) fn({ key, preventDefault() {} }); }
  contains(x: unknown): boolean { return x === this || this.children.some((c) => c.contains(x)); }
  focus() { this.focused++; doc.activeElement = this; }
  scrolled = 0;
  scrollIntoView() { this.scrolled++; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelector(sel: string): FakeEl | null {
    const m = /^\[data-key="(.+)"\]$/.exec(sel);
    return m ? this.all().find((e) => e.dataset['key'] === m[1]) ?? null : null;
  }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
  byClass(c: string) { return this.all().filter((e) => e.className.split(' ').includes(c)); }
}

const doc = { activeElement: null as FakeEl | null, body: new FakeEl('body'), getElementById: (): FakeEl | null => null, createElement: (tag: string) => new FakeEl(tag) };
let root: FakeEl;
beforeEach(() => {
  root = new FakeEl('aside');
  root.hidden = true;
  doc.activeElement = null;
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', FakeEl);
});
afterEach(() => { vi.unstubAllGlobals(); });

const FILE = 'f_00000000000a' as FileId;
const HOME = 'd_00000000000b' as DirId;
const LINES = ['export function sum(xs) {', '  return xs.reduce((a, b) => a + b, 1);', '}'];
/** The real file: the bugged copy's line 2 as it really is. */
const REAL = [LINES[0]!, '  return xs.reduce((a, b) => a + b, 0);', LINES[2]!];
const DONE: DrillDone = { found: true, fileId: FILE, path: 'aa/sum.ts', lines: REAL, bug: { startLine: 2, endLine: 2 }, explanation: 'It starts at 1.', cleared: [FILE],
  change: { startLine: 2, before: ['  return xs.reduce((a, b) => a + b, 0);'], after: [LINES[1]!] } };
/** The server's file step: the files on the right planet in the scan the drill started from. */
const CHOICES = [{ fileId: 'f_00000000000c' as FileId, path: 'aa/other.ts' }, { fileId: FILE, path: 'aa/sum.ts' }];
const flush = () => new Promise((r) => setTimeout(r, 0));
const button = (key: string) => root.querySelector(`[data-key="${key}"]`);

function setup(focused: { home: DirId | null; name: string } = { home: null, name: 'the star' }) {
  const sent: DrillAnswerBody[] = [];
  let step: 'planet' | 'file' | 'line' = 'planet';
  const drill: DrillClient = {
    start: async () => ({ ok: true, drillId: 'd1', symptom: 'Totals are off by one.', error: 'Error: <b>sum</b>', step: 'planet', hintsUsed: 0 }),
    answer: async (b) => {
      sent.push(b);
      if (b.step === 'reveal') return { ok: true, correct: false, step, done: { ...DONE, found: false, cleared: [] } };
      const right = b.step === 'planet' ? b.home === HOME : b.step === 'file' ? b.fileId === FILE : b.line === 2;
      if (!right) return { ok: true, correct: false, step };
      if (b.step === 'line') return { ok: true, correct: true, step, done: DONE };
      step = b.step === 'planet' ? 'file' : 'line';
      return step === 'file' ? { ok: true, correct: true, step, files: CHOICES } : { ok: true, correct: true, step };
    },
    hint: async () => ({ ok: true, step, hint: `about the ${step}`, hintsUsed: 1 }),
    file: async () => ({ ok: true, fileId: FILE, path: 'aa/sum.ts', lines: LINES }),
  };
  const host: DrillHost & { at: typeof focused; refreshed: number } = {
    drill, at: focused, refreshed: 0, head: () => 'a'.repeat(40), ensureConsent: async () => true,
    refreshFog: async () => { host.refreshed++; }, announce: () => {}, release: () => {},
    focused: () => host.at,
  };
  return { host, sent, panel: new DrillPanel(host, root as unknown as HTMLElement) };
}

describe('the incident drill panel (#206)', () => {
  it('runs planet, file and line, with a hint and a miss, then shows the diff and refetches the fog', async () => {
    const { host, sent, panel } = setup();
    await panel.start();
    expect(root.byClass('prompt')[0]!.textContent).toBe('Incident: Totals are off by one.');
    expect(root.byClass('card-title')[0]!.textContent, 'one "the" (the video capture read "Find the the line")').toBe('Find the planet');
    expect(root.byClass('error')[0]!.textContent).toBe('Error: <b>sum</b>'); // text, never parsed
    expect(button('here')!.textContent).toBe("it's in the root files (the star)");
    button('here')!.fire('click');
    await flush();
    expect(sent.at(-1)).toEqual({ drillId: 'd1', step: 'planet', home: 'star' });
    expect(root.text()).toContain('Not on that planet.');
    button('hint')!.fire('click');
    await flush();
    expect(root.text()).toContain('Hint: about the planet');
    expect(root.text()).toContain('hints used: 1');
    // The map's focus moves: the button follows, and the keyboard stays where it was.
    const outside = new FakeEl('canvas');
    outside.focus();
    host.at = { home: HOME, name: 'aa' };
    panel.focusChanged();
    expect(button('here')!.textContent).toBe("it's on aa");
    expect(doc.activeElement).toBe(outside);
    button('here')!.fire('click');
    await flush();
    // The file step offers the server's choices for the drill's own scan, in its order.
    expect(root.byClass('choices')[0]!.children.map((b) => b.dataset['key'])).toEqual(CHOICES.map((c) => `file:${c.fileId}`));
    expect(root.byClass('card-title')[0]!.textContent).toBe('Find the file');
    button(`file:${FILE}`)!.fire('click');
    await flush();
    const list = button('file')!;
    expect(list.getAttribute('role')).toBe('listbox');
    expect(root.text()).toContain('read-only copy with the planted bug');
    list.fire('keydown', 'ArrowDown');
    expect(list.getAttribute('aria-activedescendant')).toBe('drill-line-2');
    list.fire('keydown', 'Enter');
    await flush();
    expect(sent.at(-1)).toEqual({ drillId: 'd1', step: 'line', line: 2 });
    expect(root.byClass('win')[0]!.textContent).toBe('Bug found in aa/sum.ts. Fog cleared over it.');
    // The real file, read-only, with the planted change in place as a diff, the bug's line scrolled into view (Qodo d35deaa8).
    const diff = root.byClass('diff')[0]!;
    expect(diff.children.map((r) => `${r.className}:${r.textContent}`)).toEqual([
      `ctx:1   ${REAL[0]}\n`, `del:2 - ${REAL[1]}\n`, `add:2 + ${LINES[1]}\n`, `ctx:3   ${REAL[2]}\n`]);
    expect(diff.getAttribute('aria-label')).toBe('aa/sum.ts, read-only, with the planted change');
    expect(button('bug')).toBe(diff.children[2]);
    expect(button('bug')!.scrolled).toBe(1);
    expect(host.refreshed).toBe(1);
    expect(root.text()).not.toMatch(/score|seconds|time/i);
  });

  it('giving up shows where it was and clears nothing', async () => {
    const { host, panel } = setup();
    await panel.start();
    button('reveal')!.fire('click');
    await flush();
    expect(root.text()).toContain('The bug was in aa/sum.ts, lines 2–2.');
    expect(host.refreshed).toBe(0);
  });

  it('says why it can\'t start, plainly', async () => {
    const { host, panel } = setup();
    host.drill = { ...host.drill!, start: async () => ({ ok: false, error: 'unavailable', reason: 'not-logged-in' }) };
    await panel.start();
    expect(root.text()).toContain("isn't logged in");
    host.drill = { ...host.drill, start: async () => ({ ok: false, error: 'not-sendable', why: 'too-large' }) };
    await panel.start();
    expect(root.text()).toContain('A file the drill picked may not be sent to an agent: it is too large.'); // the server's reason (Qodo affa4c45)
    host.drill = undefined;
    await panel.start();
    expect(root.text()).toContain('Drills need `commet open`');
    root.fire('keydown', 'Escape');
    expect(root.hidden).toBe(true);
  });

  it('a refusal\'s fog refetch never lands over a drill restarted meanwhile, and a hung answer never blocks it (as the mission panel)', async () => {
    const { host, panel } = setup();
    let open = () => {};
    const real = host.drill!;
    let first = true;
    host.drill = { ...real, start: async (b) => { if (first) { first = false; return { ok: false, error: 'unknown-head', head: 'b'.repeat(40) }; } return real.start(b); } };
    host.refreshFog = () => new Promise<void>((resolve) => { open = resolve; });
    const stale = panel.start();
    await flush();
    await panel.start();
    open();
    await stale;
    expect(root.byClass('prompt')[0]?.textContent).toBe('Incident: Totals are off by one.');
    // An answer that never comes back, then a restart: the new drill still answers.
    let hung = true;
    host.drill = { ...real, answer: async (b) => { if (hung) { hung = false; return new Promise(() => {}); } return real.answer(b); } };
    button('here')!.fire('click');
    await flush();
    await panel.start();
    host.at = { home: HOME, name: 'aa' };
    panel.focusChanged();
    button('here')!.fire('click');
    await flush();
    expect(button(`file:${FILE}`)).not.toBeNull();
  });

  it('an old drill\'s copy that arrives after a restart never lands on the new drill (Qodo 44167ef5)', async () => {
    const { host, panel } = setup({ home: HOME, name: 'aa' });
    let give: (r: Awaited<ReturnType<DrillClient['file']>>) => void = () => {};
    const real = host.drill!;
    const said: string[] = [];
    host.announce = (t) => { said.push(t); };
    host.drill = { ...real, file: () => new Promise((resolve) => { give = resolve; }) };
    await panel.start();
    button('here')!.fire('click');
    await flush();
    button(`file:${FILE}`)!.fire('click');
    await flush();
    host.drill = real;
    await panel.start(); // a new drill while the old copy is loading
    said.length = 0;
    give({ ok: true, fileId: FILE, path: 'aa/sum.ts', lines: LINES });
    await flush();
    expect(button('here') !== null, 'the new drill\'s planet step').toBe(true);
    expect(button('file') === null, 'no old copy').toBe(true);
    expect(said).toEqual([]);
  });

  it('a hint is for the step it was asked on, and the panel is busy until it comes (Qodo 68d27973)', async () => {
    const { host, sent, panel } = setup({ home: HOME, name: 'aa' });
    let give: (r: Awaited<ReturnType<DrillClient['hint']>>) => void = () => {};
    const real = host.drill!;
    host.drill = { ...real, hint: () => new Promise((resolve) => { give = resolve; }) };
    await panel.start();
    button('hint')!.fire('click');
    await flush();
    expect(root.getAttribute('aria-busy')).toBe('true');
    button('here')!.fire('click'); // busy: not sent
    await flush();
    expect(sent).toEqual([]);
    give({ ok: true, step: 'planet', hint: 'about the planet', hintsUsed: 1 });
    await flush();
    expect(root.getAttribute('aria-busy')).toBe('false');
    expect(root.text()).toContain('Hint: about the planet');
    // The next step starts with no hint; one for another step than the panel's is never shown.
    button('here')!.fire('click');
    await flush();
    expect(root.text()).not.toContain('Hint:');
    button('hint')!.fire('click');
    await flush();
    give({ ok: true, step: 'planet', hint: 'about the planet', hintsUsed: 1 });
    await flush();
    expect(root.text()).not.toContain('Hint: about the planet');
    // And one that comes after a restart is dropped.
    button('hint')!.fire('click');
    await flush();
    host.drill = real;
    await panel.start();
    give({ ok: true, step: 'planet', hint: 'stale', hintsUsed: 2 });
    await flush();
    expect(root.text()).not.toContain('Hint: stale');
    expect(root.text()).toContain('hints used: 0');
  });

  it('a copy that can\'t be loaded says so plainly, with a way out (Qodo 94c72c78)', async () => {
    for (const fail of [async () => ({ ok: false as const, error: 'not-found' as const }), async () => { throw new Error('offline'); }]) {
      const { host, panel } = setup({ home: HOME, name: 'aa' });
      host.drill = { ...host.drill!, file: fail };
      await panel.start();
      button('here')!.fire('click');
      await flush();
      button(`file:${FILE}`)!.fire('click');
      await flush();
      expect(button('file') === null, 'no empty copy to point at').toBe(true);
      expect(root.text()).toContain('The read-only copy couldn\'t be loaded');
      expect(button('retry')).not.toBeNull();
      expect(button('done')).not.toBeNull();
      button('retry')!.fire('click');
      await flush();
      expect(button('here')).not.toBeNull(); // a new drill
    }
  });

  it('loads a copy with a very long line and shortens it on screen only', async () => {
    const { host, panel } = setup({ home: HOME, name: 'aa' });
    const long = `x${'y'.repeat(5000)}`;
    host.drill = { ...host.drill!, file: async () => ({ ok: true, fileId: FILE, path: 'aa/sum.ts', lines: [long, ...LINES.slice(1)] }) };
    await panel.start();
    button('here')!.fire('click');
    await flush();
    button(`file:${FILE}`)!.fire('click');
    await flush();
    const text = root.byClass('line')[0]!.children[1]!.textContent;
    expect(text.endsWith('…')).toBe(true);
    expect(text.length).toBeLessThan(long.length);
    expect(checkDrillFile({ ok: true, fileId: FILE, path: 'aa/sum.ts', lines: [long] }).ok).toBe(true);
  });
});

describe('the drill answers the view takes (#206)', () => {
  it('takes a file step\'s choices with the right planet only, each an id and a path (Qodo 3e8785be)', () => {
    expect(checkDrillAnswer({ ok: true, correct: true, step: 'file', files: CHOICES }).ok).toBe(true);
    expect(checkDrillAnswer({ ok: true, correct: true, step: 'file' }).ok).toBe(false);
    expect(checkDrillAnswer({ ok: true, correct: false, step: 'planet', files: CHOICES }).ok).toBe(false);
    expect(checkDrillAnswer({ ok: true, correct: true, step: 'line', files: CHOICES }).ok).toBe(false);
    expect(checkDrillAnswer({ ok: true, correct: true, step: 'file', files: [{ fileId: '../x', path: 'a' }] }).ok).toBe(false);
    expect(checkDrillAnswer({ ok: true, correct: true, step: 'file', files: [{ ...CHOICES[0], extra: 1 }] }).ok).toBe(false);
  });

  it('takes the end of a drill with the real file, its change a real range of it (Qodo d35deaa8)', () => {
    const end = (done: unknown) => checkDrillAnswer({ ok: true, correct: true, step: 'line', done }).ok;
    expect(end(DONE)).toBe(true);
    expect(end({ ...DONE, lines: undefined })).toBe(false);
    expect(end({ ...DONE, lines: [] })).toBe(false);
    expect(end({ ...DONE, lines: LINES })).toBe(false); // its "before" isn't what the file holds there
    expect(end({ ...DONE, lines: REAL.slice(0, 1) })).toBe(false); // the change runs past the file's end
  });

  it('takes at most one hint a step (Qodo d05fca7c)', () => {
    expect(checkDrillHint({ ok: true, step: 'line', hint: 'h', hintsUsed: 3 }).ok).toBe(true);
    expect(checkDrillHint({ ok: true, step: 'line', hint: 'h', hintsUsed: 4 }).ok).toBe(false);
  });
});
