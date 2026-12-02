// View.setCrew under overlapping refreshes (#207, Qodo PR #227 24038926): a crew refresh compiles its ship
// before drawing it, so two refreshes of the same scan can finish out of order. The newest call must win: an
// older one that finishes compiling later changes nothing and says so (false), or the ship drawn and the seats
// the crew controller clicks would be of different crews. The renderer is a fake whose compiles this test
// finishes by hand; the scene, ship and seats are the view's own.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CrewView } from '../../../src/core/contract/crew.js';
import { miniCrew, miniLayout } from '../../fixtures/contract/mini.js';
import type { Rider } from '../../../web/src/render/ship.js';

const gl = vi.hoisted(() => ({
  /** Each compile waits here until the test resolves it; null resolves at once. */
  gates: null as (() => void)[] | null,
}));

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = {
      info: { programs: [] },
      compileAsync: () => (gl.gates ? new Promise<void>((r) => gl.gates!.push(r)) : Promise.resolve()),
    };
    takeShaderErrors() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));
// The crew panel needs a DOM; the controller only shows and hides it here.
vi.mock('../../../web/src/crew/panel.js', () => ({ CrewPanel: class { onClose = () => {}; show() {} hide() {} showDetail() {} } }));

const { View } = await import('../../../web/src/view.js');
const { Crew } = await import('../../../web/src/crew/controller.js');

const head = miniLayout.source.head;
/** n riders, the first the captain. */
const crew = (n: number): Rider[] => Array.from({ length: n }, (_, i) => ({ person: `p_${(i + 1).toString(16).padStart(12, '0')}`, seed: i * 7919, captain: i === 0 }));

describe('View.setCrew: the newest crew wins', () => {
  let view: InstanceType<typeof View>;
  beforeEach(async () => {
    gl.gates = null;
    view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    expect(await view.setCrew(crew(3), 0, head)).toBe(true);
    gl.gates = [];
  });

  it('an older refresh that finishes compiling after a newer one changes nothing', async () => {
    const older = view.setCrew(crew(16), 4, head);
    const newer = view.setCrew(crew(6), 0, head);
    gl.gates![1]!(); // the newer ship's compile finishes first
    expect(await newer).toBe(true);
    expect(view.crewSpec?.plan.drawn).toBe(6);
    gl.gates![0]!(); // then the older one's
    expect(await older).toBe(false);
    expect(view.crewSpec?.plan.drawn).toBe(6); // still the newer crew, the one the controller seats
    expect(view.crewSeat('p_00000000000f')).toBeNull(); // nobody of the older crew is aboard
  });

  it('a newer empty crew (nothing to compile) wins over an older one still compiling', async () => {
    const older = view.setCrew(crew(8), 0, head);
    expect(await view.setCrew([], 0, head)).toBe(true);
    expect(view.crewSpec).toBeNull();
    gl.gates![0]!();
    expect(await older).toBe(false);
    expect(view.crewSpec).toBeNull();
  });

  it('in order, each refresh draws its own crew', async () => {
    const first = view.setCrew(crew(16), 4, head);
    gl.gates![0]!();
    expect(await first).toBe(true);
    expect(view.crewSpec?.plan.drawn).toBe(16);
    const second = view.setCrew(crew(6), 0, head);
    gl.gates![1]!();
    expect(await second).toBe(true);
    expect(view.crewSpec?.plan.drawn).toBe(6);
  });
});

/** Flushes pending promise callbacks until `ready` holds (each await in a chain takes one turn). */
async function until(ready: () => boolean): Promise<void> {
  for (let i = 0; i < 50 && !ready(); i++) await Promise.resolve();
  expect(ready()).toBe(true);
}

// The same race through the live crew controller (crew/controller.ts) over the real view, the crew twin of
// view-drones.test.ts's: an older refresh finishing its compile while a newer one's fetch is still out.
describe('Crew controller over the real view: the ship seats the crew the controller seats', () => {
  beforeEach(() => {
    const els = new Map<string, { textContent: string; hidden: boolean; contains: () => boolean }>();
    vi.stubGlobal('document', { activeElement: null, getElementById: (id: string) => { if (!els.has(id)) els.set(id, { textContent: '', hidden: true, contains: () => false }); return els.get(id); } });
    gl.gates = null;
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('an older refresh finishing its compile while a newer one still fetches seats nobody the controller does not', async () => {
    const OLDER: CrewView = miniCrew;
    const NEWER: CrewView = { ...miniCrew, members: miniCrew.members.slice(0, 3), total: 3 };
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    const answers: ((v: CrewView) => void)[] = [];
    const client = { crew: () => new Promise<CrewView>((r) => answers.push(r)), crewDetail: () => new Promise<never>(() => {}) };
    const ctl = new Crew({ view, client: client as never, announce: () => {}, redraw: () => {}, release: () => {}, others: () => [], hudBottom: () => 0, reframe: () => {}, ensureConsent: async () => true });
    const seated = () => ((ctl as unknown as { seating: { seats: ({ person: string } | null)[] } | null }).seating?.seats ?? []).flatMap((m) => (m ? [m.person] : [])).sort();
    const aboard = () => OLDER.members.map((m) => m.person).filter((p) => view.crewSeat(p) !== null).sort();
    gl.gates = [];

    const first = ctl.refresh(head);
    answers[0]!(OLDER);
    await until(() => gl.gates!.length === 1); // the older crew's ship is compiling
    const second = ctl.refresh(head); // the next snapshot event: its fetch is still out
    gl.gates![0]!(); // the older ship finishes compiling first
    await first;
    expect(aboard(), 'the ship seats the crew the controller seats, not the stale refresh').toEqual(seated());
    answers[1]!(NEWER);
    await until(() => gl.gates!.length === 2);
    gl.gates![1]!();
    await second;
    expect(seated()).toEqual(NEWER.members.map((m) => m.person).sort());
    expect(aboard()).toEqual(seated());
  });
});
