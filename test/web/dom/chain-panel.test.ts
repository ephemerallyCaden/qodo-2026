// The call-chain mission's panel (#204 AC 2–4) against a small fake document: it asks where the flow goes
// next, a miss shows the hint, a second reveals the hop, the chain so far is listed with its import or "agent
// says" tags and drawn on the map (the bodies reached, in order), a pass refetches the fog, closing clears the
// map's lines, text goes in only through textContent; and the answers' checks refuse a malformed one.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChainAnswerResult, ChainStartResult, ChainStep, HopView } from '../../../src/core/contract/chain.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import { checkChainAnswer, checkChainStart } from '../../../web/src/chain/check.js';
import { ChainPanel, type ChainHost } from '../../../web/src/chain/panel.js';
import type { ChainClient } from '../../../web/src/data/client.js';

class FakeEl {
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  textContent = '';
  className = '';
  hidden = true;
  type = '';
  readonly dataset: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, ((e: unknown) => void)[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { for (const x of c) { x.parent = this; this.children.push(x); } }
  replaceChildren(...c: FakeEl[]) { this.children = []; this.append(...c); }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  addEventListener(type: string, fn: (e: unknown) => void) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  contains(x: unknown): boolean { return x === this || this.children.some((c) => c.contains(x)); }
  focus() { doc.activeElement = this; }
  click() { for (const fn of this.on.get('click') ?? []) fn({}); }
  querySelector(sel: string): FakeEl | null {
    const keys = [...sel.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1]);
    return this.all().find((e) => keys.includes(e.dataset['key'])) ?? null;
  }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
}
let root: FakeEl;
const doc = { activeElement: null as FakeEl | null, getElementById: () => root, createElement: (tag: string) => new FakeEl(tag) };
beforeEach(() => { root = new FakeEl('aside'); doc.activeElement = null; vi.stubGlobal('document', doc); vi.stubGlobal('HTMLElement', FakeEl); });
afterEach(() => { vi.unstubAllGlobals(); });
const settle = () => new Promise((r) => setTimeout(r, 0));

const step = (path: string, home: string, imported: boolean, symbol: string): ChainStep => ({
  fileId: `f_${'0'.repeat(11)}${path.length}` as FileId, path, home: home as ChainStep['home'], symbol, why: `why ${symbol}`, imported, cite: { startLine: 2, endLine: 2, lines: [`function ${symbol}() {}`] },
});
const APP = step('api/app.ts', 'd_000000000001', false, 'handle');
const ROUTER = step('core/router.ts', 'd_000000000002', true, 'route');
const STORE = step('db/store.ts', 'd_000000000003', false, 'find');
const hop = (n: number, from: ChainStep, misses = 0): HopView => ({ hop: n, hops: 2, misses, prompt: `The flow is at ${from.symbol} in ${from.path}. Where does it go next?`,
  from: { fileId: from.fileId, path: from.path, home: from.home, symbol: from.symbol } });
const HEAD = 'a'.repeat(40);

function panel(answers: ChainAnswerResult[], start: ChainStartResult = { ok: true, chainId: 'c'.repeat(22), at: HEAD, start: APP, hop: hop(1, APP) }, consent = true) {
  const drawn: (readonly string[] | null)[] = [];
  const said: string[] = [];
  let fogs = 0, released = 0;
  const sent: unknown[] = [];
  const chain: ChainClient = { start: async () => start, answer: async (b) => { sent.push(b); return answers.shift()!; } };
  const host: ChainHost = { chain, head: () => HEAD, ensureConsent: async () => consent, refreshFog: async () => { fogs++; }, announce: (t) => { said.push(t); },
    release: () => { released++; }, draw: (b) => { drawn.push(b); }, bodyName: (h) => h };
  return { p: new ChainPanel(host, root as unknown as HTMLElement), drawn, said, sent, fogs: () => fogs, released: () => released };
}

