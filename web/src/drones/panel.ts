// The selected drone's panel (#80 AC 8): crisp DOM outside the pixel pass, every string set with
// textContent and never parsed as HTML. Its rows show safe metadata only: no line, file or commit counts.
// Below them, the session's own files with their edit counts and its edit timeline (#148): AGENTS.md
// Rule 6's session-detail exception, one session only, never ranked or compared.
import { byFolderThenName } from '../../../src/core/drones.js';
import type { DroneDetailFile, DroneSession } from '../../../src/core/contract/drones.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import { textPx, textSize } from '../settings/a11y.js';
import { UI_COLOURS } from '../ui/colours.js';
import { cardCta, cardHead, cardMore } from '../ui/card.js';
import { byId } from '../ui/dom.js';
import { axisEnds, detailGroups, otherLine, pathLabel, timelineCells, timelineText, type DetailState } from './detail.js';
import { DEBRIEF_BUTTON } from './debrief.js';
import { DOCK_INSET, type Dock } from './dock.js';
import { droneRows, utc } from './select.js';

/**
 * The timeline's internal pixels: each slice a column `cell` wide with a `gap` after it, `rows` cells tall
 * above a 1 px rule. Each internal pixel is shown as `upscale` × the device pixel ratio, rounded to whole
 * device pixels. 3, not the first 2: the card (ui/card.css) sets the panel's text at 18 px, 1.5× the 12 px the
 * graph was sized for, so the graph grows by the same 1.5 and its axis's two ends still fit under it on one line in
 * the widest reading font (#191; fonts.spec's OpenDyslexic check at 100%).
 */
export const TIMELINE = { cell: 3, gap: 1, rows: 12, upscale: 3 } as const;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};

/**
 * The edit timeline as a small canvas, upscaled nearest-neighbour by CSS (Rule 4), drawn once in palette
 * colours by role (Rule 5) and never animated. Its words are its accessible name.
 */
function timeline(buckets: readonly number[], text: string): HTMLCanvasElement {
  const { cell, gap, rows } = TIMELINE;
  const canvas = el('canvas', undefined, 'timeline');
  canvas.width = buckets.length * (cell + gap) - gap;
  canvas.height = rows + 1;
  const dpr = globalThis.devicePixelRatio > 0 ? globalThis.devicePixelRatio : 1;
  // device px per internal px: a whole number, grown with the reader's text size (S5) so its axis's ends still fit under it
  const k = textPx(Math.max(1, Math.round(TIMELINE.upscale * dpr)));
  canvas.style.width = `${(canvas.width * k) / dpr}px`;
  canvas.style.height = `${(canvas.height * k) / dpr}px`;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', text);
  const g = canvas.getContext('2d');
  if (!g) return canvas; // no 2D context: the words below still say it
  g.fillStyle = UI_COLOURS.space;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = UI_COLOURS.rule;
  g.fillRect(0, rows, canvas.width, 1);
  g.fillStyle = UI_COLOURS.ink;
  timelineCells(buckets, rows).forEach((h, i) => { if (h > 0) g.fillRect(i * (cell + gap), rows - h, cell, h); });
  return canvas;
}

/**
 * The detail section's nodes for `state`: the edit timeline first, its ends under the graph's ends, so it shows
 * however long the file list is (#190, #191); then the files; then the timeline in words, which can run to many
 * lines and which the graph's accessible name says already.
 */
function detailNodes(state: DetailState): HTMLElement[] {
  if (state.kind === 'loading') return [el('p', 'loading files…', 'note')];
  if (state.kind !== 'ready') return [el('p', state.text, 'note')];
  const d = state.detail;
  const words = timelineText(d);
  const graph = timeline(d.buckets, words);
  const axis = el('p', undefined, 'axis');
  axis.style.width = graph.style.width;
  const [start, end] = axisEnds(d);
  axis.append(el('span', start), el('span', end));
  const out: HTMLElement[] = [el('h3', 'edits over time'), graph, axis];
  const groups = detailGroups(d.files);
  // A heading only over a list (#192): with no file at HEAD, the other-files line says what there is.
  if (groups.length > 0) out.push(el('h3', 'files edited'));
  for (const g of groups) {
    out.push(el('p', g.folder, 'folder'));
    const list = el('ul');
    for (const f of g.files) {
      const li = el('li');
      li.append(el('span', f.name, 'name'), el('span', f.edits, 'n'));
      list.append(li);
    }
    out.push(list);
  }
  const other = otherLine(d);
  if (other !== null) out.push(el('p', other, 'note'));
  if (groups.length === 0 && other === null) out.push(el('p', 'no edits recorded', 'note'));
  const caption = el('p', words, 'note');
  caption.setAttribute('aria-hidden', 'true'); // the canvas's accessible name says it already
  out.push(caption);
  return out;
}

/** The drone's name for its card: the model family when the model says one ("Opus drone"), else "agent drone". */
export function droneName(model: string | null): string {
  const m = /\b(opus|sonnet|haiku|fable)\b/i.exec((model ?? '').replace(/[-_.]/g, ' '));
  return m ? `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1).toLowerCase()} drone` : 'agent drone';
}

/** The first file in the panel's own order (folder, then name), or null. */
function detailFirst(files: readonly DroneDetailFile[]): { fileId: FileId; path: string } | null {
  const sorted = [...files].sort((a, b) => byFolderThenName(a.path, b.path));
  const f = sorted[0];
  return f ? { fileId: f.fileId, path: f.path } : null;
}

