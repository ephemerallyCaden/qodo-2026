// Today's mission (#205) as a HUD chip: "Today's mission: chart src/sync/queue.ts", a button that starts the
// file quiz; once passed, "Today's mission done" as plain text. Nothing counts days, and a day without a
// mission says nothing (AGENTS.md Rule 6: no streaks, no nagging). The pick and the day are the server's
// (GET /api/daily); the view never reads a clock. Crisp DOM, textContent only.
import type { DailyView } from '../../../src/core/contract/daily.js';
import type { DailyPick } from '../../../src/core/contract/daily.js';
export { checkDaily } from './check.js';

/** The chip's words. */
export function dailyText(v: DailyView): { label: string; name: string } | null {
  const m = v.mission;
  if (!m) return null;
  if (v.done) return { label: `Today's mission done: ${m.path}`, name: `Today's mission is done: fog cleared over ${m.path}` };
  const why = m.why === 'changed' ? 'changed most recently by someone else' : 'one of your foggiest areas';
  return { label: `Today's mission: chart ${m.path}`, name: `Today's mission: chart ${m.path}, ${why}. Starts a quiz on it.` };
}

export class DailyChip {
  private readonly el: HTMLElement;
  private shown: DailyView | null = null;

  constructor(private readonly onStart: (m: DailyPick) => void, parent: HTMLElement | null = document.getElementById('hud')) {
    this.el = document.createElement('div');
    this.el.id = 'daily';
    this.el.hidden = true;
    (parent ?? document.body).append(this.el);
  }

  get element(): HTMLElement { return this.el; }

  /** The first-run tour's "today's mission" card points here while there is one to start (web/src/tour/host.ts). */
  private mark(path: string | null): void {
    if (path === null) { delete this.el.dataset['tour']; delete this.el.dataset['tourText']; return; }
    this.el.dataset['tour'] = 'mission';
    this.el.dataset['tourText'] = `chart ${path}, a short quiz on one file`;
  }

  /** Today's mission at the drawn head, or null to hide the chip (none, or another scan's). */
  set(v: DailyView | null): void {
    const t = v && dailyText(v);
    if (!v || !t) { this.shown = null; this.el.hidden = true; this.el.replaceChildren(); this.mark(null); return; }
    if (this.shown && JSON.stringify(this.shown) === JSON.stringify(v)) return;
    this.shown = v;
    const had = this.el.contains(document.activeElement);
    let node: HTMLElement;
    if (v.done) {
      node = document.createElement('p');
      node.className = 'done';
    } else {
      const b = document.createElement('button');
      b.type = 'button';
      const m = v.mission!;
      b.addEventListener('click', () => this.onStart(m));
      node = b;
    }
    node.textContent = t.label;
    node.setAttribute('aria-label', t.name);
    this.el.replaceChildren(node);
    this.el.hidden = false;
    this.mark(v.done ? null : v.mission!.path);
    if (had) node.focus({ preventScroll: true });
  }
}

/** How often an open page asks again, so a new day's mission shows without a reload (the day is the server's). */
export const DAILY_EVERY_MS = 10 * 60 * 1000;

interface WakeEnv {
  doc: { hidden: boolean; addEventListener(type: 'visibilitychange', fn: () => void): void; removeEventListener(type: 'visibilitychange', fn: () => void): void };
  win: { addEventListener(type: 'focus', fn: () => void): void; removeEventListener(type: 'focus', fn: () => void): void };
  every(fn: () => void, ms: number): unknown;
  stop(handle: unknown): void;
}

/**
 * Asks for today's mission again whenever the server's day may have moved on while the page sat open (Qodo
 * 598579be): the tab shown again, the window focused, and every DAILY_EVERY_MS. No clock is read here: the
 * day is whatever the server answers. Returns the function that stops it.
 */
export function refreshOnWake(refresh: () => void, env: WakeEnv): () => void {
  const shown = () => { if (!env.doc.hidden) refresh(); };
  env.doc.addEventListener('visibilitychange', shown);
  env.win.addEventListener('focus', refresh);
  const timer = env.every(refresh, DAILY_EVERY_MS);
  return () => {
    env.doc.removeEventListener('visibilitychange', shown);
    env.win.removeEventListener('focus', refresh);
    env.stop(timer);
  };
}
