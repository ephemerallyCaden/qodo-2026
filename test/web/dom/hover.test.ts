// The Hover class (web/src/ui/hover.ts) against a fake canvas and document, as the other DOM tests do (Vitest has
// no DOM): many pointer moves make one probe a loop tick; a hit sets the pointer cursor, marks the thing and shows
// its lines (text only through textContent); leaving, a press, a drag, a dialog or the tour clear it; touch never
// hovers; and hovering never touches anything but the cursor, the tooltip and the mark.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cachedMark, Hover, markHover, startHover, type HoverHit, type HoverTarget, type LiveHoverHost } from '../../../web/src/ui/hover.js';
import { startPose } from '../../../web/src/camera/pose.js';
import { systemModel } from '../../../web/src/model/system.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';
import { session } from '../../fixtures/drones.js';
import type { DirId } from '../../../src/core/snapshot/types.js';

class FakeEl {
  id = '';
  className = '';
  textContent = '';
  hidden = false;
  children: FakeEl[] = [];
  style: Record<string, string> = {};
  /** Layout reads and rebuilds, counted: a resting pointer must cause none. */
  reads = { size: 0, rect: 0, rebuilds: 0 };
  get offsetWidth() { this.reads.size++; return 120; }
  get offsetHeight() { return 60; }
  attrs = new Map<string, string>();
  listeners = new Map<string, ((e: unknown) => void)[]>();
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  replaceChildren(...c: FakeEl[]) { this.reads.rebuilds++; this.children = c; }
  append(...c: FakeEl[]) { this.children.push(...c); }
  addEventListener(type: string, fn: (e: unknown) => void) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
  getBoundingClientRect() { this.reads.rect++; return { left: 10, top: 20, width: 640, height: 360 }; }
  closest() { return null; }
  fire(type: string, e: Record<string, unknown> = {}) { for (const fn of this.listeners.get(type) ?? []) fn(e); }
}

let body: FakeEl, doc: FakeEl;
beforeEach(() => {
  body = new FakeEl();
  doc = new FakeEl();
  vi.stubGlobal('innerWidth', 1280);
  vi.stubGlobal('innerHeight', 720);
  vi.stubGlobal('document', { body, createElement: () => new FakeEl(), querySelectorAll: () => [], addEventListener: (t: string, fn: (e: unknown) => void) => doc.addEventListener(t, fn) });
});
afterEach(() => { vi.unstubAllGlobals(); });

const PLANET: HoverHit = { target: { kind: 'planet', index: 0 }, lines: ['src/aa', '2 files', '2 fogged · 0% mastery', 'health: lush', 'click to focus'], click: true };

function setup(hit: HoverHit | null = PLANET) {
  const canvas = new FakeEl();
  const probes: [number, number][] = [];
  const marks: (HoverTarget | null)[] = [];
  let wakes = 0, blocked = false;
  const hover = new Hover({ canvas: canvas as unknown as HTMLElement, probe: (x, y) => { probes.push([x, y]); return hit; },
    mark: (t) => marks.push(t), blocked: () => blocked, wake: () => { wakes++; } });
  const move = (x: number, y: number, over: Record<string, unknown> = {}) => canvas.fire('pointermove', { pointerType: 'mouse', buttons: 0, clientX: x + 10, clientY: y + 20, ...over });
  const tip = () => body.children[0];
  return { canvas, hover, probes, marks, move, tip, wakes: () => wakes, block: (on: boolean) => { blocked = on; } };
}

