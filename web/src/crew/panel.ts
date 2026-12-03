// The selected crew member's panel (#207 C5): crisp DOM outside the pixel pass, every string set with
// textContent and never parsed as HTML. Under its title, one line says roughly what they worked on (detail.ts
// crewLead); its rows say who they are, their role (the captain's says it's you)
// and when they were last active; below, the planets and files they touched in the scan window with a touch
// count each: AGENTS.md Rule 6's astronaut-panel exception, one person only, never ranked, compared or totalled.
// A teammate's panel (never the captain's) also has the AI summary (#208): a button that asks for it, and the
// agent's bullets as plain text once it comes.
import type { CrewMember } from '../../../src/core/contract/crew.js';
import { cardHead } from '../ui/card.js';
import { byId } from '../ui/dom.js';
import { DOCK_INSET, type Dock } from '../drones/dock.js';
import { bodyRows, crewFileGroups, crewLead, crewRows, otherCrewLine, TOUCH_NOTE, type CrewDetailState } from './detail.js';
import { crewName } from './select.js';
import { SUMMARY_BUTTON, SUMMARY_IDLE, SUMMARY_NOTE, SUMMARY_WAIT, type SummaryState } from './summary.js';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};

const list = (rows: readonly { name: string; touches: string }[]): HTMLUListElement => {
  const ul = el('ul');
  for (const r of rows) {
    const li = el('li');
    li.append(el('span', r.name, 'name'), el('span', r.touches, 'n'));
    ul.append(li);
  }
  return ul;
};

/** The detail section's nodes for `state`; `nameOf` names a planet of the map drawn. */
function detailNodes(state: CrewDetailState, nameOf: (home: string) => string | null): HTMLElement[] {
  if (state.kind === 'loading') return [el('p', 'loading planets and files…', 'note')];
  if (state.kind !== 'ready') return [el('p', state.text, 'note')];
  const d = state.detail;
  const out: HTMLElement[] = [];
  const bodies = bodyRows(d, nameOf);
  if (bodies.length > 0) out.push(el('h3', 'planets touched'), list(bodies));
  const groups = crewFileGroups(d.files);
  if (groups.length > 0) out.push(el('h3', 'files touched'));
  for (const g of groups) out.push(el('p', g.folder, 'folder'), list(g.files.map((f) => ({ name: f.name, touches: f.edits }))));
  const other = otherCrewLine(d);
  if (other !== null) out.push(el('p', other, 'note'));
  if (bodies.length === 0 && groups.length === 0 && other === null) out.push(el('p', 'no files touched in the scan window', 'note'));
  else out.push(el('p', TOUCH_NOTE, 'note'));
  return out;
}

/** The summary section's nodes for `state`; `ask` is the button's action (summarise, or try again). */
function summaryNodes(state: SummaryState, ask: () => void): HTMLElement[] {
  const button = (text: string) => {
    const b = el('button', text, 'summarise');
    b.type = 'button';
    b.addEventListener('click', ask);
    return b;
  };
  const out: HTMLElement[] = [el('h3', 'AI summary')];
  if (state.kind === 'idle') out.push(button(SUMMARY_BUTTON), el('p', SUMMARY_NOTE, 'note'));
  else if (state.kind === 'loading') out.push(el('p', SUMMARY_WAIT, 'note'));
  else if (state.kind === 'failed') out.push(el('p', state.text, 'note'), ...(state.retry ? [button('try again')] : []));
  else {
    const ul = el('ul', undefined, 'bullets');
    for (const b of state.bullets) ul.append(el('li', b));
    out.push(ul, el('p', state.footer, 'note'));
  }
  return out;
}

export class CrewPanel {
  private readonly root = byId<HTMLElement>('crew-panel');
  private section: HTMLElement | null = null;
  /** The detail's two parts: a teammate's AI summary (null on the captain's panel), then the planets and files. */
  private summaryBox: HTMLElement | null = null;
  private filesBox: HTMLElement | null = null;
  /** The first line under the title: roughly what they worked on (#207, crewLead), hidden until it's known. */
  private lead: HTMLParagraphElement | null = null;
  private rows: HTMLDListElement | null = null;
  private member: CrewMember | null = null;
  /** The corner the panel is docked in and its top there, or null: just opened, at its home in style.css (the bottom left). */
  private at: { corner: Dock; top: number } | null = null;
  /** Told when the user closes the panel (its button, or Escape inside it). */
  onClose: () => void = () => {};
  /** Told when the user presses "summarise" (or "try again") on a teammate's panel. */
  onSummarise: () => void = () => {};

