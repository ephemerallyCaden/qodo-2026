// The review panel's list and diff states against a small fake document (Vitest has no DOM), with a scripted
// client: what is drawn after a reload finds the file gone (#383, Qodo 54137ee5), and after a list reload that
// works following one that didn't (#384, Qodo 5172a149). The fake records what is built and fires clicks.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiffResult, DiffView, UnseenFile, UnseenResult } from '../../../src/core/contract/api.js';
import type { FogView } from '../../../src/core/contract/fog.js';
import { Panel, type PanelHost } from '../../../web/src/ui/panel.js';
import { miniFog } from '../../fixtures/contract/mini.js';

/** Just enough of an element for the panel: children, text, class, attributes, dataset, listeners. */
class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  hidden = false;
  type = '';
  disabled = false;
  tabIndex = -1;
  width = 0;
  height = 0;
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  private readonly on = new Map<string, (() => void)[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v); }
  addEventListener(type: string, fn: () => void) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  click() { for (const fn of this.on.get('click') ?? []) fn(); }
  getContext() { return null; }
  closest() { return null; }
  querySelector() { return null; }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
}

let root: FakeEl;
beforeEach(() => {
  root = new FakeEl('aside');
  vi.stubGlobal('HTMLElement', FakeEl);
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  vi.stubGlobal('document', { activeElement: null, getElementById: (id: string) => (id === 'panel' ? root : null), createElement: (tag: string) => new FakeEl(tag) });
});
afterEach(() => { vi.unstubAllGlobals(); });

const flush = () => new Promise((r) => setTimeout(r, 0));
const WEB = 'd_00000000000c', FILE = 'f_00000000000d', SINCE = '2'.repeat(40);
const unseen: UnseenFile = { fileId: FILE, path: 'web/app.ts', since: SINCE, reasons: ['agent'] };
/** web/app.ts's diff, cut off so that opening it charts nothing (only Chart would). */
const diff: DiffView = { ok: true, fileId: FILE, at: miniFog.head, since: SINCE, base: null, truncated: true, shownLines: 1,
  sections: [{ status: 'modified', path: 'web/app.ts', oldPath: null, binary: false, hunks: [{ header: '@@ -1 +1 @@', lines: ['-old', '+new'] }] }] };
/** The next fog: web/app.ts changed again, so the open diff is out of date and offers "reload diff". */
const moved: FogView = { ...miniFog, files: miniFog.files.map((f) => (f.fileId === FILE ? { ...f, since: '3'.repeat(40) } : f)) };

/** A panel whose client answers each unseen and diff request with the next scripted answer (an Error is thrown). */
function panel(lists: (UnseenResult | Error)[], diffs: (DiffResult | Error)[] = []) {
  const told: (string | null)[] = [];
  const next = <T>(q: (T | Error)[]): T => { const a = q.shift(); if (a === undefined) throw new Error('no answer scripted'); if (a instanceof Error) throw a; return a; };
  const host: PanelHost = {
    client: {
      fog: async () => miniFog, unseen: async () => next(lists), diff: async () => next(diffs),
      chart: async () => { throw new Error('no chart here'); }, beacon: async () => { throw new Error('no beacon here'); },
    } as unknown as PanelHost['client'],
    fogTicket: () => 1, applyFog: () => true, announce: () => {}, release: () => {}, beaconTicket: () => 1, applyBeacons: () => {},
    focusFile: (id) => { told.push(id); },
  };
  return { p: new Panel(host), told };
}
const byKey = (k: string) => root.all().find((e) => e.dataset['key'] === k);
const diffShown = () => root.all().some((e) => e.tag === 'pre' && e.className === 'diff');

describe('the review panel: a reload that finds the file gone (#383, Qodo 54137ee5)', () => {
  it('drops the diff shown before: the note stands alone and the map stops drawing that file', async () => {
    const { p, told } = panel([{ ok: true, at: miniFog.head, home: WEB, files: [unseen] }, { ok: true, at: miniFog.head, home: WEB, files: [] }],
      [diff, { ok: false, error: 'no-such-file' }]);
    p.select(WEB, 'web'); // before any fog: nothing is asked until the first one comes
    p.setFog(miniFog);
    await flush();
    byKey(`file:${FILE}`)!.click();
    await flush();
    expect(diffShown()).toBe(true);
    p.setFog(moved); // the file changed again while its diff was open
    expect(byKey('reload')).toBeDefined();
    byKey('reload')!.click(); // and is gone at the head the reload asks about
    await flush();
    expect(root.text()).toContain('web/app.ts is no longer in the repository at this head.');
    expect(diffShown(), 'the old diff is not drawn beside the note').toBe(false);
    expect(byKey('chart'), 'nothing left to chart').toBeUndefined();
    expect(told.at(-1), 'the map no longer draws its constellation').toBeNull();
    expect(root.all().some((e) => e.tag === 'ul'), 'the list is shown in its place').toBe(true);
    expect(byKey(`file:${FILE}`), 'reloaded: the file gone is not listed').toBeUndefined();
  });
});

describe('the review panel: a list reload that works after one that failed (#384, Qodo 5172a149)', () => {
  it.each([
    ['an error', new Error('boom')],
    ['the planet gone from the layout', { ok: false, error: 'no-such-home' } as UnseenResult],
  ])('clears the note %s left', async (_, failure) => {
    const { p } = panel([failure, { ok: true, at: miniFog.head, home: WEB, files: [unseen] }]);
    p.select(WEB, 'web'); // before any fog: nothing is asked until the first one comes
    p.setFog(miniFog);
    await flush();
    const note = root.children.at(-1)!.textContent;
    expect(note).not.toBe('');
    p.setFog(moved); // a fog event: the list is asked again, and this time it comes
    await flush();
    expect(byKey(`file:${FILE}`), 'the fresh list').toBeDefined();
    expect(root.text(), 'without the old note over it').not.toContain(note);
  });

  it('clears the error of the fog refetch a list\'s unknown-head answer started, once a list loads (#428 Qodo abc4a242)', async () => {
    const OTHER = '4'.repeat(40);
    const { p } = panel([{ ok: false, error: 'unknown-head', head: OTHER } as UnseenResult, { ok: true, at: miniFog.head, home: WEB, files: [unseen] }]);
    (p as unknown as { host: PanelHost }).host.client.fog = async () => { throw new Error('the fog refetch failed'); };
    p.select(WEB, 'web');
    p.setFog(miniFog);
    await flush();
    const note = root.children.at(-1)!.textContent;
    expect(note, "the refetch's error is said").not.toBe('');
    p.setFog(moved); // the next fog event: the list is asked again, and this time it comes
    await flush();
    expect(byKey(`file:${FILE}`), 'the fresh list').toBeDefined();
    expect(root.text(), 'without the old error over it').not.toContain(note);
  });

  it('keeps a note the list didn\'t leave (a file gone, said by the diff) when the list then reloads', async () => {
    const { p } = panel([{ ok: true, at: miniFog.head, home: WEB, files: [unseen] }, { ok: true, at: miniFog.head, home: WEB, files: [] }],
      [diff, { ok: false, error: 'no-such-file' }]);
    p.select(WEB, 'web'); // before any fog: nothing is asked until the first one comes
    p.setFog(miniFog);
    await flush();
    byKey(`file:${FILE}`)!.click();
    await flush();
    p.setFog(moved);
    byKey('reload')!.click();
    await flush();
    expect(root.text()).toContain('web/app.ts is no longer in the repository at this head.');
  });
});