describe('hover', () => {
  it('many moves make one probe at the next tick, at the last point; the hit gets the pointer, a mark and its lines', () => {
    const h = setup();
    h.move(5, 5); h.move(50, 60); h.move(100, 120);
    expect(h.wakes()).toBe(1); // one wake for the burst
    expect(h.probes).toEqual([]);
    h.hover.tick();
    expect(h.probes).toEqual([[100, 120]]);
    h.hover.tick();
    expect(h.probes).toHaveLength(1); // nothing new: no probe
    expect(h.canvas.style['cursor']).toBe('pointer');
    expect(h.marks).toEqual([PLANET.target]);
    const tip = h.tip()!;
    expect(tip.id).toBe('hover-tip');
    expect(tip.attrs.get('role')).toBe('tooltip');
    expect(tip.hidden).toBe(false);
    expect(tip.children.map((c) => c.textContent)).toEqual(PLANET.lines);
    expect(tip.children.at(-1)!.className).toBe('hint');
    expect(tip.style['left']).toBe(`${10 + 100 + 16}px`); // beside the pointer
    expect(tip.style['top']).toBe(`${20 + 120 + 16}px`);
  });

  it('moving over the same thing marks it once', () => {
    const h = setup();
    h.move(1, 1); h.hover.tick(); h.move(2, 2); h.hover.tick();
    expect(h.probes).toHaveLength(2);
    expect(h.marks).toEqual([PLANET.target]);
  });

  it('leaving the canvas clears the cursor, the tooltip and the mark', () => {
    const h = setup();
    h.move(1, 1); h.hover.tick();
    h.canvas.fire('pointerleave');
    expect(h.canvas.style['cursor'] ?? '').toBe('');
    expect(h.tip()!.hidden).toBe(true);
    expect(h.marks).toEqual([PLANET.target, null]);
  });

  it('a press and a drag clear it, and a drag never probes', () => {
    const h = setup();
    h.move(1, 1); h.hover.tick();
    h.canvas.fire('pointerdown');
    expect(h.marks.at(-1)).toBeNull();
    h.move(3, 3, { buttons: 1 });
    h.hover.tick();
    expect(h.probes).toHaveLength(1);
    expect(h.tip()!.hidden).toBe(true);
  });

  it('touch never hovers', () => {
    const h = setup();
    h.move(1, 1, { pointerType: 'touch' });
    h.hover.tick();
    expect(h.probes).toEqual([]);
    expect(h.wakes()).toBe(0);
    expect(h.marks).toEqual([]);
  });

  it('nothing under the pointer: the default cursor and no tooltip', () => {
    const h = setup(null);
    h.move(1, 1); h.hover.tick();
    expect(h.canvas.style['cursor'] ?? '').toBe('');
    expect(h.marks).toEqual([]);
  });

  it('a thing a click does not act on shows its tooltip with the default cursor', () => {
    const h = setup({ target: { kind: 'star' }, lines: ['the star: this repo', 'info only'], click: false });
    h.move(1, 1); h.hover.tick();
    expect(h.canvas.style['cursor'] ?? '').toBe('');
    expect(h.tip()!.hidden).toBe(false);
  });

  it('a modal dialog or the tour holding the keyboard: no hover, and one taking it clears a hover', () => {
    const h = setup();
    h.block(true);
    h.move(1, 1); h.hover.tick();
    expect(h.probes).toEqual([]);
    h.block(false);
    h.move(1, 1); h.hover.tick();
    expect(h.marks).toEqual([PLANET.target]);
    h.block(true);
    doc.fire('focusin');
    expect(h.marks).toEqual([PLANET.target, null]);
    expect(h.tip()!.hidden).toBe(true);
  });

  it('a tooltip that would run off the right or bottom goes to the pointer\'s other side', () => {
    const h = setup();
    h.move(1200, 690); h.hover.tick();
    expect(h.tip()!.style['left']).toBe(`${10 + 1200 - 16 - 120}px`);
    expect(h.tip()!.style['top']).toBe(`${20 + 690 - 16 - 60}px`);
  });
});

