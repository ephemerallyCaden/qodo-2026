// visual-proof: the live event stream's log. Installed in the page before the view's own script, as its own
// init script (instrumentPage), so it must reference nothing outside itself.
//
// The privacy scan reads the event log a take writes, so the log must hold every byte the view was handed
// (Qodo ae7bfb49, #341). The log is written where the view's bytes pass: each /api/events response reaches the
// view through a transform that logs a chunk, then hands it on, in the same step. So no byte reaches the view
// unlogged, whatever happens to any stream (a tee's separate reader could fail on one stream while another
// stream's bytes made the shared counts look whole: Qodo f27692e2, PR #423 r2), and a chunk that can't be
// logged errors that stream instead of reaching the view. __vpCloseEvents(), the take's one call at its end,
// stops handing the view anything more and returns the log in the same call (Qodo 49072407). A page the scene
// reloads keeps what it was handed: the log goes into the tab's sessionStorage on pagehide, and the next
// document's log starts from it. Each page marks the stored log open when it starts and pagehide writes it
// closed, so a page whose log didn't get written (no session storage, or a failed write) fails the next page's
// close, as does a page without session storage (the take's own 127.0.0.1 pages always have it).

declare global {
  interface Window { __vpEvents?: string[]; __vpCloseEvents?: () => Promise<{ ok: boolean; handed: number; logged: number; text: string }> }
}

/** Logs every /api/events response as the view is handed it; adds window.__vpCloseEvents. */
export function installEventTee(): void {
  const KEY = '__vp.events';
  let carried: { text: string; handed: number; logged: number; open?: boolean } = { text: '', handed: 0, logged: 0 };
  // `lost`: an earlier page's log may be missing (it was still open, or there is no session storage), so the close fails
  let handed = 0, logged = 0, closed = false, lost = false;
  try {
    const was = window.sessionStorage.getItem(KEY);
    if (was) carried = JSON.parse(was) as typeof carried;
    if (carried.open) lost = true;
    window.sessionStorage.setItem(KEY, JSON.stringify({ ...carried, open: true }));
  } catch {
    lost = true;
  }
  const log: string[] = [];
  window.__vpEvents = log;
  const flushes: (() => void)[] = [];
  const text = () => { for (const f of flushes) f(); return carried.text + log.join(''); };
  window.addEventListener('pagehide', () => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ text: text(), handed: carried.handed + handed, logged: carried.logged + logged, ...(lost ? { open: true } : {}) }));
    } catch {
      lost = true;
    }
  });
  const f = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const res = await f(input, init);
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes('/api/events') || !res.body) return res;
    const dec = new TextDecoder();
    // the decoder's held bytes (a split character) go into the log when it is read
    flushes.push(() => { const rest = dec.decode(); if (rest) log.push(rest); });
    const logging = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, c) {
        if (closed) return; // once the take has the log, nothing more reaches the view
        log.push(dec.decode(chunk, { stream: true })); // throws: the stream errors, and the view never gets the chunk
        logged += chunk.byteLength;
        handed += chunk.byteLength;
        c.enqueue(chunk);
      },
    });
    return new Response(res.body.pipeThrough(logging), { status: res.status, statusText: res.statusText, headers: res.headers });
  };
  window.__vpCloseEvents = async () => {
    closed = true;
    const all = { handed: carried.handed + handed, logged: carried.logged + logged };
    return { ok: !lost && all.logged >= all.handed, ...all, text: text() };
  };
}
