// A teammate's AI summary through the live crew controller (#208 AC 1, 3, 5) over the real view: asked only
// when the user presses the button, after the agent opt-in, one request per press, for the person and head
// drawn; an answer that arrives after a rescan or for someone no longer selected is dropped, never shown.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SummaryResult } from '../../../src/core/contract/agent.js';
import type { CrewMember } from '../../../src/core/contract/crew.js';
import type { SummaryState } from '../../../web/src/crew/summary.js';
import { miniCrew, miniLayout } from '../../fixtures/contract/mini.js';

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => Promise.resolve() };
    takeShaderErrors() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));
// The panel's DOM has its own test (crew-panel.test.ts); here it records what the controller shows in it.
const shown = vi.hoisted(() => ({ summaries: [] as SummaryState[], panel: null as null | { onSummarise: () => void; onClose: () => void } }));
vi.mock('../../../web/src/crew/panel.js', () => ({
  CrewPanel: class {
    onClose = () => {};
    onSummarise = () => {};
    open = false;
    constructor() { shown.panel = this; }
    show() { this.open = true; }
    hide() { this.open = false; }
    showDetail() {}
    showSummary(s: SummaryState) { shown.summaries.push(s); }
  },
}));

const { View } = await import('../../../web/src/view.js');
const { Crew } = await import('../../../web/src/crew/controller.js');

const head = miniLayout.source.head;
const OTHER = 'e'.repeat(40);
const mate = miniCrew.members.find((m) => !m.captain)!;
const other = miniCrew.members.filter((m) => !m.captain)[1]!;
const captain = miniCrew.members.find((m) => m.captain)!;
const DONE: SummaryResult = { ok: true, bullets: ['Added a retry helper in the network client.', 'Changed the menu copy.'], range: { from: 'a'.repeat(40), to: 'b'.repeat(40), commits: 2 }, cached: false };

async function until(ready: () => boolean): Promise<void> {
  for (let i = 0; i < 50 && !ready(); i++) await Promise.resolve();
  expect(ready()).toBe(true);
}