describe('live hover probes in the click order', () => {
  const model = systemModel(miniLayout);
  function live(over: { arrow?: number | null; drone?: boolean; crew?: boolean; debris?: boolean; ship?: boolean; planet?: number | null; star?: boolean; focused?: number | null; territory?: string | null } = {}) {
    const canvas = new FakeEl();
    const view = { model, fog: miniFog, hover: null as HoverTarget | null, pass: { canvas },
      arrowAt: () => over.arrow ?? null, pickAt: () => over.planet ?? null, pickStarAt: () => over.star ?? false };
    let redraws = 0;
    const host = {
      view, pose: () => startPose(model), frame: () => 0, loaded: () => true, redraw: () => { redraws++; }, touring: () => false, wake: () => {},
      drones: { at: () => (over.drone ? session(1, model.planets[0]!.dirId as DirId) : null) },
      crew: { at: () => (over.crew ? { person: 'p_1', displayName: 'Ada', seed: 1, captain: false } : null) },
      debris: { at: () => (over.debris ? { id: 'x_1', cls: 'branch', ageStep: 2 } : null) },
      ship: () => (over.ship ? 'the crew ship, 6 aboard' : null),
      focused: () => over.focused ?? null,
      territory: (i: number) => (over.territory ? { fileId: over.territory, lines: [`file of planet ${i}`, 'fogged', 'click to open'] } : null),
    } as unknown as LiveHoverHost;
    const made = body.children.length; // this hover's tooltip comes after any an earlier one made
    const hover = startHover(host);
    canvas.fire('pointermove', { pointerType: 'mouse', buttons: 0, clientX: 50, clientY: 50 });
    hover.tick();
    const tip = body.children[made];
    return { view, canvas, lines: tip && !tip.hidden ? tip.children.map((c) => c.textContent) : null, redraws: () => redraws };
  }

  it('a planet: the view marks it and the tooltip ends "click to focus"', () => {
    const l = live({ planet: 0 });
    expect(l.view.hover).toEqual({ kind: 'planet', index: 0 });
    expect(l.redraws()).toBe(1);
    expect(l.lines![0]).toBe(model.planets[0]!.path);
    expect(l.lines!.at(-1)).toBe('click to focus');
    expect(l.canvas.style['cursor']).toBe('pointer');
  });

  it('the star is clickable: the pointer, its totals and "click to open"', () => {
    const l = live({ star: true });
    expect(l.view.hover).toEqual({ kind: 'star' });
    expect(l.lines![0]).toBe('the star: this repo');
    expect(l.lines!.at(-1)).toBe('click to open');
    expect(l.canvas.style['cursor']).toBe('pointer');
  });

  it('a drone before a planet, the crew before debris, debris before the ship, the ship before a planet', () => {
    expect(live({ drone: true, planet: 0 }).view.hover).toMatchObject({ kind: 'drone' });
    expect(live({ crew: true, debris: true }).view.hover).toEqual({ kind: 'crew', person: 'p_1' });
    expect(live({ debris: true, ship: true }).lines).toEqual(['abandoned branch', 'age: broken', 'click to open']);
    const ship = live({ ship: true, planet: 0 });
    expect(ship.view.hover).toEqual({ kind: 'ship' });
    expect(ship.lines).toEqual(['the crew ship, 6 aboard', 'click to focus']);
  });

  it('an edge arrow to the star says free flight; empty space shows nothing', () => {
    expect(live({ arrow: -1, planet: 0 }).lines!.at(-1)).toBe('click for free flight');
    const l = live();
    expect(l.lines).toBeNull();
    expect(l.view.hover).toBeNull();
  });

  it('fu-territory: on the focused planet, the territory under the pointer is the hover, with its file\'s tooltip, never the planet\'s bracket', () => {
    const l = live({ planet: 0, focused: 0, territory: 'f_00000000000b' });
    expect(l.view.hover).toEqual({ kind: 'territory', index: 0, fileId: 'f_00000000000b' });
    expect(l.lines).toEqual(['file of planet 0', 'fogged', 'click to open']);
    expect(l.canvas.style['cursor']).toBe('pointer');
  });

  it('fu-territory: an unfocused planet, or another planet than the focused one, keeps the bracket and "click to focus"', () => {
    for (const over of [{ planet: 0, focused: null, territory: 'f_00000000000b' }, { planet: 1, focused: 0, territory: 'f_00000000000b' }]) {
      const l = live(over);
      expect(l.view.hover).toEqual({ kind: 'planet', index: over.planet });
      expect(l.lines!.at(-1)).toBe('click to focus');
    }
    // the focused planet where no territory is found (its rim): the planet, as before
    expect(live({ planet: 0, focused: 0, territory: null }).view.hover).toEqual({ kind: 'planet', index: 0 });
  });
});

