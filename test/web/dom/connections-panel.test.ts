// The connections panel's DOM (#212 AC 1, 4, 5) against a small fake document: in / file / out with the
// dashed changes-together group, at most 8 rows a column then "+N more", following a row moves the panel
// and focuses the file on the map with a breadcrumb, the arrows, Enter, Backspace and Escape, screen-reader
// labels, text only through textContent, and an unavailable or other-scan import view said, never drawn as
// a file with no connections. Vitest has no DOM, so the fake records what is built and fires key events.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportView } from '../../../src/core/contract/imports.js';
import { ConnectionsPanel, type ConnectionsHost } from '../../../web/src/connections/panel.js';
import type { ConnFile } from '../../../web/src/connections/model.js';
import { ViewError } from '../../../web/src/data/client.js';
import type { Place } from '../../../web/src/tree/model.js';
import { miniLayout } from '../../fixtures/contract/mini.js';
import { COCHANGE, FOG, homeName, HOMES, IMPORTERS, IMPORTS, TERRITORY, TEST, VIEW } from '../../fixtures/connections.js';

/** Just enough of an element: children with a parent link, text, class, attributes, listeners and focus. */
class FakeEl {
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  textContent = '';
  className = '';
  hidden = true;
  type = '';
  title = '';
  tabIndex = 0;
  readonly style: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, ((e: unknown) => void)[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { for (const x of c) { x.parent = this; this.children.push(x); } }
  replaceChildren(...c: FakeEl[]) { this.children = []; this.append(...c); }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  addEventListener(type: string, fn: (e: unknown) => void) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  contains(x: unknown): boolean { return x === this || this.children.some((c) => c.contains(x)); }
  focus() { doc.activeElement = this; }
  click() { for (const fn of this.on.get('click') ?? []) fn({}); }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
}

let root: FakeEl;
const doc = { activeElement: null as FakeEl | null, getElementById: (id: string) => (id === 'connections' ? root : null), createElement: (tag: string) => new FakeEl(tag) };
beforeEach(() => {
  root = new FakeEl('aside');
  doc.activeElement = null;
  vi.stubGlobal('document', doc);
});
afterEach(() => { vi.unstubAllGlobals(); });

/** Fires a key on the panel, as a keydown bubbling from the focused element would. */
const key = (k: string) => {
  let prevented = false;
  for (const fn of root.on.get('keydown') ?? []) fn({ key: k, altKey: false, ctrlKey: false, metaKey: false, preventDefault() { prevented = true; } });
  return prevented;
};
const col = (cls: string) => root.all().find((e) => e.tag === 'section' && e.className === `col ${cls}`)!;
const rowsOf = (cls: string) => col(cls).children.filter((e) => e.className.startsWith('row'));
const rowNames = (cls: string) => rowsOf(cls).map((r) => r.text());
const settle = () => new Promise((r) => setTimeout(r, 0));

function panel(imports: () => Promise<ImportView> = async () => IMPORTS) {
  const focused: { file: ConnFile; place: Place; said: string }[] = [];
  const said: string[] = [];
  let released = 0;
  const host: ConnectionsHost = {
    client: { imports },
    cochange: () => COCHANGE,
    homeName,
    homeLook: (h) => (h === HOMES.SRC ? 'lush' : h === HOMES.WEB ? 'ocean' : null),
    focus: (file, place, s) => { focused.push({ file, place, said: s }); },
    announce: (t) => { said.push(t); },
    release: () => { released++; },
  };
  const p = new ConnectionsPanel(host);
  p.setLayout(miniLayout);
  return { p, focused, said, released: () => released };
}

describe('the connections panel (#212)', () => {
  it('opens on a file with in, the file and out, then the dashed changes-together group, the first row focused', async () => {
    const { p } = panel();
    p.open(FOG);
    await settle();
    expect(root.hidden).toBe(false);
    const flow = root.children.find((e) => e.className === 'flow')!;
    expect(flow.children.map((e) => e.className)).toEqual(['col in', 'col file', 'col out']);
    expect(col('file').text()).toContain(FOG.path);
    expect(rowNames('in').slice(0, 2)).toEqual(['view.ts', 'a00.ts']);
    expect(rowNames('out')).toEqual(['territory.ts', 'README.md']);
    expect(col('out').text()).toContain('external: 3');
    expect(rowNames('together')).toEqual(['fog.test.ts']);
    expect(doc.activeElement).toBe(rowsOf('in')[0]);
    expect(rowsOf('in')[0]!.tabIndex).toBe(0);
    expect(rowsOf('in')[1]!.tabIndex).toBe(-1);
  });

  it('shows at most 8 rows a column, then "+N more", which shows the next ones', async () => {
    const { p } = panel();
    p.open(FOG);
    await settle();
    expect(rowsOf('in')).toHaveLength(8);
    const more = col('in').children.find((e) => e.className === 'more')!;
    expect(more.textContent).toBe('+3 more');
    more.click();
    expect(rowsOf('in')).toHaveLength(11);
    expect(col('in').children.some((e) => e.className === 'more')).toBe(false);
    expect(doc.activeElement).toBe(rowsOf('in')[8]); // the first newly shown row
  });

  it('labels each column and row for screen readers, and weighs the arrows by coupling', async () => {
    const { p } = panel();
    p.open(FOG);
    await settle();
    expect(col('in').getAttribute('aria-label')).toMatch(/^imported by 11 files: web\/model\/view\.ts, web\/a00\.ts, .*, and 3 more$/);
    expect(col('out').getAttribute('aria-label')).toBe(`imports 2 files: ${TERRITORY.path}, README.md; and 3 external imports`);
    expect(col('together').getAttribute('aria-label')).toBe(`changes together with 1 file it has no import with: ${TEST.path}`);
    expect(rowsOf('in')[0]!.getAttribute('aria-label')).toBe(`${VIEW.path}, on web: imports this file, and changes together with it. Enter shows its connections.`);
    expect(rowsOf('in').map((r) => r.className).slice(0, 2)).toEqual(['row w3', 'row w1']);
    expect(rowsOf('in')[0]!.children.find((e) => e.className === 'chip')!.style['backgroundColor']).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('moves between rows with the arrows, across columns with Left and Right, follows with Enter and goes back with Backspace', async () => {
    const { p, focused } = panel();
    p.open(FOG);
    await settle();
    key('ArrowDown');
    expect(doc.activeElement).toBe(rowsOf('in')[1]);
    key('ArrowRight');
    expect(doc.activeElement).toBe(rowsOf('out')[1]);
    key('ArrowRight');
    expect(doc.activeElement).toBe(rowsOf('together')[0]);
    key('ArrowLeft');
    key('ArrowUp');
    expect(doc.activeElement).toBe(rowsOf('out')[0]);
    expect(key('Enter')).toBe(true);
    // the panel moved to territory.ts, the map focused it at its settlement, and the breadcrumb holds fog.ts
    expect(col('file').text()).toContain(TERRITORY.path);
    expect(focused.at(-1)).toMatchObject({ file: { fileId: TERRITORY.fileId }, place: { kind: 'settlement', planet: HOMES.SRC, cell: 13 } });
    const trail = root.children.find((e) => e.className === 'trail')!;
    expect(trail.text()).toBe('fog.ts › territory.ts');
    expect(rowNames('in')).toEqual(['fog.ts']);
    expect(key('Backspace')).toBe(true);
    expect(col('file').text()).toContain(FOG.path);
    expect(focused.at(-1)!.file.fileId).toBe(FOG.fileId);
    expect(root.children.some((e) => e.className === 'trail')).toBe(false);
    expect(key('Backspace')).toBe(true); // nothing behind the first file: stays
    expect(col('file').text()).toContain(FOG.path);
  });

  it('walks a chain by clicks, and a crumb goes back to its file', async () => {
    const { p } = panel();
    p.open(FOG);
    await settle();
    rowsOf('in')[0]!.click(); // view.ts
    rowsOf('out')[0]!.click(); // back to fog.ts, as a step
    rowsOf('in')[1]!.click(); // a00.ts
    const trail = root.children.find((e) => e.className === 'trail')!;
    expect(trail.text()).toBe('fog.ts › view.ts › fog.ts › a00.ts');
    trail.children.filter((e) => e.className === 'crumb')[1]!.click();
    expect(col('file').text()).toContain(VIEW.path);
    expect(root.children.find((e) => e.className === 'trail')!.text()).toBe('fog.ts › view.ts');
  });

  it('closes on Escape and hands the keyboard back to the map', async () => {
    const h = panel();
    h.p.open(FOG);
    await settle();
    expect(key('Escape')).toBe(true);
    expect(root.hidden).toBe(true);
    expect(h.released()).toBe(1);
  });

  it('puts every path in through textContent: a hostile name stays text', async () => {
    const evil = { fileId: 'f_0000000000ee' as const, path: 'web/<img src=x onerror=alert(1)>.ts', home: HOMES.WEB };
    const { p } = panel(async () => ({ ...IMPORTS, links: [...IMPORTS.links, { from: evil.fileId, to: FOG.fileId, statements: 1 }], files: [...IMPORTS.files, evil] }));
    p.open(FOG);
    await settle();
    expect(rowNames('in')).toContain('<img src=x onerror=alert(1)>.ts');
    expect(root.all().some((e) => e.tag === 'img')).toBe(false);
  });

  it('says an unavailable import view, or one of another scan, and draws no import rows from it', async () => {
    const failed = panel(() => Promise.reject(new ViewError('The server is unreachable.')));
    failed.p.open(FOG);
    await settle();
    expect(root.text()).toContain('imports unavailable: The server is unreachable.');
    expect(rowsOf('in')).toEqual([]);
    expect(rowNames('together')).toEqual(['view.ts', 'fog.test.ts', 'territory.ts']); // co-change still shows, all of it unlinked
    root = new FakeEl('aside');
    const other = panel(async () => ({ ...IMPORTS, head: 'f'.repeat(40) }));
    other.p.open(FOG);
    await settle();
    expect(root.text()).toMatch(/imports not shown: they are of fffffff but the map of/);
    expect(rowsOf('in')).toEqual([]);
    expect(other.said.at(-1)).toMatch(/different scans/);
  });

  it('fetches the import view once per scan, only while open', async () => {
    let calls = 0;
    const { p } = panel(async () => { calls++; return IMPORTS; });
    await settle();
    expect(calls).toBe(0);
    p.open(FOG);
    await settle();
    p.open(IMPORTERS[0]!);
    await settle();
    expect(calls).toBe(1);
    p.refresh(true); // the drawn head's snapshot changed
    await settle();
    expect(calls).toBe(2);
  });

  it('shows import data it doesn\'t have as unknown, never "none", for loading, failed and needs-a-rescan views (Qodo e13da86f)', async () => {
    for (const imports of [() => Promise.reject(new ViewError('The server is unreachable.')), async () => ({ ...IMPORTS, needsRescan: true, links: [], external: [], unread: [], files: [] })]) {
      root = new FakeEl('aside');
      const { p } = panel(imports);
      p.open(FOG);
      await settle();
      for (const c of ['in', 'out']) {
        expect(col(c).text(), c).toContain('unknown');
        expect(col(c).text(), c).not.toContain('none');
      }
      expect(col('in').getAttribute('aria-label')).toBe('what imports it is unknown');
      expect(col('out').getAttribute('aria-label')).toBe('what it imports is unknown');
    }
  });

  it('says why a file\'s own imports weren\'t read: the size limit, the read budget or a failed read (Qodo 9980b3da)', async () => {
    for (const [why, text] of [['size', 'over the size limit'], ['budget', 'past the scan\'s read budget'], ['failed', 'the read failed']] as const) {
      root = new FakeEl('aside');
      const { p } = panel(async () => ({ ...IMPORTS, unread: [{ fileId: FOG.fileId, why }] }));
      p.open(FOG);
      await settle();
      expect(col('out').text()).toContain(`imports not read: ${text}`);
      expect(col('out').getAttribute('aria-label')).toContain(text);
    }
  });

  it('keeps the keyboard on the close button or a crumb when its data refreshes, never moving it to a row (Qodo e7e744b2)', async () => {
    const { p } = panel();
    p.open(FOG);
    await settle();
    const close = root.all().find((e) => e.tag === 'button' && e.textContent === 'close')!;
    close.focus();
    p.refresh(false);
    expect(doc.activeElement).toBe(close);
    p.refresh(true); // refetched: rebuilt twice, loading then loaded
    await settle();
    expect(doc.activeElement).toBe(close);
    rowsOf('in')[0]!.click();
    root.all().find((e) => e.className === 'crumb')!.focus();
    p.refresh(false);
    expect(doc.activeElement!.className).toBe('crumb');
    expect(doc.activeElement!.textContent).toBe('fog.ts');
  });

  it('a closed panel never announces an answer that lands after it closed (Qodo db1522c7)', async () => {
    let fail: (e: unknown) => void = () => {};
    const h = panel(() => new Promise((_, reject) => { fail = reject; }));
    h.p.open(FOG);
    key('Escape');
    fail(new ViewError('The server is unreachable.'));
    await settle();
    expect(h.said).toEqual([]);
  });
});

