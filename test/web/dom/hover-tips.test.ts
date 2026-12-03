// Hover feedback's pure parts (web/src/ui/hover.ts): each tooltip's lines from what the view already holds (the
// last says what a click does), and the bracket drawn into the pixel pass's overlay: whole internal px in the UI's
// ink round the thing's box, nothing inside it, clipped at the target's edges, and no change at all without a box.
import { describe, expect, it } from 'vitest';
import { startPose } from '../../../web/src/camera/pose.js';
import { planetCentre, systemModel } from '../../../web/src/model/system.js';
import { BRACKET, BRACKET_COLOUR, crewTip, debrisTip, droneTip, markHover, planetTip, screenBox, starTip, territoryTip } from '../../../web/src/ui/hover.js';
import { UI_COLOURS } from '../../../web/src/ui/colours.js';
import { palette } from '../../../src/core/palette.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';
import { session } from '../../fixtures/drones.js';
import type { DirId } from '../../../src/core/snapshot/types.js';

const model = systemModel(miniLayout);
const ink = [1, 3, 5].map((k) => parseInt(BRACKET_COLOUR.slice(k, k + 2), 16));

describe('tooltips', () => {
  it('fu-territory: a territory\'s tooltip names its file, its fog level and the click', () => {
    expect(territoryTip('src/core/fog.ts', 2)).toEqual(['src/core/fog.ts', 'fogged', 'click to open']);
    expect(territoryTip('src/core/fog.ts', 1)).toEqual(['src/core/fog.ts', 'misted (read)', 'click to open']);
    expect(territoryTip(null, 0)).toEqual(['a file on this planet', 'clear (understood)', 'click to open']);
  });

  it('a planet says its name, files, fog and mastery, and health, then "click to focus"', () => {
    const p = model.planets[0]!;
    const fog = miniFog.planets.find((x) => x.dirId === p.dirId)!;
    const lines = planetTip(p, miniFog);
    expect(lines[0]).toBe(p.path);
    expect(lines[1]).toBe(`${fog.total} ${fog.total === 1 ? 'file' : 'files'}`);
    expect(lines[2]).toMatch(new RegExp(`^${fog.fogged} fogged · \\d+% mastery$`));
    expect(lines[3]).toBe(`health: ${p.band}`);
    expect(lines.at(-1)).toBe('click to focus');
  });

  it('without a fog view a planet says its fog is unknown (Rule 1), never 0 fogged', () => {
    expect(planetTip(model.planets[0]!, null)[2]).toBe('fog unreadable');
  });

  it('the star says the repo and its totals', () => {
    const lines = starTip(model, miniFog, 'info only');
    expect(lines[0]).toBe('the star: this repo');
    expect(lines[1]).toMatch(new RegExp(`^${model.planets.length} planets? · \\d+ files?$`));
    expect(lines.at(-1)).toBe('info only');
  });

  it('a drone says its session, when it ended and its home, then "click to open"', () => {
    const s = { ...session(1, 'aa' as DirId), endedAt: '2026-11-13T09:30:00.000Z' };
    const lines = droneTip(s, 'src/aa');
    expect(lines).toEqual([`${s.tool} main session`, 'ended 2026-11-13 09:30:00 UTC', 'on src/aa', 'click to open']);
  });

  it('debris says its kind and age; a crew member only their name (Rule 6)', () => {
    expect(debrisTip({ cls: 'branch', ageStep: 1 })).toEqual(['abandoned branch', 'age: weathered', 'click to open']);
    expect(crewTip({ displayName: 'Ada‮L', captain: false })).toEqual(['Ada L', 'click to see what they worked on']);
    expect(crewTip({ displayName: 'Me', captain: true })[0]).toBe('you, the captain');
  });
});

describe('the bracket', () => {
  const W = 64, H = 36;
  const at = (rgba: Uint8Array, x: number, y: number) => [...rgba.slice(4 * (y * W + x), 4 * (y * W + x) + 4)];

  it('is the UI ink, a palette colour that is not the event teal', () => {
    expect(BRACKET_COLOUR).toBe(UI_COLOURS.ink);
    expect(palette.accent.teal).not.toContain(BRACKET_COLOUR);
  });

  it('without a box the overlay is returned as given: an unhovered frame is unchanged', () => {
    expect(markHover(null, null, W, H)).toBeNull();
    const rgba = new Uint8Array(W * H * 4).fill(7);
    const out = markHover(rgba, null, W, H);
    expect(out).toBe(rgba);
    expect(out!.every((v) => v === 7)).toBe(true);
  });

  it('draws four corners in ink round the box, opaque, with nothing inside or between the corners', () => {
    const box = { x: 20, y: 10, w: 16, h: 12 };
    const out = markHover(null, box, W, H)!;
    const { width: lw, gap } = BRACKET;
    const x0 = box.x - gap - lw, y0 = box.y - gap - lw, x1 = box.x + box.w + gap + lw - 1, y1 = box.y + box.h + gap + lw - 1;
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const) expect(at(out, x, y)).toEqual([...ink, 255]);
    expect(at(out, x0 + lw, y0 + lw)).toEqual([0, 0, 0, 0]); // the corner's inside
    for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) expect(at(out, x, y)[3]).toBe(0);
    expect(at(out, box.x + box.w / 2, y0)[3]).toBe(0); // the top edge's middle: corners only
    let n = 0;
    for (let i = 3; i < out.length; i += 4) if (out[i] === 255) n++;
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < out.length; i += 4) if (out[i + 3] === 255) expect([...out.slice(i, i + 3)]).toEqual(ink); // one colour, no blend
  });

  it('keeps what the overlay drew elsewhere and clips at the target edges', () => {
    const rgba = new Uint8Array(W * H * 4);
    rgba.set([1, 2, 3, 255], 4 * (30 * W + 60));
    const out = markHover(rgba, { x: -4, y: -4, w: 10, h: 10 }, W, H)!;
    expect(out).toBe(rgba);
    expect(at(out, 60, 30)).toEqual([1, 2, 3, 255]);
    expect(out.length).toBe(W * H * 4);
  });

  it("a planet's screen box is centred on its projected centre", () => {
    const p = model.planets[0]!, pose = startPose(model);
    const b = screenBox([{ centre: planetCentre(p, 0), radius: p.radius }], pose, 320, 180)!;
    expect(b.w).toBeGreaterThan(0);
    expect(b.w).toBe(b.h);
    expect(b.x).toBeGreaterThanOrEqual(-b.w);
    expect(b.x).toBeLessThan(320);
    const two = screenBox([{ centre: planetCentre(p, 0), radius: p.radius }, { centre: planetCentre(p, 0), radius: p.radius / 2 }], pose, 320, 180)!;
    expect(two).toEqual(b); // a box round several spheres (the ship's hull) holds them all
    expect(screenBox([], pose, 320, 180)).toBeNull();
  });
});
