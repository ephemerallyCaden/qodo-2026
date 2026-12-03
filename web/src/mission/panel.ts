// The mission panel (#203, U4/U4a/U2): a quiz on one file (or, for a debrief, an agent session's files),
// asked by the server one question at a time. Choice questions are four buttons; point questions show the
// file at HEAD, line-numbered like the review panel's diff, and are answered by picking a line (click, or
// the arrow keys and Enter). After each answer: right or not, the explanation and the cited lines. "This
// question is wrong" replaces a question without counting it. Progress shows as dots. A pass clears the
// file on the map (the fog is refetched, so its front plays). Crisp DOM outside the pixel pass, every
// string set with textContent (the agent wrote it: never parsed as HTML). Keyboard: Tab through the
// controls, Escape ends the mission, and focus goes back to what started it. Exported for reuse: the drone
// panel's debrief (#213) starts one with `{ mode: 'debrief', session, title }`.
import type { QuestionView, QuizAnswerResult, QuizDone, QuizMode } from '../../../src/core/contract/quiz.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import type { QuizClient } from '../data/client.js';
import { ViewError } from '../data/client.js';
import { reasonText } from '../agent/reasons.js';
import { cardCta, cardGhosts, cardHead, cardMore } from '../ui/card.js';
import { DIFFICULTY, loadingText, missionTitle, MOVED_QUIZ, notYetText, progressText, RULE_TEXT, startProblem, winText, type MissionTarget, type NextFile } from './text.js';

export interface MissionHost {
  /** The quiz routes; absent where there is no quiz (the dev fixtures). */
  quiz: QuizClient | undefined;
  /** The head the view shows, or null before a layout loads. */
  head(): string | null;
  /** The one-time opt-in (web/src/agent/consent.ts): true once AI missions may run. */
  ensureConsent(): Promise<boolean>;
  /** Fetches and applies the current fog: after a pass its front clears the file on the map. */
  refreshFog(): Promise<void>;
  /** Polite screen-reader announcement. */
  announce(text: string): void;
  /** Hands keyboard focus back to the 3D view when what started the mission is gone. */
  release(): void;
  /** #213: told once a mission passes, after the fog is refetched (a debrief's drone takes its mark). */
  passed?(target: MissionTarget, cleared: readonly FileId[]): void;
  /** #213: told when the panel closes (a held debrief notice may show then: it never interrupts a mission). */
  closed?(): void;
  /** #213: told when the panel opens (a debrief notice on show steps aside until it closes). */
  opened?(): void;
}

interface Feedback { r: Extract<QuizAnswerResult, { ok: true }>; q: QuestionView }

type Screen =
  | { kind: 'loading' }
  | { kind: 'problem'; text: string; next: string; retry: boolean; file?: NextFile }
  | { kind: 'question'; q: QuestionView; feedback: Feedback | null }
  | { kind: 'done'; done: QuizDone };

/** `withdrawn`: the quiz's one withdrawal of an answer shown (src/core/quiz.ts flagAnswered) is used (#304). */
interface Running { quizId: string; mode: QuizMode; at: string; files: { fileId: string; path: string }[]; recorded: boolean; marks: boolean[]; withdrawn: boolean }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};
const say = (e: unknown) => (e instanceof ViewError ? e.title : 'something went wrong');
/** Lines a page key moves in the file view. */
const PAGE = 20;
/** The longest line shown whole; longer ones are shortened on screen only (the server sends them whole, Qodo fec4184b). */
export const SHOWN_LINE = 400;
const shown = (l: string) => (l.length > SHOWN_LINE ? `${l.slice(0, SHOWN_LINE)}…` : l);
/** A path's last part: the card's title is the file's name. */
const base = (path: string) => path.slice(path.lastIndexOf('/') + 1);

export class MissionPanel {
  private readonly root: HTMLElement;
  private target: MissionTarget | null = null;
  private run: Running | null = null;
  private screen: Screen = { kind: 'loading' };
  /** A request's generation: an answer for a mission that has since closed or restarted is dropped. */
  private gen = 0;
  /** The generation of the request out (-1: none): an old mission's pending request never blocks a new one (Qodo fe7fd4bf). */
  private busyGen = -1;
  private get busy(): boolean { return this.busyGen === this.gen; }
  private opener: HTMLElement | null = null;
  /** Where the opener was, to find it again when its panel was rebuilt meanwhile: its panel's id and its own key. */
  private openerAt: { panel: string; key: string } | null = null;
  /** The quiz's files at its head, by id, for pointing at a line (fetched once per mission). */
  private lines = new Map<string, Promise<string[] | string>>();
  /** The file view's active line, per file. */
  private active = new Map<string, number>();
  /** The choice picked for the question on show (ANSWER sends it), or null. */
  private picked: { questionId: string; choice: number } | null = null;
  /** The card's "details" row was left open. */
  private moreOpen = false;

