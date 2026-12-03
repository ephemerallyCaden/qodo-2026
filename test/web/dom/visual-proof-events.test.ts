// visual-proof: the event-stream log a take hands the privacy scan holds every byte the view was handed (Qodo
// ae7bfb49, #341). The tee's reader ran detached and the take read window.__vpEvents without waiting for it,
// and /api/events is left out of the take's quiet-network wait, so nothing said the log was whole. Now both
// sides are counted, and the take waits until the log holds every byte handed to the view, or stops. Run in
// Node with its own fetch streams (the tee touches nothing but window.fetch and window.__vp*).
import { afterEach, describe, expect, it } from 'vitest';
import { installEventTee } from '../../../.claude/skills/visual-proof/scripts/events.js';

const enc = new TextEncoder();
const CHUNKS = ['event: fog\ndata: {"type":"fog","head":"abc"}\n\n', 'data: {"type":"layout","head":"abc"}\n\n'];

/** A page's window with a fetch that answers /api/events with these chunks and never ends, as the server's stream. */
function page(): Window {
  const win = {
    fetch: async () => new Response(new ReadableStream<Uint8Array>({ start(c) { for (const x of CHUNKS) c.enqueue(enc.encode(x)); } })),
  } as unknown as Window;
  (globalThis as { window?: Window }).window = win;
  installEventTee();
  return win;
}

/** The view reads `n` chunks of the stream it was given. */
async function viewReads(win: Window, n: number): Promise<string> {
  const r = (await win.fetch('http://127.0.0.1:1/api/events')).body!.getReader(), dec = new TextDecoder();
  let text = '';
  for (let i = 0; i < n; i++) text += dec.decode((await r.read()).value, { stream: true });
  return text;
}

const realDecode = TextDecoder.prototype.decode;
afterEach(() => { TextDecoder.prototype.decode = realDecode; delete (globalThis as { window?: Window }).window; });

describe('the event tee (#341)', () => {
  it('waits until its log holds every byte the view was handed, and then holds exactly what the view read', async () => {
    const win = page();
    expect(await viewReads(win, 2)).toBe(CHUNKS.join(''));
    expect(typeof win.__vpDrainEvents).toBe('function');
    const d = await win.__vpDrainEvents!(1000);
    expect(d).toEqual({ ok: true, handed: enc.encode(CHUNKS.join('')).length, logged: enc.encode(CHUNKS.join('')).length });
    expect(win.__vpEvents!.join('')).toBe(CHUNKS.join(''));
  });

  it("says so when its log can't hold what the view was handed (its reader failed), so the take stops instead of passing a partial log", async () => {
    const win = page();
    // the tee's reader decodes what it logs; this breaks it (the view below reads the raw bytes)
    TextDecoder.prototype.decode = function () { throw new TypeError('decoder broke'); } as typeof realDecode;
    const r = (await win.fetch('http://127.0.0.1:1/api/events')).body!.getReader();
    for (let i = 0; i < 2; i++) await r.read();
    expect(typeof win.__vpDrainEvents).toBe('function');
    const d = await win.__vpDrainEvents!(50);
    expect(d.ok).toBe(false);
    expect(d.handed).toBe(enc.encode(CHUNKS.join('')).length);
    expect(d.logged).toBeLessThan(d.handed);
  });
});