describe('a resting pointer costs nothing per tick', () => {
  it('moves over the same thing with the same lines rebuild and measure the tooltip once, and read the canvas box once a move', () => {
    const canvas = new FakeEl();
    const rects: unknown[] = [];
    const hover = new Hover({ canvas: canvas as unknown as HTMLElement, probe: (_x, _y, rect) => { rects.push(rect); return PLANET; },
      mark: () => {}, blocked: () => false, wake: () => {} });
    for (let k = 0; k < 5; k++) {
      canvas.fire('pointermove', { pointerType: 'mouse', buttons: 0, clientX: 100 + k, clientY: 100 });
      hover.tick();
      hover.tick(); // a tick with no move since: nothing
    }
    const tip = body.children[0]!;
    expect(tip.reads.rebuilds, 'tooltip rebuilds').toBe(1);
    expect(tip.reads.size, 'tooltip measures').toBe(1);
    expect(canvas.reads.rect, 'canvas box reads: one a move, none in the probe or the placement').toBe(5);
    expect(rects.every((r) => (r as { left: number }).left === 10)).toBe(true); // the probe gets the move's box
    expect(tip.style['left']).toBe(`${104 + 16}px`); // still follows the pointer (clientX + the offset)
    expect(tip.children.map((c) => c.textContent)).toEqual(PLANET.lines);
  });

  it('new lines rebuild it; after a clear the same lines are rebuilt and measured again', () => {
    const canvas = new FakeEl();
    let hit: HoverHit = PLANET;
    const hover = new Hover({ canvas: canvas as unknown as HTMLElement, probe: () => hit, mark: () => {}, blocked: () => false, wake: () => {} });
    const move = () => { canvas.fire('pointermove', { pointerType: 'mouse', buttons: 0, clientX: 5, clientY: 5 }); hover.tick(); };
    move();
    hit = { ...PLANET, lines: ['src/aa', '3 files', 'click to focus'] };
    move();
    const tip = body.children[0]!;
    expect(tip.reads.rebuilds).toBe(2);
    expect(tip.children.map((c) => c.textContent)).toEqual(hit.lines);
    canvas.fire('pointerleave');
    move();
    expect(tip.reads.rebuilds).toBe(3);
    expect(tip.reads.size).toBe(3);
  });

  it('the bracket buffer is the same one while its box and size hold, with markHover\'s pixels; a new box gets a new one', () => {
    const mark = cachedMark();
    const box = { x: 20, y: 10, w: 16, h: 12 };
    const a = mark(box, 64, 36)!;
    expect(mark({ ...box }, 64, 36), 'a resting pointer: no new buffer').toBe(a);
    expect(Buffer.from(a).equals(Buffer.from(markHover(null, box, 64, 36)!))).toBe(true); // pixels identical
    const b = mark({ ...box, x: 21 }, 64, 36)!;
    expect(b).not.toBe(a);
    expect(Buffer.from(a).equals(Buffer.from(markHover(null, box, 64, 36)!)), 'a kept buffer is never written again').toBe(true);
    expect(mark({ ...box, x: 21 }, 80, 36)).not.toBe(b); // another target size
    expect(mark(null, 64, 36)).toBeNull();
  });
});
