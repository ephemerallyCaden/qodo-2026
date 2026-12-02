// Today's mission (#205) as a HUD chip: "Today's mission: chart src/sync/queue.ts", a button that starts the
// file quiz; once passed, "Today's mission done" as plain text. Nothing counts days, and a day without a
// mission says nothing (AGENTS.md Rule 6: no streaks, no nagging). The pick and the day are the server's
// (GET /api/daily); the view never reads a clock. Crisp DOM, textContent only.
import type { DailyView } from '../../../src/core/contract/daily.js';
import type { DailyPick } from '../../../src/core/daily.js';
import type { Checked } from '../model/validate.js';

const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** GET /api/daily's answer, checked like every route's. */
export function checkDaily(v: unknown): Checked<DailyView> {
  if (!isObj(v) || v['schemaVersion'] !== 'daily.1') return { ok: false, errors: ['the daily mission must be a daily.1 object'] };
  const e: string[] = [];
  if (typeof v['day'] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v['day'])) e.push('day must be YYYY-MM-DD');
  if (typeof v['head'] !== 'string' || !SHA.test(v['head'])) e.push('head must be a commit id');
  if (typeof v['done'] !== 'boolean') e.push('done must be a boolean');
  const m = v['mission'];
  if (m !== null && !(isObj(m) && typeof m['fileId'] === 'string' && /^f_[0-9a-f]{12,64}$/.test(m['fileId']) && typeof m['path'] === 'string'
    && m['path'].length > 0 && m['path'].length <= 4096 && (m['home'] === null || typeof m['home'] === 'string') && (m['why'] === 'foggiest' || m['why'] === 'changed'))) {
    e.push('mission must be a file, its path, its body and why, or null');
  }
  return e.length === 0 ? { ok: true, value: v as unknown as DailyView } : { ok: false, errors: e };
}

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

  /** Today's mission at the drawn head, or null to hide the chip (none, or another scan's). */
  set(v: DailyView | null): void {
    const t = v && dailyText(v);
    if (!v || !t) { this.shown = null; this.el.hidden = true; this.el.replaceChildren(); return; }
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
    if (had) node.focus({ preventScroll: true });
  }
}
