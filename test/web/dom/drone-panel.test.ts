// The drone panel's DOM (#148 AC 4, 6) against a small fake document: what the session-detail section
// holds for each state, that text only goes in through textContent, and the exact cells the timeline
// paints for a fixture, in palette colours by role. Vitest has no DOM, so the fake records what is built.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DETAIL_BUCKETS, type DroneDetail } from '../../../src/core/contract/drones.js';
import { timelineText } from '../../../web/src/drones/detail.js';
import { DronePanel, TIMELINE } from '../../../web/src/drones/panel.js';
import { UI_COLOURS } from '../../../web/src/ui/colours.js';
import { session } from '../../fixtures/drones.js';

interface Paint { fill: string; x: number; y: number; w: number; h: number }

/** Just enough of an element: children, text, class, attributes, a style and (for a canvas) a recording 2D context. */
class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  hidden = false;
  type = '';
  width = 0;
  height = 0;
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly paints: Paint[] = [];
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = [...c]; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  addEventListener() {}
  contains() { return false; }
  focus() {}
  getContext(kind: string) {
    if (this.tag !== 'canvas' || kind !== '2d') return null;
    const paints = this.paints;
    return { fillStyle: '', fillRect(x: number, y: number, w: number, h: number) { paints.push({ fill: this.fillStyle, x, y, w, h }); } };
  }
  /** Every element below, depth first. */
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
}

let root: FakeEl;
beforeEach(() => {
  root = new FakeEl('aside');
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('document', { activeElement: null, getElementById: (id: string) => (id === 'drone-panel' ? root : null), createElement: (tag: string) => new FakeEl(tag) });
});
afterEach(() => { vi.unstubAllGlobals(); });

const HEAD = '1'.repeat(40);
const buckets = new Array<number>(DETAIL_BUCKETS).fill(0);
buckets[0] = 10;
buckets[5] = 6;
buckets[23] = 3;
const detail: DroneDetail = {
  ok: true, schemaVersion: 'drone-detail.1', head: HEAD, key: session(1, 'star').key, startedAt: '2026-11-10T09:00:00Z', endedAt: '2026-11-10T11:00:00Z',
  files: [{ fileId: 'f_000000000002', path: 'src/a.ts', edits: 9 }, { fileId: 'f_000000000001', path: 'README.md', edits: 5 }, { fileId: 'f_000000000003', path: 'src/b.ts', edits: 2 }],
  otherFiles: 2, otherEdits: 3, buckets, spanMs: 7_200_000, needsRescan: false,
};
const open = () => {
  const p = new DronePanel();
  p.show(session(1, 'star'), 'the star');
  return p;
};
const section = () => root.children.find((c) => c.className === 'detail')!;