  constructor() {
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      this.onClose();
    });
  }

  get open(): boolean { return !this.root.hidden; }

  show(m: CrewMember, takeFocus = true): void {
    this.member = m;
    // The card (the panels redesign): their role as the kicker, their name as the title; a teammate's one action is the
    // summary's button (styled as the card's CTA, crew/summary.ts's words unchanged).
    const close = el('button', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close the crew member panel');
    close.addEventListener('click', () => this.onClose());
    // #207: the card's one sentence, roughly what they worked on (crewLead), once their detail is in
    this.lead = el('p', '', 'lead');
    this.lead.hidden = true;
    const head = cardHead({ kicker: el('h2', m.captain ? 'you, the captain' : 'crew member'), title: el('p', crewName(m)), line: this.lead, close });
    this.rows = el('dl');
    this.fillRows(null);
    // Not a live region: replacing it would make a screen reader re-read the whole list; the controller
    // says each answer in one line instead (as the drone panel, Qodo PR #167 ef145633).
    this.section = el('section', undefined, 'detail');
    this.filesBox = el('div', undefined, 'files');
    this.summaryBox = m.captain ? null : el('div', undefined, 'summary');
    if (this.summaryBox) {
      this.summaryBox.tabIndex = -1; // keeps the keyboard in the panel while its button is replaced
      this.section.append(this.summaryBox);
      this.summaryBox.replaceChildren(...summaryNodes(SUMMARY_IDLE, () => this.onSummarise()));
    }
    this.section.append(this.filesBox);
    const hadFocus = this.root.contains(document.activeElement);
    this.root.replaceChildren(...head, this.rows, this.section);
    this.root.hidden = false;
    if (takeFocus || hadFocus) close.focus({ preventScroll: true });
  }

  /** The member's planets and files, or why there are none. Text only ever goes in through textContent. */
  showDetail(state: CrewDetailState, nameOf: (home: string) => string | null): void {
    const lead = crewLead(state, nameOf);
    if (this.lead) { this.lead.textContent = lead ?? ''; this.lead.hidden = lead === null; }
    this.fillRows(state.kind === 'ready' ? state.detail : null, state.kind === 'note');
    this.filesBox?.replaceChildren(...detailNodes(state, nameOf));
  }

  /** A teammate's AI summary, or its button, wait or failure (#208). Text only ever goes in through textContent. */
  showSummary(state: SummaryState): void {
    const box = this.summaryBox;
    if (!box) return;
    const hadFocus = box.contains(document.activeElement);
    box.replaceChildren(...summaryNodes(state, () => this.onSummarise()));
    if (!hadFocus) return;
    (box.querySelector<HTMLButtonElement>('button') ?? box).focus({ preventScroll: true });
  }

  private fillRows(detail: Parameters<typeof crewRows>[1], none = false): void {
    if (!this.rows || !this.member) return;
    const rows = crewRows(this.member, detail).map(([k, v]): [string, string] => (k === 'last active' && none ? [k, 'unknown'] : [k, v]));
    this.rows.replaceChildren(...rows.flatMap(([k, v]) => [el('dt', k), el('dd', v)]));
  }

  get docked(): Dock | null { return this.at?.corner ?? null; }

  size(): { w: number; h: number } {
    const r = this.root.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }

  /** Caps the panel's height (dock.ts dockRoom), CSS px: what it shows past that scrolls inside it (#190, #260). Touches the page only when it changes. */
  fit(room: number): void {
    const v = `${room}px`;
    if (this.root.style.maxHeight !== v) this.root.style.maxHeight = v;
  }

  /** Docks the panel in a corner of the window (drones/dock.ts), at once, never animated. Touches the page only when it moves. */
  dock(corner: Dock, cornerTop: number): void {
    const top = corner.startsWith('top') ? cornerTop : 0;
    if (this.at?.corner === corner && this.at.top === top) return;
    const left = corner.endsWith('left'), bottom = corner.startsWith('bottom');
    const s = this.root.style;
    s.left = left ? `${DOCK_INSET.side}px` : 'auto';
    s.right = left ? 'auto' : `${DOCK_INSET.side}px`;
    s.bottom = bottom ? `${DOCK_INSET.bottom}px` : 'auto';
    s.top = bottom ? 'auto' : `${top}px`;
    this.at = { corner, top };
  }

  hide(): void {
    this.root.hidden = true;
    this.root.replaceChildren();
    this.section = null;
    this.summaryBox = null;
    this.filesBox = null;
    this.lead = null;
    this.rows = null;
    this.member = null;
    for (const k of ['left', 'right', 'top', 'bottom', 'maxHeight'] as const) this.root.style[k] = '';
    this.at = null;
  }
}
