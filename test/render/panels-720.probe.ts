// panels-720 probe (#250 #222 #260 #198 #190 #191): evidence for the debugger's report, not a check. Opt-in, outside CI:
// `npx playwright test -c test/render/probe.config.ts panels-720`. It prints measurements, and fails only when it can't
// measure. Parts:
//  A. the collision matrix on the showcase at common sizes: every fixed panel and HUD control, which overlap, what a
//     pointer at each control's centre lands on, and the label canvas's pixels under each open panel;
//  B. a docked panel in the top-right corner (the review panel closed): where dock.ts would put it against the HUD;
//  D. the same on the debris scene's own repo (its click target, engine's pieces), built and scanned as the scene does;
//  C. #260 part 2: how far the visual-proof debris scene's bracket focus (from the bare start pose) is from the live
//     view's (from Home, which frames the debris shells and the crew's ship), on the showcase's pieces.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { CrewView } from '../../src/core/contract/crew.js';
import type { DebrisView } from '../../src/core/contract/debris.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { readCrew } from '../../src/state/crew.js';
import { readDebrisView } from '../../src/state/debris.js';
import { debris as debrisScene } from '../../.claude/skills/visual-proof/scenes/debris.js';
import { bracketPose } from '../../.claude/skills/visual-proof/scenes/helpers.js';
import { focusPose, project, startPose, type OrbitPose } from '../../web/src/camera/pose.js';
import { shipCorners } from '../../web/src/crew/place.js';
import { seatCrew } from '../../web/src/crew/select.js';
import { orbitPoint, planDebris, shellPoints, withDebrisHomes } from '../../web/src/debris/place.js';
import { drawables } from '../../web/src/debris/select.js';
import { chooseDock, dockBox, DOCKS, droneTrack } from '../../web/src/drones/dock.js';
import { planetCentre, systemModel, type SystemModel } from '../../web/src/model/system.js';
import { buildShip } from '../../web/src/render/ship-spec.js';
import { cli } from '../fixtures/cli.js';
import { SHOWCASE_DATA_DIR, SHOWCASE_MANIFEST, type ShowcaseManifest } from '../fixtures/showcase/manifest.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const DATA = join(import.meta.dirname, '../fixtures/showcase', SHOWCASE_DATA_DIR);
const manifest = JSON.parse(readFileSync(join(DATA, SHOWCASE_MANIFEST), 'utf8')) as ShowcaseManifest;
const file = <T>(name: string): T => JSON.parse(readFileSync(join(DATA, name), 'utf8')) as T;
const route = <T>(r: keyof ShowcaseManifest['routes']): T => file<T>(manifest.routes[r]);
const keyed = <T>(table: Record<string, string>, key: string, missing: string): Promise<T> =>
  Promise.resolve(table[key] === undefined ? ({ ok: false, error: missing } as T) : file<T>(table[key]!));

const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

async function showcase(): Promise<CommetServer> {
  const state = realTempDir('commet-panels-probe-');
  writeFileSync(join(state, 'snapshot.json'), readFileSync(join(DATA, manifest.routes['/api/snapshot'])));
  writeFileSync(join(state, 'layout.json'), readFileSync(join(DATA, manifest.routes['/api/layout'])));
  const server = await startServer({
    stateDir: state, webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: async () => route('/api/fog'), beacons: async () => route('/api/beacons'), cochange: async () => route('/api/cochange'),
    unseen: (q) => keyed(manifest.unseen, q.home ?? 'star', 'no-such-home'), diff: (q) => keyed(manifest.diff, q.fileId, 'no-such-file'),
    drones: async () => route('/api/drones'), droneDetail: (q) => keyed(manifest.droneDetail, q.key, 'no-such-session'),
    debris: async () => route('/api/debris'), debrisDetail: (q) => keyed(manifest.debrisDetail, q.id, 'no-such-item'),
    crew: async () => route('/api/crew'), crewDetail: (q) => keyed(manifest.crewDetail, q.person, 'no-such-person'),
  });
  servers.push(server);
  return server;
}