describe('the drone panel\'s session detail (#148)', () => {
  it('sits below the rows, and says it is loading until the answer comes', () => {
    open().showDetail({ kind: 'loading' });
    // the card (the panels redesign): kicker row, title, one line, the detail, REVIEW ITS FILES, then the rows behind "details"
    expect(root.children.map((c) => c.tag)).toEqual(['div', 'p', 'p', 'section', 'button', 'details']);
    expect(root.children[4]!.hidden).toBe(true); // no files yet: nothing to review
    // Not a live region: replacing it would make a screen reader re-read the whole list (Qodo PR #167 ef145633).
    expect(section().attrs['aria-live']).toBeUndefined();
    expect(section().text()).toBe('loading files…');
  });

  it('shows the timeline first, then the files by folder with their edit counts and the other files, then the timeline in words, in that order and no other (#190)', () => {
    open().showDetail({ kind: 'ready', detail });
    expect(section().children.map((c) => c.tag)).toEqual(['h3', 'canvas', 'p', 'h3', 'p', 'ul', 'p', 'ul', 'p', 'p']);
    const lines = section().children.filter((c) => c.tag !== 'canvas').map((c) => c.text());
    expect(lines).toEqual([
      'edits over time', '09:00 UTC 11:00 UTC',
      'files edited', 'top level', 'README.md 5 edits', 'src/', 'a.ts 9 edits b.ts 2 edits',
      '2 other files not at HEAD (deleted, renamed, excluded, on another branch or in a removed worktree): 3 edits',
      timelineText(detail),
    ]);
  });

  it('puts the axis\'s two ends under the graph\'s two ends: as wide as the graph, start then end (#191)', () => {
    open().showDetail({ kind: 'ready', detail: { ...detail, startedAt: '2026-11-03T10:15:00Z', endedAt: '2026-11-03T11:30:00Z', spanMs: 4_500_000 } });
    const [graph, axis] = [section().children[1]!, section().children[2]!];
    expect([graph.tag, axis.className]).toEqual(['canvas', 'axis']);
    expect(axis.style['width']).toBe(graph.style['width']);
    expect(axis.children.map((c) => [c.tag, c.textContent])).toEqual([['span', '10:15 UTC'], ['span', '11:30 UTC']]);
  });

  it('paints exactly the timeline\'s cells, nearest-neighbour, in palette colours by role (Rules 4 and 5)', () => {
    open().showDetail({ kind: 'ready', detail });
    const canvas = section().all().find((c) => c.tag === 'canvas')!;
    const { cell, gap, rows } = TIMELINE;
    expect([canvas.width, canvas.height]).toEqual([DETAIL_BUCKETS * (cell + gap) - gap, rows + 1]);
    expect([canvas.style['width'], canvas.style['height']]).toEqual([`${canvas.width * TIMELINE.upscale}px`, `${canvas.height * TIMELINE.upscale}px`]);
    expect(TIMELINE.upscale, 'the card\'s 18 px text: the graph 1.5× its first 2, so its axis fits under it (#191)').toBe(3);
    expect(canvas.attrs).toMatchObject({ role: 'img', 'aria-label': timelineText(detail) });
    expect(canvas.paints).toEqual([
      { fill: UI_COLOURS.space, x: 0, y: 0, w: canvas.width, h: canvas.height },
      { fill: UI_COLOURS.rule, x: 0, y: rows, w: canvas.width, h: 1 },
      // 10 → all 12 cells; 6 → ceil(7.2) = 8; 3 → ceil(3.6) = 4
      { fill: UI_COLOURS.ink, x: 0, y: 0, w: cell, h: 12 },
      { fill: UI_COLOURS.ink, x: 5 * (cell + gap), y: 4, w: cell, h: 8 },
      { fill: UI_COLOURS.ink, x: 23 * (cell + gap), y: 8, w: cell, h: 4 },
    ]);
  });

  it('scales to whole device pixels on a fractional device pixel ratio', () => {
    vi.stubGlobal('devicePixelRatio', 1.25);
    open().showDetail({ kind: 'ready', detail });
    const canvas = section().all().find((c) => c.tag === 'canvas')!;
    // round(3 × 1.25) = 4 device px per internal px
    expect(canvas.style['width']).toBe(`${(canvas.width * 4) / 1.25}px`);
  });

  it('with no files at HEAD, no "files edited" heading over an empty list: the other files and the timeline stay (#192)', () => {
    const none: DroneDetail = { ...detail, files: [], otherFiles: 9, otherEdits: 16 };
    open().showDetail({ kind: 'ready', detail: none });
    const lines = section().children.filter((c) => c.tag !== 'canvas').map((c) => c.text());
    expect(lines).not.toContain('files edited');
    expect(lines).toEqual([
      'edits over time', '09:00 UTC 11:00 UTC',
      '9 other files not at HEAD (deleted, renamed, excluded, on another branch or in a removed worktree): 16 edits',
      timelineText(none),
    ]);
    expect(section().children.some((c) => c.tag === 'canvas')).toBe(true);
  });

  it('a session with no edits says so instead of an empty list', () => {
    open().showDetail({ kind: 'ready', detail: { ...detail, files: [], otherFiles: 0, otherEdits: 0, buckets: new Array<number>(DETAIL_BUCKETS).fill(0) } });
    expect(section().children.map((c) => c.text())).toContain('no edits recorded');
  });

  it('a note or a failure is one line, and a new show starts the section empty', () => {
    const p = open();
    p.showDetail({ kind: 'failed', text: 'the repository was rescanned; the drones will follow the next update' });
    expect(section().text()).toBe('the repository was rescanned; the drones will follow the next update');
    p.show(session(2, 'star'), 'the star');
    expect(section().children).toEqual([]);
  });

  it('puts text in only through textContent, and outside text through plain() (no control or bidi characters)', () => {
    open().showDetail({ kind: 'ready', detail: { ...detail, files: [{ fileId: 'f_000000000001', path: 'src‮/x\u0007.ts', edits: 1 }], otherFiles: 0, otherEdits: 0,
      buckets: [1, ...new Array<number>(DETAIL_BUCKETS - 1).fill(0)] } });
    for (const e of root.all()) expect(Object.prototype.hasOwnProperty.call(e, 'innerHTML'), e.tag).toBe(false);
    expect(section().text()).not.toMatch(/[\p{Cc}\p{Cf}]/u);
    expect(section().text()).toMatch(/x\\u\{7\}\.ts/); // shown as an escape, so it can't pass for another name (780cbbf2)
  });
});

describe('where the drone panel docks (#189)', () => {
  const anchors = () => ({ left: root.style['left'], right: root.style['right'], top: root.style['top'], bottom: root.style['bottom'] });

  it('opens at its home in style.css, then docks at a corner by its inset edges, never animated', () => {
    const p = open();
    expect(p.docked).toBeNull();
    expect(anchors()).toEqual({ left: undefined, right: undefined, top: undefined, bottom: undefined }); // style.css's bottom left
    p.dock('bottom-right', 97);
    expect(p.docked).toBe('bottom-right');
    expect(anchors()).toEqual({ left: 'auto', right: '8px', top: 'auto', bottom: '40px' }); // it holds its bottom edge, so a list that loads grows it upward
    p.dock('top-left', 97);
    expect(anchors()).toEqual({ left: '8px', right: 'auto', top: '97px', bottom: 'auto' }); // under the planet info lines
    p.dock('top-right', 82);
    expect(anchors()).toEqual({ left: 'auto', right: '8px', top: '82px', bottom: 'auto' }); // under the HUD controls (#250)
    expect(Object.keys(root.style).some((k) => k.startsWith('transition'))).toBe(false);
  });

  it('opens at home again after it closes', () => {
    const p = open();
    p.dock('top-right', 0);
    p.hide();
    expect(p.docked).toBeNull();
    expect(anchors()).toEqual({ left: '', right: '', top: '', bottom: '' });
  });
});