export class DronePanel {
  private readonly root = byId<HTMLElement>('drone-panel');
  /** The session-detail section of the panel on show; replaced on every show (#148). */
  private section: HTMLElement | null = null;
  /** The corner the panel is docked in (#189) and its top there, or null: just opened, at its home in style.css (the bottom left). */
  private at: { corner: Dock; top: number } | null = null;
  /** Told when the user closes the panel (its button, or Escape inside it). */
  onClose: () => void = () => {};
  /** The detail shown, drawn again at a new text size (its timeline grows with it). */
  private shown: DetailState | null = null;
  /** #213: told when the user presses "quiz me on what this session changed". */
  onDebrief: () => void = () => {};
  /** #213: the debrief row (its button and the debriefed mark), or null for a session that can't be debriefed. */
  private debriefBox: HTMLElement | null = null;
  /** The card's one action, REVIEW ITS FILES: shown once the session's files are in. */
  private cta: HTMLButtonElement | null = null;
  /** The card's "details" row was left open. */
  private moreOpen = false;
  /** Told when the user asks to review the session's files: the first of them, in the panel's own order. */
  onReview: (file: { fileId: FileId; path: string }) => void = () => {};

  constructor() {
    textSize.subscribe(() => { if (this.shown && !this.root.hidden) this.showDetail(this.shown); });
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      this.onClose();
    });
  }

  /** `debrief`: whether the session can be debriefed (a real session of yours with files at HEAD), and its mark's line (debrief.ts markText), or null. */
  show(session: DroneSession, homeName: string, takeFocus = true, debrief: { offer: boolean; mark: string | null } = { offer: false, mark: null }): void {
    // The card (the panels redesign): what and where as the kicker, the drone as the title, when as its one line, the
    // files it edited, REVIEW ITS FILES, the debrief (#213) as a ghost under it, and the session's rows behind "details".
    const close = el('button', '×');
    close.type = 'button';
    close.setAttribute('data-key', 'close');
    close.setAttribute('aria-label', 'Close the agent session panel');
    close.addEventListener('click', () => this.onClose());
    const kicker = el('div');
    kicker.append(el('h2', 'agent session'), el('span', ` · ${pathLabel(homeName)}`));
    const head = cardHead({ kicker, title: el('p', droneName(session.model)), line: el('p', `Ran ${utc(session.startedAt)} to ${utc(session.endedAt)}.`), close });
    const list = el('dl');
    for (const [name, value] of droneRows(session, homeName)) list.append(el('dt', name), el('dd', value));
    // Not a live region: replacing it would make a screen reader re-read the whole list; the controller
    // says each answer in one line instead (Qodo PR #167 ef145633).
    this.section = el('section', undefined, 'detail');
    this.cta = cardCta(el('button', 'review its files'));
    this.cta.type = 'button';
    this.cta.setAttribute('data-key', 'review');
    this.cta.hidden = true;
    this.debriefBox = debrief.offer ? el('div', undefined, 'debrief') : null;
    if (this.debriefBox) this.fillDebrief(debrief.mark);
    const more = cardMore(el('span', 'model · branch · tool'), [list], this.moreOpen, (open) => { this.moreOpen = open; });
    const hadFocus = this.root.contains(document.activeElement); // a refresh rebuilds the panel: the keyboard stays on its button
    this.root.replaceChildren(...head, this.section, this.cta, ...(this.debriefBox ? [this.debriefBox] : []), more);
    this.root.hidden = false;
    if (takeFocus || hadFocus) close.focus({ preventScroll: true });
  }

  /** #213: the debrief button, and the mark's line (debrief.ts markText: what the fog shows of it), or null for none. */
  showDebrief(mark: string | null): void {
    if (this.debriefBox) this.fillDebrief(mark);
  }

  private fillDebrief(mark: string | null): void {
    const box = this.debriefBox!;
    const hadFocus = box.contains(document.activeElement);
    const button = el('button', DEBRIEF_BUTTON, 'debrief card-ghost'); // a ghost under the card's REVIEW ITS FILES
    button.type = 'button';
    button.addEventListener('click', () => this.onDebrief());
    box.replaceChildren(button, ...(mark !== null ? [el('p', mark, 'note mark')] : []));
    if (hadFocus) button.focus({ preventScroll: true });
  }

  /** The session's files and timeline, or why there are none (#148). Text only ever goes in through textContent. */
  showDetail(state: DetailState): void {
    this.shown = state;
    this.section?.replaceChildren(...detailNodes(state));
    // REVIEW ITS FILES opens the review card on the first file the panel lists (folder, then name).
    const first = state.kind === 'ready' ? detailFirst(state.detail.files) : null;
    const cta = this.cta;
    if (!cta) return;
    cta.hidden = first === null;
    cta.onclick = first === null ? null : () => this.onReview(first);
    if (first) cta.setAttribute('aria-label', `Review its files: open the review card on ${first.path}`);
  }

  /** Where the panel is docked (#189): null until the first dock after it opens. */
  get docked(): Dock | null { return this.at?.corner ?? null; }

  /** The panel's size, CSS px. */
  size(): { w: number; h: number } {
    const r = this.root.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }

  /** Caps the panel's height (dock.ts dockRoom), CSS px: what it shows past that scrolls inside it (#190, #260). Touches the page only when it changes. */
  fit(room: number): void {
    const v = `${room}px`;
    if (this.root.style.maxHeight !== v) this.root.style.maxHeight = v;
  }

  /**
   * Docks the panel in a corner of the window (#189; dock.ts), at once: never animated, under reduced motion
   * or not. A bottom corner holds its bottom edge and a top one its top, so a list that loads grows it away
   * from the edge. `cornerTop`: a top corner's top (dockBox), CSS px. Touches the page only when it moves.
   */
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
    this.debriefBox = null;
    for (const k of ['left', 'right', 'top', 'bottom', 'maxHeight'] as const) this.root.style[k] = ''; // the next one opens at home again
    this.at = null;
  }
}
