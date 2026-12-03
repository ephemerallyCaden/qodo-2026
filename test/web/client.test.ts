// The live data client (#30) against a fake fetch: the token header on every request, readable
// errors for each failure, and live updates that are never dropped silently (Rule 1).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API, TOKEN_HEADER } from '../../src/core/contract/api.js';
import { TOUR_TIMEOUT_MS, ViewError, serverClient } from '../../web/src/data/client.js';
import { miniLayout } from '../fixtures/contract/mini.js';

const TOKEN = 'aB3-_cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV3wX4yZ5a';
type Call = { url: string; init: RequestInit };

function fakeFetch(answer: (url: string) => Response): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => { calls.push({ url, init }); return answer(url); });
  return calls;
}
const stream = (text: string) => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(text)); c.close(); } }), { status: 200 });

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('serverClient', () => {
  it('sends the token header, same-origin, uncached and without redirects', async () => {
    const calls = fakeFetch(() => new Response(JSON.stringify(miniLayout), { status: 200 }));
    expect((await serverClient(TOKEN).layout()).planets).toHaveLength(3);
    expect(calls[0]!.url).toBe(API.layout);
    expect(calls[0]!.init).toMatchObject({ headers: { [TOKEN_HEADER]: TOKEN }, cache: 'no-store', credentials: 'same-origin', redirect: 'error' });
  });

  it('turns a refusal, a 404 or bad JSON into a readable ViewError', async () => {
    fakeFetch(() => new Response('', { status: 401 }));
    await expect(serverClient(TOKEN).layout()).rejects.toThrow(/answered 401[\s\S]*refused the token/);
    fakeFetch(() => new Response('', { status: 404 }));
    await expect(serverClient(TOKEN).layout()).rejects.toThrow(/Run `commet scan`/);
    fakeFetch(() => new Response('{not json', { status: 200 }));
    await expect(serverClient(TOKEN).layout()).rejects.toBeInstanceOf(ViewError);
  });

  it('shows the server\'s message for a status without a hint, such as a mismatched pair\'s 500 (#64), and only a short single line', async () => {
    const message = 'state error: the snapshot (of aaaaaaa) and the layout (of bbbbbbb) come from different scans; run `commet scan`';
    fakeFetch(() => new Response(JSON.stringify({ error: message }), { status: 500 }));
    await expect(serverClient(TOKEN).fog()).rejects.toMatchObject({ title: `${API.fog} answered 500.`, detail: [message] });
    // A status with a hint keeps the hint.
    fakeFetch(() => new Response(JSON.stringify({ error: message }), { status: 404 }));
    await expect(serverClient(TOKEN).fog()).rejects.toMatchObject({ detail: [expect.stringContaining('Run `commet scan` in the repository')] });
    for (const body of ['', 'oops', '{"error":7}', JSON.stringify({ error: 'x'.repeat(301) }), JSON.stringify({ error: 'two\nlines' }), 'null']) {
      fakeFetch(() => new Response(body, { status: 500 }));
      await expect(serverClient(TOKEN).fog(), body).rejects.toMatchObject({ title: `${API.fog} answered 500.`, detail: [] });
    }
  });

  it('follows events and reports malformed ones instead of dropping them silently', async () => {
    const HEAD_ABC = 'abc'.padEnd(40, '0'); // a full commit id: a live event's head is one (#270)
    vi.useFakeTimers();
    const calls = fakeFetch(() => stream(`: hi\n\ndata: {"type":"layout","head":"${HEAD_ABC}"}\n\ndata: garbage\n\n`));
    const events: unknown[] = [], status: string[] = [];
    const stop = serverClient(TOKEN).follow((e) => events.push(e), (s) => status.push(s));
    await vi.waitFor(() => expect(status).toContain('ignored 1 malformed live update'));
    expect(events).toEqual([{ type: 'layout', head: HEAD_ABC }]);
    expect(calls[0]!.url).toBe(API.events);
    expect(calls[0]!.init.headers).toEqual({ [TOKEN_HEADER]: TOKEN });
    stop();
  });
});