describe('the chain panel (#204)', () => {
  it('asks where the flow goes next; a miss shows the hint, a second reveals the hop and tags it; the map draws the bodies reached', async () => {
    const h = panel([
      { ok: true, correct: false, hint: 'It\'s on core; api/app.ts imports it.', next: hop(1, APP, 1) },
      { ok: true, correct: false, revealed: true, step: ROUTER, next: hop(2, ROUTER) },
      { ok: true, correct: true, step: STORE, done: { passed: false, cleared: [], found: 1, hops: 2 } },
    ]);
    await h.p.start({ fileId: APP.fileId, path: APP.path });
    await settle();
    expect(root.hidden).toBe(false);
    expect(root.text()).toContain('The flow is at handle in api/app.ts. Where does it go next?');
    expect(h.p.awaiting).toBe(true);
    expect(h.drawn.at(-1)).toEqual(['d_000000000001']);
    await h.p.answer({ dirId: 'd_000000000003' as never });
    expect(root.text()).toContain('Not there. It\'s on core; api/app.ts imports it.');
    await h.p.answer({ star: true });
    expect(root.text()).toContain('Revealed: that hop won\'t count.');
    const revealed = root.all().find((e) => e.className === 'step revealed')!;
    expect(revealed.text()).toMatch(/^route\s+in core\/router\.ts import · revealed why route/);
    expect(h.drawn.at(-1)).toEqual(['d_000000000001', 'd_000000000002']);
    await h.p.answer({ fileId: STORE.fileId });
    expect(root.text()).toContain('Not traced yet: 1 of 2 hops found on your own, so nothing was cleared.');
    expect(h.fogs()).toBe(0); // nothing cleared: no fog to refetch
    expect(h.p.awaiting).toBe(false);
    expect(h.sent).toEqual([{ chainId: 'c'.repeat(22), hop: 1, target: { dirId: 'd_000000000003' } }, { chainId: 'c'.repeat(22), hop: 1, target: { star: true } },
      { chainId: 'c'.repeat(22), hop: 2, target: { fileId: STORE.fileId } }]);
    h.p.close();
    expect(root.hidden).toBe(true);
    expect(h.drawn.at(-1)).toBeNull(); // the lines leave the map
  });

  it('a whole chain found says so, names every file cleared, and refetches the fog so the map clears them', async () => {
    const h = panel([{ ok: true, correct: true, step: ROUTER, next: hop(2, ROUTER) },
      { ok: true, correct: true, step: STORE, done: { passed: true, cleared: [APP.fileId, ROUTER.fileId, STORE.fileId], found: 2, hops: 2 } }]);
    await h.p.start({ fileId: APP.fileId, path: APP.path });
    await h.p.answer({ dirId: 'd_000000000002' as never });
    expect(root.text()).toContain('Right.');
    await h.p.answer({ fileId: STORE.fileId });
    expect(root.text()).toContain('You traced it: api/app.ts → core/router.ts → db/store.ts. Those 3 files are clear.');
    expect(h.fogs()).toBe(1);
  });

  it('says why a chain can\'t start, and asks for the AI opt-in first', async () => {
    const off = panel([], undefined, false);
    await off.p.start({ fileId: APP.fileId, path: APP.path });
    expect(root.text()).toContain('AI missions are off for this repo.');
    root = new FakeEl('aside');
    const none = panel([], { ok: false, error: 'no-chain' });
    await none.p.start({ fileId: APP.fileId, path: APP.path });
    expect(root.text()).toContain('No chain to trace from here');
    expect(none.p.awaiting).toBe(false);
  });

  it('labels a recorded chain (the demo) "recorded", as the mission panel does; a live one has no such tag (Qodo 1ccece1b)', async () => {
    // in the card's kicker row (the panels redesign)
    const tagIn = (e: { className: string; textContent: string; children: unknown[] }): boolean => (e.className === 'tag' && e.textContent === 'recorded') || (e.children as typeof e[]).some(tagIn);
    const recordedTag = () => tagIn(root.children[0]!);
    const live = panel([]);
    await live.p.start({ fileId: APP.fileId, path: APP.path });
    expect(root.text()).toContain('The flow is at handle in api/app.ts.');
    expect(recordedTag()).toBe(false);
    root = new FakeEl('aside');
    const rec = panel([{ ok: true, correct: true, step: ROUTER, next: hop(2, ROUTER) }], { ok: true, chainId: 'c'.repeat(22), at: HEAD, start: APP, hop: hop(1, APP), recorded: true });
    await rec.p.start({ fileId: APP.fileId, path: APP.path });
    expect(recordedTag()).toBe(true);
    await rec.p.answer({ dirId: 'd_000000000002' as never });
    expect(recordedTag()).toBe(true); // on every screen of the chain, not just its first
  });

  it('puts every agent-written string in through textContent, and Escape ends it', async () => {
    const evil = { ...ROUTER, symbol: '<img src=x onerror=alert(1)>', why: '<script>x</script>' };
    const h = panel([{ ok: true, correct: true, step: evil, next: hop(2, evil) }]);
    await h.p.start({ fileId: APP.fileId, path: APP.path });
    await h.p.answer({ dirId: 'd_000000000002' as never });
    expect(root.text()).toContain('<img src=x onerror=alert(1)>');
    expect(root.all().some((e) => e.tag === 'img' || e.tag === 'script')).toBe(false);
    for (const fn of root.on.get('keydown')!) fn({ key: 'Escape', preventDefault() {} });
    expect(root.hidden).toBe(true);
    expect(h.released()).toBe(1);
  });
});

describe('the chain answers\' checks', () => {
  const ok: ChainStartResult = { ok: true, chainId: 'c'.repeat(22), at: HEAD, start: APP, hop: hop(1, APP) };
  it('accept what the server sends and refuse a malformed or over-telling answer', () => {
    expect(checkChainStart(ok).ok).toBe(true);
    expect(checkChainStart({ ok: false, error: 'no-chain' }).ok).toBe(true);
    expect(checkChainStart({ ...ok, start: { ...APP, cite: { startLine: 2, endLine: 3, lines: ['one'] } } }).ok).toBe(false);
    expect(checkChainStart({ ...ok, hop: { ...hop(1, APP), hops: 9 } }).ok).toBe(false);
    expect(checkChainStart({ ok: false, error: 'mystery' }).ok).toBe(false);
    expect(checkChainStart({ ...ok, recorded: true }).ok).toBe(true);
    expect(checkChainStart({ ...ok, recorded: false }).ok).toBe(false);
    expect(checkChainAnswer({ ok: true, correct: true, step: ROUTER, next: hop(2, ROUTER) }).ok).toBe(true);
    expect(checkChainAnswer({ ok: true, correct: true, step: ROUTER }).ok).toBe(false); // neither next nor done
    expect(checkChainAnswer({ ok: true, correct: false, done: { passed: true, cleared: [], found: 0, hops: 2 }, next: hop(2, ROUTER) }).ok).toBe(false);
    expect(checkChainAnswer({ ok: true, correct: false, done: { passed: false, cleared: [APP.fileId], found: 0, hops: 2 } }).ok).toBe(false); // clears nothing unless passed
  });
});
