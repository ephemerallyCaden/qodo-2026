// The file highlight on the real view (file-highlight): opening a file lights its own area of its planet (its
// territory, web/src/model/highlight.ts) in the starfield's two bright colours, over its fog's cloud as an x-ray,
// while its planet is in focus; its continent's other files' ground lights one band, and nothing else on the frame
// changes. The area each pixel shows is found on the CPU by casting the pixel's view ray onto the planet's sphere
// and turning the hit into the surface's own frame, so a pixel is checked against the area it really shows.
import { expect, test } from '@playwright/test';
import type { RenderInput } from '../../src/core/contract/api.js';
import type { DirId, FileId } from '../../src/core/snapshot/types.js';
import { palette } from '../../src/core/palette.js';
import { basis, eyeOf, focusPose, fovOf, fromCameraPose, startPose, toCameraPose, type OrbitPose } from '../../web/src/camera/pose.js';
import { surfacePlan } from '../../web/src/model/fog.js';
import { highlightMarks, MARK } from '../../web/src/model/highlight.js';
import { TURNS, turnAngle } from '../../web/src/model/motion.js';
import { planetCentre, surfaceDirection, systemModel } from '../../web/src/model/system.js';
import { centresOf } from '../../web/src/model/territory.js';
import { add, dot, scale, sub, type Vec3 } from '../../web/src/model/vec.js';
import { assertRendered, hex, LOW_RES, rgbaAt, type Frame } from './frame.js';
import { fogFor, MINI, openView, render, systemView } from './harness.js';

const model = systemModel(MINI);
const SRC = model.planets.find((p) => p.path === 'src')!;
const WEB = model.planets.find((p) => p.path === 'web')!;
/** src's second file: it shares src's own continent with the first (context), the third grows from src/<sub>. */
const LIT = SRC.surface.settlements[1]!;
const LIT_ID = LIT.fileId as FileId;
const plan = surfacePlan(SRC.surface);
const marks = highlightMarks(plan, SRC.surface.settlements.map((s) => s.dirId), LIT.fileId)!;
const FRAME = 0;
const LAVENDER = palette.world.stars[1];
const STARLIGHT = new Set<string>(palette.world.stars);
const CLOUD = new Set<string>(palette.world.cloud);
/** Every drawn file fogged, so the fog's cloud lies over the lit area. */
const FOGGED = fogFor(MINI, () => true);
/** The close-up the directory view glides to: src at hero framing, turned so the lit file's settlement faces the camera. */
const POSE: OrbitPose = focusPose(startPose(model), planetCentre(SRC, FRAME), SRC.radius, surfaceDirection(SRC, LIT.cell, FRAME));
const BASE: RenderInput = { layout: MINI, fog: FOGGED, focus: { dirId: SRC.dirId as DirId }, camera: toCameraPose(POSE), depthFade: false };

/** The mark of the surface the view ray through (x, y) (internal px from the top left) meets on src, or null when it misses src. */
function markAt(pose: OrbitPose, x: number, y: number): number | null {
  const { width: W, height: H } = LOW_RES;
  const b = basis(pose.yaw, pose.pitch), tanV = Math.tan((fovOf(pose) * Math.PI) / 360);
  const ndc = { x: (2 * x) / W - 1, y: 1 - (2 * y) / H };
  const ray = add(b.fwd, add(scale(b.right, ndc.x * tanV * (W / H)), scale(b.up, ndc.y * tanV)));
  const d = scale(ray, 1 / Math.hypot(...ray));
  const eye = eyeOf(pose), oc = sub(eye, planetCentre(SRC, FRAME));
  const hb = dot(oc, d), disc = hb * hb - (dot(oc, oc) - SRC.radius * SRC.radius);
  if (disc < 0 || hb >= 0) return null;
  const w = scale(add(oc, scale(d, -hb - Math.sqrt(disc))), 1 / SRC.radius); // the hit, world-aligned, unit sphere
  const t = turnAngle(FRAME, TURNS.surface), c = Math.cos(t), s = Math.sin(t);
  const q: Vec3 = [w[0] * c + w[2] * s, w[1], -w[0] * s + w[2] * c]; // undo the surface's turn (system.ts surfaceDirection)
  const n = plan.territory.cells, cc = centresOf(n);
  let best = -2, cell = 0;
  for (let i = 0; i < n; i++) {
    const v = q[0] * cc[3 * i]! + q[1] * cc[3 * i + 1]! + q[2] * cc[3 * i + 2]!;
    if (v > best) { best = v; cell = i; }
  }
  return marks[cell]!;
}