async function openAt(page: Page, url: string, W: number, H: number): Promise<void> {
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await expect(page.locator('#summary')).toContainText('planets:', { timeout: 60_000 });
  await expect(page.locator('#panel:not([hidden]) button[data-key^="file:"]').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#debris-hud')).toContainText('debris', { timeout: 15_000 });
  await page.waitForTimeout(300);
}

/** Every fixed box worth knowing and what covers what (the later one in the DOM paints on top: no z-index is set). */
const matrix = (page: Page) => page.evaluate(() => {
  const ids = ['hud', 'pixel-control', 'motion-control', 'tree-toggle', 'counts', 'drones-hud', 'crew-hud', 'debris-hud', 'panel', 'drone-panel', 'crew-panel', 'debris-panel', 'tree'];
  const box = (id: string) => {
    const e = document.getElementById(id);
    if (!e || e.closest('[hidden]')) return null;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { x: Math.round(r.left), y: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) } : null;
  };
  const boxes = Object.fromEntries(ids.map((id) => [id, box(id)]));
  const overlaps: string[] = [];
  for (const [i, a] of ids.entries()) for (const b of ids.slice(i + 1)) {
    const A = boxes[a], B = boxes[b];
    if (!A || !B) continue;
    const w = Math.min(A.right, B.right) - Math.max(A.x, B.x), h = Math.min(A.bottom, B.bottom) - Math.max(A.y, B.y);
    const nested = document.getElementById(a)!.contains(document.getElementById(b)) || document.getElementById(b)!.contains(document.getElementById(a));
    if (w > 0 && h > 0 && !nested) overlaps.push(`${a} x ${b}: ${w}x${h} px`);
  }
  const hits = Object.fromEntries(['pixel-control', 'motion-control', 'tree-toggle'].map((id) => {
    const e = document.getElementById(id)!, r = e.getBoundingClientRect();
    const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return [id, h && e.contains(h) ? 'itself' : `${h?.tagName}${h?.id ? '#' + h.id : ''} in #${h?.closest('[id]')?.id}`];
  }));
  // the label canvas's opaque pixels under each open panel
  const c = document.getElementById('labels') as HTMLCanvasElement, cr = c.getBoundingClientRect(), ctx = c.getContext('2d')!;
  const labelPx = Object.fromEntries(['panel', 'drone-panel', 'crew-panel', 'debris-panel', 'tree'].map((id) => {
    const b = boxes[id];
    if (!b) return [id, null];
    const x0 = Math.max(0, b.x - cr.left), y0 = Math.max(0, b.y - cr.top), x1 = Math.min(c.width, b.right - cr.left), y1 = Math.min(c.height, b.bottom - cr.top);
    if (x1 <= x0 || y1 <= y0) return [id, 0];
    const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
    return [id, n];
  }));
  return { boxes, overlaps, hits, labelPx };
});

const SIZES = (process.env['PROBE_SIZES'] ?? '1280x720,1366x768,1440x900,1536x864,1920x1080,1024x768,720x900').split(',').map((s) => s.split('x').map(Number) as [number, number]);

test.describe('A. collision matrix on the showcase', () => {
  for (const [W, H] of SIZES) {
    test(`at ${W}x${H}: review panel open (default), then the directory view open`, async ({ page }) => {
      const server = await showcase();
      await openAt(page, server.url, W, H);
      console.log(`[A ${W}x${H} review open] ${JSON.stringify(await matrix(page))}`);
      // the directory view, by keyboard (the pointer can't reach the button at some sizes)
      await page.locator('#tree-toggle').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#tree')).toBeVisible();
      await page.waitForTimeout(300);
      console.log(`[A ${W}x${H} review + tree open] ${JSON.stringify(await matrix(page))}`);
      // the review panel closed: Escape inside it
      await page.keyboard.press('Escape');
      await page.locator('#panel button').first().focus();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      console.log(`[A ${W}x${H} review closed] ${JSON.stringify(await matrix(page))}`);
    });
  }
});

