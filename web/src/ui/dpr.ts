// The device pixel ratio's changes (browser zoom, a move to another screen). A resize event isn't a reliable signal:
// the window's size and its ratio can change in separate steps, so a resize handler can read the old ratio and the
// new one then arrives with no event at all (the legend kept its pictures at the old ratio, PR #440 demo.spec). The
// media query for the current resolution fires `change` whenever the ratio leaves it; it is re-armed at the new one.

/** Calls `fn` with the new ratio after every change; returns its stop. A window without matchMedia never calls it. */
export function watchDpr(fn: (dpr: number) => void, win: Pick<Window, 'matchMedia' | 'devicePixelRatio'> | undefined = globalThis.window): () => void {
  if (typeof win?.matchMedia !== 'function') return () => {};
  let query: MediaQueryList | null = null;
  const changed = () => { arm(); fn(win.devicePixelRatio || 1); };
  const arm = () => {
    query?.removeEventListener('change', changed);
    query = win.matchMedia(`(resolution: ${win.devicePixelRatio || 1}dppx)`);
    query.addEventListener('change', changed);
  };
  arm();
  return () => query?.removeEventListener('change', changed);
}