  constructor(private readonly host: MissionHost, root?: HTMLElement) {
    this.root = root ?? MissionPanel.element();
    // A modal dialog while open (Qodo 62c1dd80), as the consent card and the tour card are: named by its title,
    // Tab and Shift+Tab kept inside it, Escape ends it.
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'mission-title');
    this.root.addEventListener('keydown', (e) => {
      const k = e as KeyboardEvent;
      if (k.key === 'Escape') {
        e.preventDefault();
        this.close();
        return;
      }
      if (k.key !== 'Tab') return;
      const stops = [...this.root.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')];
      if (stops.length === 0) return;
      e.preventDefault();
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const to = k.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at < 0 || at >= stops.length - 1 ? 0 : at + 1);
      stops[to]!.focus({ preventScroll: true });
    });
  }

  /** The panel's element: `#mission`, made on first use (no page needs to declare it). */
  private static element(): HTMLElement {
    const found = document.getElementById('mission');
    if (found) return found;
    const aside = document.createElement('aside');
    aside.id = 'mission';
    aside.hidden = true;
    aside.setAttribute('aria-label', 'Mission: a quiz on what you have read');
    document.body.append(aside);
    return aside;
  }

  get element(): HTMLElement { return this.root; }
  get open(): boolean { return !this.root.hidden; }

  /** Starts a mission on `target` (a retry is the same call again: the server asks fresh questions). */
  async start(target: MissionTarget): Promise<void> {
    const gen = ++this.gen;
    this.root.setAttribute('aria-busy', 'false'); // an old mission's request out never marks the new one busy (Qodo 23a3f731)
    const opening = !this.open;
    if (opening) {
      const a = document.activeElement;
      this.opener = a instanceof HTMLElement && !this.root.contains(a) ? a : null;
      const panel = this.opener?.closest?.('[id]')?.id;
      const key = this.opener?.dataset['key'];
      this.openerAt = panel && key ? { panel, key } : null;
    }
    this.target = target;
    this.run = null;
    this.lines = new Map();
    this.active = new Map();
    this.picked = null; // question ids repeat from quiz to quiz: an old pick never carries over (PR #440 bar-raiser)
    this.root.hidden = false;
    if (opening) this.host.opened?.();
    const quiz = this.host.quiz;
    if (!quiz) return this.show({ kind: 'problem', text: 'Missions need `commet open`: this view has no repository to quiz on.', next: '', retry: false });
    this.show({ kind: 'loading' });
    this.host.announce(`${missionTitle(target)}. ${loadingText(target)}`);
    let consent: boolean;
    // #304 (Qodo 3db95f4e): the consent card is the one modal dialog while it asks; the panel is again once it's answered.
    this.root.setAttribute('aria-modal', 'false');
    try {
      consent = await this.host.ensureConsent();
    } catch (e) {
      consent = false;
      if (gen === this.gen) return this.show({ kind: 'problem', text: `The agent's status couldn't be read: ${say(e)}`, next: 'Try again.', retry: true });
    } finally {
      if (gen === this.gen) this.root.setAttribute('aria-modal', 'true');
    }
    if (gen !== this.gen) return;
    if (!consent) {
      const t = reasonText('unasked');
      return this.show({ kind: 'problem', text: t.text, next: t.next, retry: true });
    }
    const at = this.host.head();
    if (at === null) return this.show({ kind: 'problem', text: 'The map hasn\'t loaded yet.', next: 'Try again in a moment.', retry: true });
    try {
      const r = await quiz.start(target.mode === 'debrief' ? { mode: 'debrief', at, session: target.session } : { mode: target.mode, at, fileId: target.fileId });
      if (gen !== this.gen) return;
      const problem = startProblem(r, target.mode === 'debrief' ? undefined : target.path);
      if (!r.ok) {
        if (r.error === 'unknown-head') await this.host.refreshFog();
        if (gen !== this.gen) return; // closed or restarted while the fog was refetched (Qodo 63e2cfd1)
        return this.show({ kind: 'problem', ...problem! });
      }
      // The file to point at is read at the quiz's own commit: a debrief's is its session's newest (Qodo e85f8d07).
      this.run = { quizId: r.quizId, mode: r.mode, at: r.at, files: r.files, recorded: r.recorded === true, marks: [], withdrawn: false };
      this.host.announce(`${missionTitle(target, r.mode)}. Question 1: ${r.question.prompt}`);
      this.show({ kind: 'question', q: r.question, feedback: null });
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The mission couldn't start: ${say(e)}`, next: 'Try again.', retry: true });
    }
  }

  /**
   * Ends the mission: nothing is cleared that wasn't passed, and focus goes back to what started it. `release`
   * false (#311: another panel in this place is starting) moves no focus, so the new panel keeps the control that
   * started it, and tells no `closed` (#213): the place isn't free.
   */
  close(release = true): void {
    if (!this.open) return;
    this.gen++;
    this.root.setAttribute('aria-busy', 'false'); // a request still out belongs to the closed mission (Qodo 23a3f731)
    this.root.hidden = true;
    this.root.replaceChildren();
    this.run = null;
    this.picked = null;
    this.target = null;
    // The panel that started it may have been rebuilt meanwhile (a fog event redraws the review panel):
    // the control with the same key in the same panel then takes the focus back.
    const at = this.openerAt;
    const back = this.opener?.isConnected ? this.opener
      : at ? document.getElementById(at.panel)?.querySelector<HTMLElement>(`[data-key="${CSS.escape(at.key)}"]`) ?? null : null;
    this.opener = null;
    this.openerAt = null;
    if (!release) return;
    if (back) back.focus({ preventScroll: true });
    else this.host.release();
    this.host.closed?.();
  }

  private async answer(q: QuestionView, response: { choice: number } | { line: number }): Promise<void> {
    const run = this.run;
    const quiz = this.host.quiz;
    if (!run || !quiz || this.busy) return;
    const gen = this.gen;
    this.busyGen = gen;
    this.root.setAttribute('aria-busy', 'true');
    try {
      const r = await quiz.answer({ quizId: run.quizId, questionId: q.questionId, ...response });
      if (gen !== this.gen) return;
      if (!r.ok) {
        if (r.error === 'unknown-head') {
          await this.host.refreshFog();
          if (gen !== this.gen) return;
          this.host.announce(MOVED_QUIZ);
          return this.show({ kind: 'problem', text: MOVED_QUIZ, next: '', retry: true });
        }
        return this.show({ kind: 'problem', text: 'This mission has ended on the server (it may have restarted).', next: 'Start it again.', retry: true });
      }
      run.marks.push(r.correct);
      if (r.done?.passed) {
        await this.host.refreshFog();
        if (gen !== this.gen) return;
        if (this.target) this.host.passed?.(this.target, r.done.cleared);
      }
      this.host.announce(`${r.correct ? 'Right.' : 'Not quite.'} ${r.explanation}`);
      this.show({ kind: 'question', q, feedback: { r, q } });
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The answer wasn't sent: ${say(e)}`, next: 'Start the mission again.', retry: true });
    } finally {
      if (this.busyGen === gen) {
        this.busyGen = -1;
        this.root.setAttribute('aria-busy', 'false');
      }
    }
  }

  /** "This question is wrong": the pending question, or (`answered`) the one whose feedback is showing. */
  private async flag(q: QuestionView, answered = false): Promise<void> {
    const run = this.run;
    const quiz = this.host.quiz;
    if (!run || !quiz || this.busy) return;
    const gen = this.gen;
    this.busyGen = gen;
    try {
      const r = await quiz.flag({ quizId: run.quizId, questionId: q.questionId });
      if (gen !== this.gen) return;
      if (!r.ok) return this.show({ kind: 'problem', text: 'This mission has ended on the server (it may have restarted).', next: 'Start it again.', retry: true });
      // Flagged after its answer showed (Qodo de48a994): that answer no longer counts, and the quiz has no other withdrawal.
      if (answered) { run.marks.pop(); run.withdrawn = true; }
      this.host.announce('Question discarded; it won\'t count.');
      if (r.next) this.show({ kind: 'question', q: r.next, feedback: null });
      else this.show({ kind: 'done', done: r.done! });
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The flag wasn't sent: ${say(e)}`, next: 'Start the mission again.', retry: true });
    } finally {
      if (this.busyGen === gen) this.busyGen = -1;
    }
  }

  /** After the feedback: the next question, or how the mission went. */
  private continue(f: Feedback): void {
    if (f.r.next) {
      this.host.announce(`Question ${f.r.next.index}: ${f.r.next.prompt}`);
      return this.show({ kind: 'question', q: f.r.next, feedback: null });
    }
    const done = f.r.done!;
    this.host.announce(done.passed ? winText(this.paths(done.cleared)) : notYetText);
    this.show({ kind: 'done', done });
  }

  private paths(ids: readonly string[]): string[] {
    return ids.map((id) => this.run?.files.find((f) => f.fileId === id)?.path ?? id);
  }

  // ---- DOM ----

  private show(screen: Screen): void {
    this.screen = screen;
    this.render();
  }

  private button(key: string, text: string, onClick: () => void, name?: string): HTMLButtonElement {
    const b = el('button', text);
    b.type = 'button';
    b.dataset['key'] = key;
    if (name) b.setAttribute('aria-label', name);
    b.addEventListener('click', onClick);
    return b;
  }

  /**
   * The card's head: the back tab to the card that started it (the review card), the mission's name as the kicker, and
   * the title: the question itself while one shows (it comes first), else the mission's name again in big.
   */
  private header(title: HTMLElement | null, line: HTMLElement | null, step?: QuestionView): HTMLElement[] {
    const t = this.target!;
    const kicker = el('div');
    kicker.append(el('span', step ? `question ${step.index} · up to ${step.max}` : 'mission'));
    if (this.run?.recorded) kicker.append(el('span', 'recorded', 'tag'));
    // The mission's name (its dialog's name) as the line under the title, then this screen's own line.
    const name = el('h2', missionTitle(t, this.run?.mode));
    name.id = 'mission-title';
    // The back tab, when a card started it: back to that card (ending the mission, as close does).
    const from = this.openerAt?.panel === 'panel' ? 'review' : this.openerAt?.panel === 'drone-panel' ? 'drone' : null;
    const back = from ? this.button('back', `< ${from}`, () => this.close(), `Back to the ${from} card: end the mission`) : null;
    return [...cardHead({ back, kicker, title: title ?? el('p', t.mode === 'debrief' ? t.title : base(t.path)), line: name,
      close: this.button('close', '×', () => this.close(), 'End the mission and close it') }), ...(line ? [line] : [])];
  }

  private dots(index: number, max: number): HTMLElement {
    const marks = this.run?.marks ?? [];
    const box = el('div', undefined, 'dots');
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', progressText(index, max, marks));
    for (let i = 0; i < max; i++) {
      const m = marks[i];
      const d = el('span', m === undefined ? (i === marks.length ? '○' : '·') : m ? '■' : '×', `dot${m === undefined ? '' : m ? ' right' : ' wrong'}`);
      d.setAttribute('aria-hidden', 'true');
      box.append(d);
    }
    return box;
  }

  /** The cited lines, numbered as in the file. */
  private citeBlock(c: Extract<QuizAnswerResult, { ok: true }>['cite']): HTMLElement {
    const box = el('div', undefined, 'cite');
    box.append(el('p', c.startLine === c.endLine ? `${c.path}, line ${c.startLine}` : `${c.path}, lines ${c.startLine}–${c.endLine}`, 'note dim'));
    const pre = el('pre', undefined, 'lines');
    pre.tabIndex = 0;
    pre.setAttribute('aria-label', `the cited lines of ${c.path}`);
    const width = String(c.endLine).length;
    c.lines.forEach((l, i) => pre.append(el('span', `${String(c.startLine + i).padStart(width)}  ${shown(l)}\n`)));
    box.append(pre);
    return box;
  }

  /** The file at HEAD, one option per line, for pointing at the line that answers `q`. */
  private fileView(q: QuestionView, fileId: FileId): HTMLElement {
    const box = el('div', undefined, 'point');
    const path = this.run?.files.find((f) => f.fileId === fileId)?.path ?? fileId;
    box.append(el('p', `Pick the line in ${path} that answers it: click it, or use the arrow keys and Enter.`, 'note dim'));
    const list = el('div', undefined, 'file');
    list.tabIndex = 0;
    list.dataset['key'] = 'file';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', `${path}, one line per option`);
    box.append(list);
    let loading = this.lines.get(fileId);
    if (!loading && this.run && this.host.quiz) {
      const run = this.run;
      loading = this.host.quiz.file(fileId, run.at).then((r) => (r.ok ? r.lines : r.error === 'not-sendable' ? 'This file can\'t be shown.' : 'This file is no longer at this head.'), (e: unknown) => `The file couldn't be loaded: ${say(e)}`);
      this.lines.set(fileId, loading);
    }
    const gen = this.gen;
    const screen = this.screen;
    list.append(el('p', 'loading the file…', 'note dim'));
    void loading?.then((lines) => {
      if (gen !== this.gen || this.screen !== screen) return;
      if (typeof lines === 'string') { list.replaceChildren(el('p', lines, 'note')); return; }
      this.fillLines(list, q, fileId, lines);
    });
    return box;
  }

  private fillLines(list: HTMLElement, q: QuestionView, fileId: string, lines: readonly string[]): void {
    const width = String(lines.length).length;
    const rows: HTMLElement[] = [];
    const pick = (n: number) => void this.answer(q, { line: n });
    lines.forEach((text, i) => {
      const n = i + 1;
      const row = el('div', undefined, 'line');
      row.id = `mission-line-${n}`;
      row.dataset['line'] = String(n);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      row.append(el('span', String(n).padStart(width), 'no'), el('span', text === '' ? ' ' : shown(text), 'text'));
      row.addEventListener('click', () => pick(n));
      rows.push(row);
    });
    list.replaceChildren(...rows);
    const move = (n: number) => {
      const to = Math.min(Math.max(1, n), lines.length);
      const was = this.active.get(fileId);
      if (was !== undefined) { rows[was - 1]?.classList.remove('active'); rows[was - 1]?.setAttribute('aria-selected', 'false'); }
      this.active.set(fileId, to);
      const row = rows[to - 1]!;
      row.classList.add('active');
      row.setAttribute('aria-selected', 'true');
      list.setAttribute('aria-activedescendant', row.id);
      row.scrollIntoView?.({ block: 'nearest' });
    };
    move(this.active.get(fileId) ?? 1);
    list.addEventListener('keydown', (e) => {
      const k = (e as KeyboardEvent).key;
      const at = this.active.get(fileId) ?? 1;
      const to = k === 'ArrowDown' ? at + 1 : k === 'ArrowUp' ? at - 1 : k === 'PageDown' ? at + PAGE : k === 'PageUp' ? at - PAGE
        : k === 'Home' ? 1 : k === 'End' ? lines.length : null;
      if (to !== null) { e.preventDefault(); move(to); return; }
      if (k === 'Enter' || k === ' ') { e.preventDefault(); pick(at); }
    });
  }

  private questionNodes(q: QuestionView, feedback: Feedback | null): HTMLElement[] {
    // The question first, as the card's title; then where it is, how hard, and how to answer it in one line.
    const line = el('p', `${DIFFICULTY[q.difficulty]} · ${q.kind === 'choice' ? 'pick one' : 'find the line'}`, 'note dim');
    const out: HTMLElement[] = [...this.header(el('p', q.prompt, 'prompt'), line, q), this.dots(q.index, q.max)];
    if (feedback) {
      const r = feedback.r;
      const verdict = el('p', r.correct ? 'Right.' : 'Not quite.', `verdict ${r.correct ? 'right' : 'wrong'}`);
      out.push(verdict);
      if (!r.correct && q.kind === 'choice' && r.answer !== undefined && q.choices) out.push(el('p', `The answer: ${q.choices[r.answer]}`, 'note'));
      out.push(el('p', r.explanation, 'note'), this.citeBlock(r.cite));
      const actions = el('div', undefined, 'actions');
      actions.append(this.button('continue', r.next ? 'next question' : 'see how it went', () => this.continue(feedback)));
      // Often only clear once the explanation shows (Qodo de48a994); after the last answer, the verdict stands.
      // Once a quiz (Qodo 54377128): with its one withdrawal used, the server refuses another (#304, Qodo 0c1535eb).
      if (r.next && !this.run?.withdrawn) actions.append(this.button('flag', 'this question is wrong', () => void this.flag(q, true), 'This question is wrong: discard it; its answer won\'t count'));
      out.push(actions);
      return out;
    }
    let send: (() => void) | null = null;
    if (q.kind === 'choice' && q.choices) {
      const list = el('div', undefined, 'choices');
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', 'the four answers');
      const picked = this.picked?.questionId === q.questionId ? this.picked.choice : null;
      const buttons = q.choices.map((c, i) => {
        const b = this.button(`choice:${i}`, '', () => pick(i), `${i + 1}: ${c}`);
        b.append(el('b', String(i + 1), 'n'), el('span', c, 'text'));
        b.setAttribute('aria-pressed', String(picked === i));
        if (picked === i) b.className = 'sel';
        return b;
      });
      // A choice is picked first, then sent with ANSWER, so a slip of the finger is never an answer.
      const pick = (i: number) => {
        this.picked = { questionId: q.questionId, choice: i };
        buttons.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); b.className = k === i ? 'sel' : ''; });
        answer.disabled = false;
      };
      list.append(...buttons);
      out.push(list);
      send = () => { const p = this.picked; if (p?.questionId === q.questionId) void this.answer(q, { choice: p.choice }); };
    } else if (q.fileId) {
      out.push(this.fileView(q, q.fileId));
      const fileId = q.fileId;
      send = () => { const n = this.active.get(fileId); if (n !== undefined) void this.answer(q, { line: n }); };
    }
    const answer = cardCta(this.button('answer', 'answer', () => send?.(), q.kind === 'choice' ? 'Answer with the picked choice' : 'Answer with the highlighted line'));
    answer.disabled = q.kind === 'choice' && this.picked?.questionId !== q.questionId;
    out.push(answer, cardGhosts(this.button('flag', 'this question is wrong', () => void this.flag(q), 'This question is wrong: discard it and ask another; it won\'t count')));
    if (q.index === 1) {
      const rule = el('span', 'how it clears');
      out.push(cardMore(rule, [el('p', RULE_TEXT, 'note dim')], this.moreOpen, (open) => { this.moreOpen = open; }));
    }
    return out;
  }

  private doneNodes(d: QuizDone): HTMLElement[] {
    const out: HTMLElement[] = [...this.header(el('p', d.passed ? 'Fog cleared' : 'Not cleared yet'), null), this.dots(Math.min((this.run?.marks.length ?? 0), 5), 5)];
    if (d.passed) {
      out.push(el('p', winText(this.paths(d.cleared)), 'win'), el('p', 'Clear on the map: you understood this version. A later change mists it again, and a short quiz on just the change clears it.', 'note dim'));
      out.push(cardCta(this.button('done', 'close', () => this.close())));
    } else {
      out.push(el('p', notYetText, 'note'));
      out.push(cardCta(this.button('retry', 'retry with fresh questions', () => void this.start(this.target!))), cardGhosts(this.button('done', 'close', () => this.close())));
    }
    return out;
  }

  private render(): void {
    if (!this.target) return;
    const s = this.screen;
    const parts: HTMLElement[] = [];
    let focus: string;
    if (s.kind === 'loading') {
      parts.push(...this.header(null, el('p', loadingText(this.target), 'note dim')), el('p', 'Nothing is cleared until you answer.', 'note dim'));
      focus = 'close';
    } else if (s.kind === 'problem') {
      parts.push(...this.header(null, el('p', s.text, 'note')));
      if (s.next) parts.push(el('p', s.next, 'note dim'));
      const file = s.file;
      // The demo's dead end goes on: one short line, and the next file that has questions as the one action.
      if (file) parts.push(cardCta(this.button('next-file', `quiz me on ${base(file.path)}`, () => void this.start({ mode: 'file', ...file }), `Start a mission on ${file.path}: it has recorded questions`)));
      else if (s.retry) parts.push(cardCta(this.button('retry', 'try again', () => void this.start(this.target!))));
      parts.push(file || s.retry ? cardGhosts(this.button('done', 'close', () => this.close())) : cardCta(this.button('done', 'close', () => this.close())));
      focus = file ? 'next-file' : s.retry ? 'retry' : 'done';
    } else if (s.kind === 'question') {
      parts.push(...this.questionNodes(s.q, s.feedback));
      focus = s.feedback ? 'continue' : s.q.kind === 'choice' ? 'choice:0' : 'file';
    } else {
      parts.push(...this.doneNodes(s.done));
      focus = s.done.passed ? 'done' : 'retry';
    }
    this.root.replaceChildren(...parts);
    this.root.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  }
}