test.describe('B. a docked panel in the top-right corner', () => {
  test('which drones of the two-planet repo dock top-right at 1280x720 with the review panel closed, and the box that gives', async () => {
    const dir = realTempDir('commet-panels-probe-198-');
    const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
    git('init', '-q', '-b', 'main');
    for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
    for (const [path, text] of [['aa/one.ts', 'one\n'], ['aa/two.ts', 'two\n'], ['bb/three.ts', 'three\n'], ['README.md', '# r\n']]) {
      mkdirSync(dirname(join(dir, path!)), { recursive: true });
      writeFileSync(join(dir, path!), text!);
    }
    git('add', '-A');
    const at = '2026-10-10T09:00:00Z';
    execFileSync('git', ['commit', '-q', '-m', at], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
    const layout = JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1;
    const model = systemModel(layout), pose = startPose(model);
    for (const [W, H] of [[1280, 720], [1920, 1080]] as const) {
      const screen = { x: 0, y: 0, w: W, h: H }, panel = { w: 289, h: 381 }; // drone-panel.spec.ts's one-file panel
      const hud = W === 1280 ? { x: 1226, y: 52, w: 46, h: 22 } : { x: 1848, y: 68, w: 64, h: 30 }; // the files button, measured by panels-720.spec.ts
      const tops: string[] = [];
      for (const home of ['star', ...model.planets.map((p) => p.dirId as string)]) {
        for (let seed = 0; seed < 400; seed++) {
          const track = droneTrack(model, home, seed, 0, pose, screen);
          if (track.length === 0) continue;
          const d = chooseDock({ track, panel, window: { w: W, h: H }, topLeft: 60, topRight: hud.y + hud.h + 8, others: [], discs: [] }, null);
          if (d !== 'top-right') continue;
          const b = dockBox(d, { track, panel, window: { w: W, h: H }, topLeft: 60, topRight: hud.y + hud.h + 8, others: [], discs: [] });
          const over = Math.max(0, Math.min(b.x + b.w, hud.x + hud.w) - Math.max(b.x, hud.x)) * Math.max(0, Math.min(b.y + b.h, hud.y + hud.h) - Math.max(b.y, hud.y));
          tops.push(`${home}@${seed}: box ${Math.round(b.x)},${b.y}..${Math.round(b.x + b.w)},${b.y + b.h}; over the files button ${over} of ${hud.w * hud.h} px²`);
        }
      }
      console.log(`[B ${W}x${H}] ${tops.length} of ${(model.planets.length + 1) * 400} drones dock top-right (review panel closed): ${tops.slice(0, 6).join(' | ')}`);
      console.log(`[B ${W}x${H}] dockBox top-right for any drone: ${JSON.stringify(dockBox('top-right', { track: [], panel, window: { w: W, h: H }, topLeft: 60, topRight: hud.y + hud.h + 8, others: [], discs: [] }))} (DOCKS ${DOCKS.join(', ')})`);
    }
  });
});

test.describe('C. #260 part 2: the visual-proof bracket focus against the live one', () => {
  test('pieces on screen at each bracket focus: bare start pose (the scene) vs Home with the shells and the ship (the view)', () => {
    const W = 1280, H = 720;
    const base = systemModel(route<LayoutV1>('/api/layout')), items = drawables(route<DebrisView>('/api/debris'));
    const model = withDebrisHomes(base, planDebris(base, items).pieces.map((p) => p.home));
    const pieces = planDebris(model, items).pieces;
    const seats = seatCrew(route<CrewView>('/api/crew')).seats.length;
    const chain = (m: SystemModel, start: OrbitPose, index: number) => {
      let pose = start;
      for (let j = 0; j <= index; j++) { const p = m.planets[j]!; pose = focusPose(pose, planetCentre(p, 0), p.radius); }
      return pose;
    };
    const scene = startPose(base); // bracketPose: startPose(s.model), s.model = systemModel(layout)
    const shellsOnly = startPose(model, shellPoints(model));
    const live = startPose(model, [...shipCorners(model, seats > 0 ? buildShip(seats) : null), ...shellPoints(model)]); // View.homePose at frame 0
    const at = (pose: OrbitPose, q: (typeof pieces)[number]) => {
      const home = model.planets.find((p) => p.dirId === q.home)!, c = planetCentre(home, 0), o = orbitPoint(q.orbit, 0);
      const s = project(pose, [c[0] + o[0], c[1] + o[1], c[2] + o[2]]);
      return s ? [((s.x + 1) / 2) * W, ((1 - s.y) / 2) * H] as const : null;
    };
    const rows = model.planets.flatMap((p, index) => pieces.filter((q) => q.home === p.dirId).map((q) => {
      const a = at(chain(base, scene, index), q), b = at(chain(model, live, index), q), c = at(chain(model, shellsOnly, index), q);
      const off = (u: typeof a, v: typeof a) => (u && v ? Math.hypot(u[0] - v[0], u[1] - v[1]).toFixed(1) : 'off screen');
      return `${p.path} ${q.id}: scene ${a?.map(Math.round)} live ${b?.map(Math.round)}: ${off(a, b)} px off (shells only: ${off(a, c)} px)`;
    }));
    console.log(`[C ${W}x${H}] seats ${seats}; start dist scene ${scene.dist.toFixed(2)} live ${live.dist.toFixed(2)}; ${rows.join(' | ')}`);
    expect(rows.length).toBeGreaterThan(0);
  });
});

test.describe('D. #260 part 2 on the debris scene\'s own repo', () => {
  test('engine\'s pieces at its bracket focus: the scene\'s pose (bracketPose) vs the live view\'s (Home framing the shells and the ship)', async () => {
    test.setTimeout(300_000);
    const W = 1280, H = 720;
    const dir = realTempDir('commet-panels-probe-vp-');
    await debrisScene.repo!(dir);
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
    const layout = JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1;
    const view = await readDebrisView(dir), crew = await readCrew(dir);
    const base = systemModel(layout), items = drawables(view);
    const model = withDebrisHomes(base, planDebris(base, items).pieces.map((p) => p.home));
    const pieces = planDebris(model, items).pieces;
    const seats = seatCrew(crew).seats.length;
    const live = startPose(model, [...shipCorners(model, seats > 0 ? buildShip(seats) : null), ...shellPoints(model)]);
    const index = base.planets.findIndex((p) => p.path === 'engine');
    let livePose = live;
    for (let j = 0; j <= index; j++) { const p = model.planets[j]!; livePose = focusPose(livePose, planetCentre(p, 0), p.radius); }
    const scenePose = bracketPose(base, index, 0);
    const engine = model.planets[index]!, c = planetCentre(engine, 0);
    const px = (pose: OrbitPose, q: (typeof pieces)[number]) => {
      const o = orbitPoint(q.orbit, 0), s = project(pose, [c[0] + o[0], c[1] + o[1], c[2] + o[2]]);
      return s ? [((s.x + 1) / 2) * W, ((1 - s.y) / 2) * H] : null;
    };
    const rows = pieces.filter((q) => q.home === engine.dirId).map((q) => {
      const a = px(scenePose, q), b = px(livePose, q);
      return `${q.id}: scene ${a?.map(Math.round)} live ${b?.map(Math.round)}: ${a && b ? Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!).toFixed(1) : '-'} px`;
    });
    console.log(`[D ${W}x${H}] crew seats ${seats}, ${view.pieces.length} pieces; start pose dist scene ${startPose(base).dist.toFixed(2)} live ${live.dist.toFixed(2)}, target scene ${startPose(base).target.map((v) => v.toFixed(2))} live ${live.target.map((v) => v.toFixed(2))}; engine: ${rows.join(' | ')}`);
    expect(rows.length).toBeGreaterThan(0);
  });
});