describe("a teammate's summary through the crew controller", () => {
  let view: InstanceType<typeof View>;
  let ctl: InstanceType<typeof Crew>;
  let asked: { person: string; at: string; answer: (r: SummaryResult) => void }[];
  let consent: boolean;
  let consentAsked: number;
  let said: string[];
  let crewNow: typeof miniCrew;
  const open = (m: CrewMember) => {
    view.selectedPerson = m.person;
    (ctl as unknown as { showPanel(m: CrewMember): void }).showPanel(m);
  };
  const press = () => shown.panel!.onSummarise();
  const last = () => shown.summaries.at(-1);

  beforeEach(async () => {
    vi.stubGlobal('document', { activeElement: null, getElementById: () => ({ textContent: '', hidden: true, contains: () => false }) });
    shown.summaries = [];
    asked = [];
    consent = true;
    consentAsked = 0;
    said = [];
    crewNow = miniCrew;
    view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    const client = {
      crew: async () => crewNow,
      crewDetail: () => new Promise<never>(() => {}),
      summary: (person: string, at: string) => new Promise<SummaryResult>((answer) => asked.push({ person, at, answer })),
    };
    ctl = new Crew({ view, client: client as never, announce: (t) => said.push(t), redraw: () => {}, release: () => {}, others: () => [], hudBottom: () => 0,
      reframe: () => {}, ensureConsent: async () => { consentAsked++; return consent; } });
    await ctl.refresh(head);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('offers the button on open and asks nothing until it is pressed (AC 1)', async () => {
    open(mate);
    expect(last()).toEqual({ kind: 'idle' });
    await Promise.resolve();
    expect(asked).toEqual([]);
    expect(consentAsked).toBe(0);
  });

  it('asks for the opt-in, then the summary of the person and head drawn, and shows it', async () => {
    open(mate);
    press();
    expect(last()).toEqual({ kind: 'idle' }); // the opt-in first, with no wait line under it
    press(); // a second press while the card is open asks nothing more
    await until(() => asked.length === 1);
    expect(last()).toEqual({ kind: 'loading' });
    expect(consentAsked).toBe(1);
    expect(asked[0]).toMatchObject({ person: mate.person, at: head });
    press(); // a second press while it's out asks nothing more
    await Promise.resolve();
    expect(asked).toHaveLength(1);
    asked[0]!.answer(DONE);
    await until(() => last()?.kind === 'ready');
    expect(last()).toEqual({ kind: 'ready', bullets: DONE.ok && DONE.bullets, footer: 'summary by your agent · covers aaaaaaa…bbbbbbb' });
    expect(said.at(-1)).toBe('summary ready: 2 points');
    // Reopening their panel this visit shows it again without asking.
    open(other);
    open(mate);
    expect(last()?.kind).toBe('ready');
    expect(asked).toHaveLength(1);
  });

  it('sends nothing without the opt-in, says AI is off, and asks for the opt-in again on the next press (AC 5)', async () => {
    consent = false;
    open(mate);
    press();
    await until(() => last()?.kind === 'failed');
    expect(last()).toMatchObject({ kind: 'failed', retry: true, text: expect.stringContaining('AI missions are off for this repo.') });
    expect(asked).toEqual([]);
    consent = true;
    press();
    await until(() => asked.length === 1);
    expect(consentAsked).toBe(2);
  });

  it('says an opt-in that could not be checked as a failed request, and sends nothing', async () => {
    open(mate);
    const ctlHost = ctl as unknown as { host: { ensureConsent(): Promise<boolean> } };
    ctlHost.host.ensureConsent = async () => { throw new Error('the status answered 500'); };
    press();
    await until(() => last()?.kind === 'failed');
    expect(last()).toEqual({ kind: 'failed', text: 'something went wrong', retry: true });
    expect(asked).toEqual([]);
  });

  it("says a refusal plainly, and a failed request as one that can be retried", async () => {
    open(mate);
    press();
    await until(() => asked.length === 1);
    asked[0]!.answer({ ok: false, error: 'unavailable', reason: 'not-logged-in' });
    await until(() => last()?.kind === 'failed');
    expect(last()).toMatchObject({ retry: true, text: expect.stringContaining("isn't logged in") });
    press();
    await until(() => asked.length === 2);
  });

  it('sends nothing when the panel was closed, or another teammate picked, while the opt-in card was open (69d4796f)', async () => {
    const ctlHost = ctl as unknown as { host: { ensureConsent(): Promise<boolean> } };
    let answer: (granted: boolean) => void = () => {};
    ctlHost.host.ensureConsent = () => new Promise((resolve) => { answer = resolve; });
    const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
    open(mate);
    press();
    shown.panel!.onClose();
    answer(true);
    await settle();
    expect(asked).toEqual([]);
    open(mate);
    press();
    open(other);
    answer(true);
    await settle();
    expect(asked).toEqual([]);
    expect(shown.summaries.some((s) => s.kind === 'loading')).toBe(false);
    open(mate); // their panel offers the button again
    expect(last()).toEqual({ kind: 'idle' });
  });

  it("shows an answer only on its own teammate's panel", async () => {
    open(mate);
    press();
    await until(() => asked.length === 1);
    open(other); // the user moved on before it came
    const before = shown.summaries.length;
    asked[0]!.answer(DONE);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(shown.summaries.slice(before)).toEqual([]);
    open(mate); // theirs, of the drawn head, when they're opened again
    expect(last()?.kind).toBe('ready');
  });

  it('drops an answer that comes after a rescan to another head, and offers the button again', async () => {
    open(mate);
    press();
    await until(() => asked.length === 1);
    crewNow = { ...miniCrew, head: OTHER };
    await view.load({ ...miniLayout, source: { ...miniLayout.source, head: OTHER } });
    await ctl.refresh(OTHER);
    const before = shown.summaries.length;
    asked[0]!.answer(DONE);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(shown.summaries.slice(before).some((s) => s.kind === 'ready')).toBe(false);
    open(mate);
    expect(last()).toEqual({ kind: 'idle' });
    press();
    await until(() => asked.length === 2);
    expect(asked[1]).toMatchObject({ person: mate.person, at: OTHER });
  });

  it("never offers or asks for the captain's own summary", async () => {
    open(captain);
    expect(shown.summaries).toEqual([]);
    press();
    await Promise.resolve();
    expect(asked).toEqual([]);
  });
});
