// The event stream's same-scan reload racing an overlay refresh, in the live view (#231, #255), for
// crew-panel.spec.ts and drone-panel.spec.ts. live.ts reloads the layout on every event-stream connect, right after
// the first load, while that load's crew and drone refreshes are still out. On a loaded runner the first overlay
// answer and the reload's layout land together; the overlay's setter then compiles while the reload builds and
// compiles its scene, and the reload's own refresh of the overlay comes once its scene is swapped in. Before #262 the
// swap dropped the overlay the HUD had just reported, until that refresh drew it again (seconds on SwiftShader).
import type { Page } from '@playwright/test';

/** Overlay draws and HUD lines in the order the page met them (an init script: no closures over test code). */
type Entry = ['frame', number, number] | ['hud', string] | ['req', string];

/**
 * Test seam, as an init script after any that replaces requestAnimationFrame: each animation-frame tick that draws
 * logs ['frame', draws by a program whose shader source holds `mark`, all draws]; each change of the HUD line `hud`
 * logs ['hud', text]; each fetch logs ['req', path] (the path only, no query, never a header).
 */
export function overlaySeam(a: { mark: string; hud: string }): void {
  const log: Entry[] = [];
  (window as unknown as { __overlay: Entry[] }).__overlay = log;
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...x: unknown[]) => unknown>;
  const sources = new WeakMap<object, string>(), marked = new WeakSet<object>();
  let current: object | null = null, tally = { marked: 0, all: 0 };
  const wrap = (name: string, before: (x: unknown[]) => void) => {
    const real = gl[name];
    if (real) gl[name] = function (this: unknown, ...x: unknown[]) { before(x); return real.apply(this, x); };
  };
  wrap('shaderSource', (x) => { sources.set(x[0] as object, x[1] as string); });
  wrap('attachShader', (x) => { if ((sources.get(x[1] as object) ?? '').includes(a.mark)) marked.add(x[0] as object); });
  wrap('useProgram', (x) => { current = (x[0] as object | null) ?? null; });
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    wrap(name, () => { tally.all++; if (current !== null && marked.has(current)) tally.marked++; });
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((ts) => {
    tally = { marked: 0, all: 0 };
    cb(ts);
    if (tally.all > 0) log.push(['frame', tally.marked, tally.all]);
  });
  const realFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    log.push(['req', new URL(raw, location.href).pathname]);
    return realFetch(input, init);
  };
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById(a.hud);
    if (el) new MutationObserver(() => log.push(['hud', el.textContent ?? ''])).observe(el, { childList: true, characterData: true, subtree: true });
  });
}

/**
 * The frames drawn since the HUD line first held `ready`: how many, how many of them without the overlay, and how
 * many came after the reload's own refresh of `api` was sent (its scene swapped in). Null before that line.
 */
export async function sinceReady(page: Page, ready: string, api: string): Promise<{ frames: number; without: number; afterSwap: number } | null> {
  const log = await page.evaluate(() => (window as unknown as { __overlay: Entry[] }).__overlay);
  const at = log.findIndex((e) => e[0] === 'hud' && e[1].includes(ready));
  if (at < 0) return null;
  const swap = log.map((e, i) => (e[0] === 'req' && e[1] === api ? i : -1)).filter((i) => i >= 0)[1] ?? Infinity;
  const frames = log.flatMap((e, i) => (e[0] === 'frame' && i > at ? [{ i, marked: e[1] }] : []));
  return { frames: frames.length, without: frames.filter((f) => f.marked === 0).length, afterSwap: frames.filter((f) => f.i > swap).length };
}

/**
 * Routes `api` and /api/layout so the race happens as on a loaded runner: the first `api` answer and the second
 * layout answer (the event stream's reload) are held until both are in hand, then given to the page together, the
 * overlay's first; the reload's own refresh of `api` (its second request) is answered `holdMs` later. `refreshed`
 * resolves when that refresh is sent, `released` once its answer is let go.
 */
export async function raceReload(page: Page, api: string, holdMs: number): Promise<{ refreshed: Promise<void>; released: () => boolean }> {
  const latch = <T>() => { let open!: (v: T) => void; const p = new Promise<T>((r) => { open = r; }); return { p, open }; };
  const layoutIn = latch<void>(), overlayOut = latch<void>(), refreshed = latch<void>();
  let calls = 0, layouts = 0, released = false;
  await page.route(`**${api}`, async (route) => {
    const n = ++calls;
    if (n === 1) {
      const response = await route.fetch();
      await layoutIn.p;
      await route.fulfill({ response });
      overlayOut.open();
      return;
    }
    if (n === 2) {
      refreshed.open();
      await new Promise((r) => setTimeout(r, holdMs));
      released = true;
    }
    await route.continue();
  });
  await page.route('**/api/layout', async (route) => {
    if (++layouts !== 2) return route.continue();
    const response = await route.fetch();
    layoutIn.open();
    await overlayOut.p;
    await route.fulfill({ response });
  });
  return { refreshed: refreshed.p, released: () => released };
}