/** Each pixel's mark where it and 4 points 0.4 px round it agree (else 'edge'), or 'off' where all miss src. */
function classify(pose: OrbitPose): ('off' | 'edge' | number)[] {
  const { width: W, height: H } = LOW_RES, out: ('off' | 'edge' | number)[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].map(([dx, dy]) => markAt(pose, x + dx!, y + dy!));
    out.push(m.every((v) => v === null) ? 'off' : m.every((v) => v === m[0]) ? m[0]! : 'edge');
  }
  return out;
}

const colourAt = (f: Frame, i: number) => hex(rgbaAt(f.rgba, i * 4));
const same = (a: Frame, b: Frame, i: number) => rgbaAt(a.rgba, i * 4) === rgbaAt(b.rgba, i * 4);

test.describe('file highlight (file-highlight)', () => {
  test('the opened file\'s own area lights in starlight, through its cloud; its continent lights a band; nothing else changes', async ({ page }) => {
    const view = await openView(page, systemView());
    const [base] = await render(view, { ...BASE, highlight: null }, [FRAME]);
    const [lit] = await render(view, { ...BASE, highlight: LIT_ID }, [FRAME]);
    assertRendered(lit!.pixels, lit!.stats, LOW_RES);
    expect(view.errors).toEqual([]);
    const at = classify(fromCameraPose(toCameraPose(POSE)));
    const where = (k: 'off' | 'edge' | number) => at.flatMap((v, i) => (v === k ? [i] : []));
    const file = where(MARK.file), context = where(MARK.context), none = where(MARK.none), off = where('off');
    expect(file.length, 'the lit area is on the visible side after the turn').toBeGreaterThan(200);
    expect(context.length).toBeGreaterThan(0);

    // the area: every pixel the starlight lavender, where the cloud covered it too (the x-ray)
    const unlit = file.filter((i) => colourAt(lit!.pixels, i) !== LAVENDER);
    expect(unlit.length, `area pixels not lit: ${unlit.slice(0, 8).map((i) => `${i % LOW_RES.width},${Math.floor(i / LOW_RES.width)} ${colourAt(lit!.pixels, i)}`).join(' ')}`).toBe(0);
    const clouded = file.filter((i) => CLOUD.has(colourAt(base!.pixels, i)));
    expect(clouded.length, 'the fog\'s cloud covers part of the area without the highlight').toBeGreaterThan(20);

    // the context: its ground one band lighter (some pixels change), never starlight
    const lifted = context.filter((i) => !same(base!.pixels, lit!.pixels, i));
    expect(lifted.length).toBeGreaterThan(0);
    expect(context.filter((i) => STARLIGHT.has(colourAt(lit!.pixels, i)) && !STARLIGHT.has(colourAt(base!.pixels, i)))).toEqual([]);

    // everything else: exactly the frame without the highlight (the rest of the planet, its fog, space and the other bodies)
    const changed = [...none, ...off].filter((i) => !same(base!.pixels, lit!.pixels, i));
    expect(changed.length, `pixels outside the area and its continent changed: ${changed.slice(0, 8).join(' ')}`).toBe(0);
  });

  test('display only: the same selection gives the same pixels, and it draws only while its planet is in focus', async ({ page }) => {
    const view = await openView(page, systemView());
    const [a] = await render(view, { ...BASE, highlight: LIT_ID }, [FRAME]);
    const [b] = await render(view, { ...BASE, highlight: LIT_ID }, [FRAME]);
    assertRendered(a!.pixels, a!.stats, LOW_RES); // every frame compared below must have drawn (Qodo b87dab04: equal blanks prove nothing)
    expect(Buffer.compare(Buffer.from(a!.pixels.rgba), Buffer.from(b!.pixels.rgba))).toBe(0);
    // another planet in focus: no light anywhere, exactly the frame with no file selected
    const away: RenderInput = { ...BASE, focus: { dirId: WEB.dirId as DirId } };
    const [off] = await render(view, { ...away, highlight: LIT_ID }, [FRAME]);
    const [none] = await render(view, { ...away, highlight: null }, [FRAME]);
    assertRendered(off!.pixels, off!.stats, LOW_RES);
    expect(Buffer.compare(Buffer.from(off!.pixels.rgba), Buffer.from(none!.pixels.rgba))).toBe(0);
    // a file with no area on the map lights nothing
    const [ghost] = await render(view, { ...BASE, highlight: 'f_ffffffffffff' as FileId }, [FRAME]);
    const [plain] = await render(view, { ...BASE, highlight: null }, [FRAME]);
    assertRendered(ghost!.pixels, ghost!.stats, LOW_RES);
    expect(view.errors).toEqual([]);
    expect(Buffer.compare(Buffer.from(ghost!.pixels.rgba), Buffer.from(plain!.pixels.rgba))).toBe(0);
  });
});
