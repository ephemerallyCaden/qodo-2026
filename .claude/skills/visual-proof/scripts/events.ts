// visual-proof: the live event stream's tee. Installed in the page before the view's own script, as its own
// init script (instrumentPage), so it must reference nothing outside itself.
//
// The privacy scan reads the event log a take writes, so the log must hold every byte the view was handed
// (Qodo ae7bfb49, #341). The tee's reader ran detached, and the take read the log without waiting for it,
// with /api/events left out of its quiet-network wait: nothing said the log was whole, and a reader that
// failed stopped logging without a word. Now both sides are counted: the bytes handed on toward the view and
// the bytes logged. __vpCloseEvents(ms), the take's one call at its end, first stops handing the view any more
// bytes, so the count can't grow after the check (Qodo 49072407, PR #423: a chunk arriving between a passed check
// and the take reading the log reached the view unlogged), then waits until the log holds every byte handed to
// the view and returns the log with the counts in the same call; or says it doesn't by then (the take then stops:
// nothing unscanned is passed as scanned).

declare global {
  interface Window { __vpEvents?: string[]; __vpCloseEvents?: (ms: number) => Promise<{ ok: boolean; handed: number; logged: number; text: string }> }
}

/** Tees every /api/events response into window.__vpEvents, counting both sides; adds window.__vpCloseEvents. */
export function installEventTee(): void {
  window.__vpEvents = [];
  let handed = 0, logged = 0, closed = false;
  const f = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const res = await f(input, init);
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes('/api/events') || !res.body) return res;
    const [mine, theirs] = res.body.tee();
    void (async () => {
      const r = mine.getReader(), dec = new TextDecoder();
      try {
        for (;;) {
          const { done, value } = await r.read();
          if (done) { window.__vpEvents!.push(dec.decode()); return; }
          window.__vpEvents!.push(dec.decode(value, { stream: true }));
          logged += value.byteLength;
        }
      } catch {
        // the log stops here; the drain sees fewer bytes logged than handed, and the take stops
      }
    })();
    // once the take has closed the log, nothing more reaches the view
    const counted = theirs.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(chunk, c) { if (closed) return; handed += chunk.byteLength; c.enqueue(chunk); } }));
    return new Response(counted, { status: res.status, statusText: res.statusText, headers: res.headers });
  };
  window.__vpCloseEvents = (ms) => new Promise((resolve) => {
    closed = true;
    const until = Date.now() + ms;
    const check = () => {
      if (logged >= handed) resolve({ ok: true, handed, logged, text: window.__vpEvents!.join('') });
      else if (Date.now() > until) resolve({ ok: false, handed, logged, text: '' });
      else setTimeout(check, 5);
    };
    check();
  });
}
