// visual-proof: the event-stream log a take hands the privacy scan holds every byte the view was handed (Qodo
// ae7bfb49, #341; 49072407 and f27692e2, PR #423). It is written where the view's bytes pass, a chunk at a time,
// so no byte reaches the view unlogged; the take's close stops the stream and returns the log in one call; and a
// page the scene reloads carries its log over in sessionStorage. Run in Node with its own fetch streams (the log
// touches only window.fetch, window.sessionStorage, pagehide and window.__vp*).
import { afterEach, describe, expect, it } from 'vitest';
import { installEventTee } from '../../../.claude/skills/visual-proof/scripts/events.js';

const enc = new TextEncoder();
const CHUNKS = ['event: fog\ndata: {"type":"fog","head":"abc"}\n\n', 'data: {"type":"layout","head":"abc"}\n\n'];

/** A page's window: its own fetch, the tab's session storage (kept across a reload), and its pagehide listeners. */
function windowOf(fetch: () => Promise<Response>, session: Map<string, string>): Window & { hide(): void } {
  const hide: (() => void)[] = [];
  const win = {
    fetch, addEventListener: (type: string, f: () => void) => { if (type === 'pagehide') hide.push(f); },
    sessionStorage: { getItem: (k: string) => session.get(k) ?? null, setItem: (k: string, v: string) => { session.set(k, v); }, removeItem: (k: string) => { session.delete(k); } },
    hide: () => { for (const f of hide) f(); },
  } as unknown as Window & { hide(): void };
  (globalThis as { window?: Window }).window = win;
  installEventTee();
  return win;
}

/** A page's window with a fetch that answers /api/events with these chunks and never ends, as the server's stream. */
const page = (): Window => windowOf(async () => new Response(new ReadableStream<Uint8Array>({ start(c) { for (const x of CHUNKS) c.enqueue(enc.encode(x)); } })), new Map());

/** The view reads `n` chunks of the stream it was given. */
async function viewReads(win: Window, n: number): Promise<string> {
  const r = (await win.fetch('http://127.0.0.1:1/api/events')).body!.getReader(), dec = new TextDecoder();
  let text = '';
  for (let i = 0; i < n; i++) text += dec.decode((await r.read()).value, { stream: true });
  return text;
}

const realDecode = TextDecoder.prototype.decode;
afterEach(() => { TextDecoder.prototype.decode = realDecode; delete (globalThis as { window?: Window }).window; });

/** A never-ending /api/events body whose chunks the test sends with `send`. */
function stream(): { body: () => Promise<Response>; send: (text: string) => void } {
  let c!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start(x) { c = x; } });
  return { body: async () => new Response(body), send: (t) => c.enqueue(enc.encode(t)) };
}

describe('every byte the view was handed is in the log, stream by stream and across a reload (Qodo f27692e2, PR #423 r2)', () => {
  it("never lets a stream's logged bytes stand in for another's: a broken stream's bytes are never handed to the view unlogged", async () => {
    const a = stream(), b = stream();
    let n = 0;
    const win = windowOf(async () => (n++ === 0 ? a.body() : b.body()), new Map());
    const ra = (await win.fetch('http://127.0.0.1:1/api/events')).body!.getReader();
    // stream A's logging breaks: whatever A then hands the view must be in the log, or not reach the view
    TextDecoder.prototype.decode = function () { throw new TypeError('decoder broke'); } as typeof realDecode;
    a.send('data: {"type":"fog","head":"only-on-stream-a"}\n\n');
    const viewA = await ra.read().then((x) => (x.done ? '' : realDecode.call(new TextDecoder(), x.value)), () => '');
    TextDecoder.prototype.decode = realDecode;
    // the view reconnects: stream B, logged
    const rb = (await win.fetch('http://127.0.0.1:1/api/events')).body!.getReader();
    b.send(CHUNKS[1]!);
    const viewB = realDecode.call(new TextDecoder(), (await rb.read()).value);
    const closing = win.__vpCloseEvents!();
    // the server goes on sending on B after the take began to close: logged on B, never handed to the view
    for (let i = 0; i < 6; i++) b.send('data: {"type":"layout","head":"late-on-b"}\n\n');
    const closed = await closing;
    expect(closed.ok).toBe(true);
    for (const seen of [viewA, viewB]) expect(closed.text).toContain(seen);
  });

  it("keeps what the page before a reload was handed: the log the take closes holds both pages' events", async () => {
    const session = new Map<string, string>();
    const first = stream();
    const one = windowOf(first.body, session);
    const r1 = (await one.fetch('http://127.0.0.1:1/api/events')).body!.getReader();
    first.send(CHUNKS[0]!);
    expect(realDecode.call(new TextDecoder(), (await r1.read()).value)).toBe(CHUNKS[0]);
    one.hide(); // the scene reloads the page (fonts does)
    const second = stream();
    const two = windowOf(second.body, session);
    const r2 = (await two.fetch('http://127.0.0.1:1/api/events')).body!.getReader();
    second.send(CHUNKS[1]!);
    expect(realDecode.call(new TextDecoder(), (await r2.read()).value)).toBe(CHUNKS[1]);
    const closed = await two.__vpCloseEvents!();
    expect(closed).toMatchObject({ ok: true, text: CHUNKS.join('') });
  });
});

