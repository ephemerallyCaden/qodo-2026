// The event stream's same-scan reload racing an overlay refresh, in the live view (#231, #255), for
// crew-panel.spec.ts and drone-panel.spec.ts. live.ts reloads the layout on every event-stream connect, right after
// the first load, while that load's crew and drone refreshes are still out. On a loaded runner the first overlay
// answer and the reload's layout land together; the overlay's setter then compiles while the reload builds and
// compiles its scene, and the reload's own refresh of the overlay comes once its scene is swapped in. Before #262 the
// swap dropped the overlay the HUD had just reported, until that refresh drew it again (seconds on SwiftShader).
import type { Page } from '@playwright/test';

/** What the page met, in order (an init script: no closures over test code). */
type Entry = ['frame', number, number] | ['hud', string] | ['req', string] | ['res', string];
interface Race { log: Entry[]; release(): void }

/**
 * Test seam, as an init script after any that replaces requestAnimationFrame. It sets the race up in the page's own
 * fetch, in the order a loaded runner meets it, whatever the timing:
 * - the first `api` answer is held until the reload's layout and fog answers (the second of each) are in the page;
 * - the reload's layout is then held until the overlay's setter starts compiling (a program whose shader source holds
 *   `mark` links), so the reload builds its scene while that compile is under way. Three's compileAsync, without
 *   KHR_parallel_shader_compile on SwiftShader, resolves in call order: the setter lands first, on the scene the
 *   reload replaces, and the HUD says so before the swap;
 * - the reload's own refresh of `api` (its second answer) is held until the test calls `release()`.
 * It logs ['frame', draws by a `mark` program, all draws] for each animation frame that draws, ['hud', text] for each
 * change of the HUD line `hud`, ['req', path] for each fetch and ['res', path] for each held answer handed to the view
 * (the path only, no query, never a header).
 */
export function raceSeam(a: { mark: string; hud: string; api: string }): void {
  const log: Entry[] = [];
  const latch = () => { let open!: () => void; const p = new Promise<void>((r) => { open = r; }); return { p, open }; };
  const layoutIn = latch(), fogIn = latch(), linked = latch(), released = latch();
  let overlayOut = false;
  (window as unknown as { __race: Race }).__race = { log, release: () => released.open() };
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...x: unknown[]) => unknown>;
  const sources = new WeakMap<object, string>(), marked = new WeakSet<object>();
  let current: object | null = null, tally = { marked: 0, all: 0 };
  const wrap = (name: string, before: (x: unknown[]) => void) => {
    const real = gl[name];
    if (real) gl[name] = function (this: unknown, ...x: unknown[]) { before(x); return real.apply(this, x); };
  };
  wrap('shaderSource', (x) => { sources.set(x[0] as object, x[1] as string); });
  wrap('attachShader', (x) => { if ((sources.get(x[1] as object) ?? '').includes(a.mark)) marked.add(x[0] as object); });
  wrap('linkProgram', (x) => { if (overlayOut && marked.has(x[0] as object)) linked.open(); });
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
  /** The answer read in full, so the view has it the moment it's let go. */
  const inHand = async (res: Response) => new Response(await res.text(), { status: res.status, statusText: res.statusText, headers: res.headers });
  const calls = new Map<string, number>();
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = new URL(raw, location.href).pathname;
    const n = (calls.get(path) ?? 0) + 1;
    calls.set(path, n);
    log.push(['req', path]);
    if (path === a.api && n <= 2) {
      const res = await inHand(await realFetch(input, init));
      if (n === 1) {
        await Promise.all([layoutIn.p, fogIn.p]);
        await new Promise((r) => setTimeout(r, 0)); // the reload's fog is parsed first, so its layout needn't wait for it
        overlayOut = true;
      } else await released.p;
      log.push(['res', path]);
      return res;
    }
    if ((path === '/api/layout' || path === '/api/fog') && n === 2) {
      const res = await inHand(await realFetch(input, init));
      if (path === '/api/fog') { fogIn.open(); return res; }
      layoutIn.open();
      await linked.p;
      return res;
    }
    return realFetch(input, init);
  };
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById(a.hud);
    if (el) new MutationObserver(() => log.push(['hud', el.textContent ?? ''])).observe(el, { childList: true, characterData: true, subtree: true });
  });
}

/**
 * What the page met since the HUD line first held `ready`: the frames drawn, those without the overlay, those after
 * the reload's own refresh of `api` was sent (its scene swapped in), and whether it was sent; and how many `api`
 * answers the view has had in all (1 while the reload's refresh is held). Null before that line.
 */
export async function sinceReady(page: Page, ready: string, api: string):
  Promise<{ frames: number; without: number; afterSwap: number; swapped: boolean; answers: number } | null> {
  const log = await page.evaluate(() => (window as unknown as { __race: Race }).__race.log);
  const at = log.findIndex((e) => e[0] === 'hud' && e[1].includes(ready));
  if (at < 0) return null;
  const swap = log.map((e, i) => (e[0] === 'req' && e[1] === api ? i : -1)).filter((i) => i >= 0)[1];
  const frames = log.flatMap((e, i) => (e[0] === 'frame' && i > at ? [{ i, marked: e[1] }] : []));
  return {
    frames: frames.length, without: frames.filter((f) => f.marked === 0).length,
    afterSwap: swap === undefined ? 0 : frames.filter((f) => f.i > swap).length, swapped: swap !== undefined,
    answers: log.filter((e) => e[0] === 'res' && e[1] === api).length,
  };
}

/** The fetches, held answers and HUD lines the page met, in order: what a failed race test logs, so it says where it waited. */
export async function raceTrail(page: Page): Promise<string> {
  if (page.isClosed()) return 'the page is closed';
  const log = await page.evaluate(() => (window as unknown as { __race?: Race }).__race?.log ?? []);
  return log.filter((e) => e[0] !== 'frame').map((e) => e.join(' ')).join('; ');
}

/** Lets the reload's own refresh of the overlay answer (a closed page has nothing to release). */
export async function release(page: Page): Promise<void> {
  if (!page.isClosed()) await page.evaluate(() => (window as unknown as { __race?: Race }).__race?.release());
}