describe('serverClient: the first-run tour\'s flag (onboarding O5)', () => {
  it('reads every answer\'s body, a 501 too, so no request is left open (visual-proof waits for network quiet: PR #280 render)', async () => {
    const answers: Response[] = [];
    fakeFetch(() => { const r = new Response(JSON.stringify({ error: 'tour state not available' }), { status: 501 }); answers.push(r); return r; });
    const c = serverClient(TOKEN);
    expect(await c.tour!()).toBeNull();
    expect(await c.tourSeen!()).toBeNull();
    expect(answers.map((r) => r.bodyUsed)).toEqual([true, true]);
  });

  it('fails, not forever and not as "no flag", when the server says nothing: the request is aborted after TOUR_TIMEOUT_MS and said (Qodo 44d7cd16, #313)', async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [];
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
      signals.push(init.signal!);
      init.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    }));
    const c = serverClient(TOKEN);
    const read = c.tour!();
    const write = c.tourSeen!();
    const settled = Promise.allSettled([read, write]);
    await vi.advanceTimersByTimeAsync(TOUR_TIMEOUT_MS);
    const [r, w] = await settled;
    // a 501 is "no flag kept" (null); a timeout is a failure the tour says, its write not taken as done (Rule 8)
    for (const [got, path] of [[r, API.tour], [w, API.tourSeen]] as const) {
      expect(got.status, path).toBe('rejected');
      expect((got as PromiseRejectedResult).reason).toBeInstanceOf(ViewError);
      expect(((got as PromiseRejectedResult).reason as ViewError).title).toBe(`${path} didn't answer within ${TOUR_TIMEOUT_MS / 1000} s.`);
    }
    expect(signals.map((s) => s.aborted)).toEqual([true, true]);
  });

  it('still reads a real answer, and says a failure', async () => {
    fakeFetch((url) => (url === API.tour ? new Response(JSON.stringify({ schemaVersion: 'tour.1', seen: false }), { status: 200 })
      : new Response(JSON.stringify({ error: 'state error: .git/commet/tour.json is unreadable (not JSON)' }), { status: 500 })));
    const c = serverClient(TOKEN);
    expect(await c.tour!()).toEqual({ schemaVersion: 'tour.1', seen: false });
    await expect(c.tourSeen!()).rejects.toMatchObject({ detail: ['state error: .git/commet/tour.json is unreadable (not JSON)'] });
  });
});

describe('serverClient: the debrief notice\'s switch (#213 AC 2)', () => {
  it('reads the switch and turns it off with exactly {"debrief":false}; a 501 answers null, its body read', async () => {
    const calls = fakeFetch((url) => (url === API.notices ? new Response(JSON.stringify({ schemaVersion: 'notices.1', debrief: true }), { status: 200 })
      : new Response(JSON.stringify({ ok: true, notices: { schemaVersion: 'notices.1', debrief: false } }), { status: 200 })));
    const c = serverClient(TOKEN);
    expect(await c.notices!()).toEqual({ schemaVersion: 'notices.1', debrief: true });
    expect(await c.setNotices!(false)).toEqual({ schemaVersion: 'notices.1', debrief: false });
    expect(calls.map((x) => [x.url, x.init.method ?? 'GET', x.init.body ?? null])).toEqual([[API.notices, 'GET', null], [API.noticesSet, 'POST', '{"debrief":false}']]);
    const answers: Response[] = [];
    fakeFetch(() => { const r = new Response(JSON.stringify({ error: 'notices state not available' }), { status: 501 }); answers.push(r); return r; });
    const off = serverClient(TOKEN);
    expect(await off.notices!()).toBeNull();
    expect(await off.setNotices!(false)).toBeNull();
    expect(answers.map((r) => r.bodyUsed)).toEqual([true, true]);
  });

  it('refuses an answer of another shape, and says a refused write or a failure', async () => {
    fakeFetch((url) => (url === API.notices ? new Response(JSON.stringify({ schemaVersion: 'notices.1', debrief: 'no' }), { status: 200 })
      : new Response(JSON.stringify({ ok: false, error: 'not a notices action' }), { status: 400 })));
    const c = serverClient(TOKEN);
    await expect(c.notices!()).rejects.toBeInstanceOf(ViewError);
    await expect(c.setNotices!(false)).rejects.toMatchObject({ detail: ['not a notices action'] });
  });
});