describe('closing the event log (Qodo 49072407, PR #423)', () => {
  it("hands the view nothing more once the take has its log: no byte reaches the view that isn't in the log it returned", async () => {
    let source!: ReadableStreamDefaultController<Uint8Array>;
    const win = windowOf(async () => new Response(new ReadableStream<Uint8Array>({ start(c) { source = c; c.enqueue(enc.encode(CHUNKS[0]!)); } })), new Map());
    const r = (await win.fetch('http://127.0.0.1:1/api/events')).body!.getReader(), dec = new TextDecoder();
    let seen = dec.decode((await r.read()).value, { stream: true });
    expect(typeof win.__vpCloseEvents).toBe('function');
    const closed = await win.__vpCloseEvents!();
    // an event the server sends after the take took its log
    source.enqueue(enc.encode(CHUNKS[1]!));
    const late = await Promise.race([r.read().then((x) => (x.done ? '' : dec.decode(x.value, { stream: true }))), new Promise<string>((ok) => setTimeout(() => ok(''), 100))]);
    seen += late;
    expect(closed).toEqual({ ok: true, handed: enc.encode(CHUNKS[0]!).length, logged: enc.encode(CHUNKS[0]!).length, text: CHUNKS[0] });
    expect(seen).toBe(closed.text);
  });
});

describe('the event tee (#341)', () => {
  it('waits until its log holds every byte the view was handed, and then holds exactly what the view read', async () => {
    const win = page();
    expect(await viewReads(win, 2)).toBe(CHUNKS.join(''));
    expect(typeof win.__vpCloseEvents).toBe('function');
    const d = await win.__vpCloseEvents!();
    expect(d).toEqual({ ok: true, handed: enc.encode(CHUNKS.join('')).length, logged: enc.encode(CHUNKS.join('')).length, text: CHUNKS.join('') });
  });

  it("hands the view no chunk it couldn't log: when logging breaks, the stream errors instead of passing bytes past the log", async () => {
    const win = page();
    TextDecoder.prototype.decode = function () { throw new TypeError('decoder broke'); } as typeof realDecode;
    const r = (await win.fetch('http://127.0.0.1:1/api/events')).body!.getReader();
    await expect(r.read()).rejects.toThrow('decoder broke');
    TextDecoder.prototype.decode = realDecode;
    expect(await win.__vpCloseEvents!()).toEqual({ ok: true, handed: 0, logged: 0, text: '' });
  });

  it("fails the next page's close when a page's log couldn't be written as it went", async () => {
    const session = new Map<string, string>();
    const one = windowOf(stream().body, session);
    const set = Map.prototype.set;
    Map.prototype.set = function () { throw new Error('QuotaExceededError'); } as typeof set;
    try { one.hide(); } finally { Map.prototype.set = set; }
    const two = windowOf(stream().body, session);
    expect((await two.__vpCloseEvents!()).ok).toBe(false);
  });

  it("fails the close on a page without session storage: an earlier page's log can't have been carried over", async () => {
    const win = { fetch: async () => new Response(''), addEventListener: () => {} } as unknown as Window;
    (globalThis as { window?: Window }).window = win;
    installEventTee();
    expect((await win.__vpCloseEvents!()).ok).toBe(false);
  });
});
