// The incident drill panel (#206, U6): something's broken, and you go to the right planet, file and line.
// It shows the symptom and the error, then one step at a time: fly to the planet you think it's on (the
// map stays live: click it or use the bracket keys) and say so; pick the file from that planet's files;
// point at the line in a read-only copy with the planted bug. Each step has one hint; "hints used" shows
// during the drill only, never stored, and nothing is timed or scored. Afterwards: the real file's lines and
// the planted change as a diff, and why. Finding it clears the file (the fog is refetched). Crisp DOM,
// textContent only (the agent wrote the text); Escape ends it and focus goes back to what started it.
import type { NotSendableWhy } from '../../../src/core/contract/agent.js';
import { DRILL_STEPS, type DrillAnswerResult, type DrillChoice, type DrillDone, type DrillStep, type DrillView } from '../../../src/core/contract/drill.js';
import type { DirId } from '../../../src/core/snapshot/types.js';
import { reasonText } from '../agent/reasons.js';
import { ViewError, type DrillClient } from '../data/client.js';
import { SHOWN_LINE } from '../mission/panel.js';
import { cardCta, cardGhosts, cardHead } from '../ui/card.js';

export interface DrillHost {
  drill: DrillClient | undefined;
  head(): string | null;
  ensureConsent(): Promise<boolean>;
  refreshFog(): Promise<void>;
  announce(text: string): void;
  release(): void;
  /** #213: told when the panel opens (a debrief notice on show steps aside until it closes). */
  opened?(): void;
  /** #213: told when the panel closes, not for a switch to another panel in this place (#311): a held debrief notice may show then. */
  closed?(): void;
  /** The body the map is focused on: a planet, or the star (null) in free flight. */
  focused(): { home: DirId | null; name: string };
}

type Screen =
  | { kind: 'loading' }
  | { kind: 'problem'; text: string; next: string; retry: boolean }
  /** `hint`: the one asked for, with the step it was asked on (shown only while that step is current). */
  | { kind: 'step'; note: string | null; hint: { step: DrillStep; text: string } | null }
  | { kind: 'done'; done: DrillDone };

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};
const say = (e: unknown) => (e instanceof ViewError ? e.title : 'something went wrong');
const STEP_TEXT: Record<DrillStep, string> = { planet: 'the planet', file: 'the file', line: 'the line' };
/** Why a file is never sent (§9), as the server says it (Qodo affa4c45). */
const WHY: Record<NotSendableWhy, string> = { secret: 'it looks like it holds a secret', excluded: 'the scan leaves it out', 'too-large': 'it is too large', empty: 'it is empty' };
const PAGE = 20;
/** A line as shown: shortened on screen only, as the line step's copy is. */
const shown = (l: string) => (l.length > SHOWN_LINE ? `${l.slice(0, SHOWN_LINE)}…` : l);

export class DrillPanel {
  private readonly root: HTMLElement;
  private view: DrillView | null = null;
  private screen: Screen = { kind: 'loading' };
  private files: DrillChoice[] = [];
  private lines: string[] | null = null;
  private active = 1;
  private gen = 0;
  /** The generation of the request out (-1: none): an old drill's pending request never blocks a new one (as the mission panel, Qodo fe7fd4bf). */
  private busyGen = -1;
  private get busy(): boolean { return this.busyGen === this.gen; }
  /** An answer or a hint is out (`gen`), or none is (-1): nothing else is sent until it's back, and the panel says it's busy (Qodo 68d27973). */
  private hold(gen: number): void {
    this.busyGen = gen;
    this.root.setAttribute('aria-busy', String(this.busy));
  }
  private opener: { el: HTMLElement; panel: string | null; key: string | null } | null = null;

  constructor(private readonly host: DrillHost, root?: HTMLElement) {
    this.root = root ?? DrillPanel.element();
    this.root.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key !== 'Escape') return;
      e.preventDefault();
      this.close();
    });
  }

  private static element(): HTMLElement {
    const found = document.getElementById('drill');
    if (found) return found;
    const aside = document.createElement('aside');
    aside.id = 'drill';
    aside.hidden = true;
    aside.setAttribute('aria-label', 'Incident drill: find the planted bug');
    document.body.append(aside);
    return aside;
  }

  get element(): HTMLElement { return this.root; }
  get open(): boolean { return !this.root.hidden; }

  async start(): Promise<void> {
    const gen = ++this.gen;
    const opening = !this.open;
    if (opening) {
      const a = document.activeElement;
      this.opener = a instanceof HTMLElement && !this.root.contains(a) ? { el: a, panel: a.closest?.('[id]')?.id ?? null, key: a.dataset['key'] ?? null } : null;
    }
    this.view = null;
    this.lines = null;
    this.files = [];
    this.root.hidden = false;
    if (opening) this.host.opened?.();
    const drill = this.host.drill;
    if (!drill) return this.show({ kind: 'problem', text: 'Drills need `commet open`: this view has no repository.', next: '', retry: false });
    this.show({ kind: 'loading' });
    this.host.announce('Incident drill: your agent is planting a bug in a copy of one file. This takes about 30 seconds.');
    const consent = await this.host.ensureConsent().catch(() => false);
    if (gen !== this.gen) return;
    if (!consent) {
      const t = reasonText('unasked');
      return this.show({ kind: 'problem', text: t.text, next: t.next, retry: true });
    }
    const at = this.host.head();
    if (at === null) return this.show({ kind: 'problem', text: 'The map hasn\'t loaded yet.', next: 'Try again in a moment.', retry: true });
    try {
      const r = await drill.start({ at });
      if (gen !== this.gen) return;
      if (!r.ok) {
        if (r.error === 'unknown-head') {
          await this.host.refreshFog();
          if (gen !== this.gen) return; // restarted or closed meanwhile (as the mission panel, Qodo 63e2cfd1)
          return this.show({ kind: 'problem', text: 'The repository changed before the drill started.', next: 'Start it again.', retry: true });
        }
        if (r.error === 'unavailable') { const t = reasonText(r.reason); return this.show({ kind: 'problem', text: t.text, next: t.next, retry: true }); }
        if (r.error === 'not-sendable') return this.show({ kind: 'problem', text: `A file the drill picked may not be sent to an agent: ${WHY[r.why]}.`, next: '', retry: false });
        return this.show({ kind: 'problem', text: 'There is nothing left to drill on: every file is understood or trivial.', next: '', retry: false });
      }
      this.view = { drillId: r.drillId, symptom: r.symptom, error: r.error, step: r.step, hintsUsed: r.hintsUsed, ...(r.recorded ? { recorded: true as const } : {}) };
      this.host.announce(`Incident: ${r.symptom} Error: ${r.error}. Fly to the planet you think it's on.`);
      this.show({ kind: 'step', note: null, hint: null });
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The drill couldn't start: ${say(e)}`, next: 'Try again.', retry: true });
    }
  }

  /** The map's focus moved: the planet step names the body it would answer with. */
  focusChanged(): void {
    if (this.open && this.view?.step === 'planet' && this.screen.kind === 'step') this.render(false);
  }

  /** Ends the drill: nothing is cleared, and focus goes back to what started it, unless `release` is false (#311: a switch). */
  close(release = true): void {
    if (!this.open) return;
    this.gen++;
    this.root.hidden = true;
    this.root.replaceChildren();
    this.view = null;
    const o = this.opener;
    this.opener = null;
    if (!release) return;
    const back = o?.el.isConnected ? o.el : o?.panel && o.key ? document.getElementById(o.panel)?.querySelector<HTMLElement>(`[data-key="${CSS.escape(o.key)}"]`) ?? null : null;
    if (back) back.focus({ preventScroll: true });
    else this.host.release();
    this.host.closed?.();
  }

  private async send(body: Parameters<DrillClient['answer']>[0]): Promise<void> {
    const drill = this.host.drill;
    const v = this.view;
    if (!drill || !v || this.busy) return;
    const gen = this.gen;
    this.hold(gen);
    try {
      const r: DrillAnswerResult = await drill.answer(body);
      if (gen !== this.gen) return;
      if (!r.ok) {
        if (r.error === 'unknown-head') {
          await this.host.refreshFog();
          if (gen !== this.gen) return;
          return this.show({ kind: 'problem', text: 'The repo changed during the drill, so nothing was cleared.', next: 'Start a new drill.', retry: true });
        }
        return this.show({ kind: 'problem', text: 'This drill has ended on the server (it may have restarted).', next: 'Start a new drill.', retry: true });
      }
      if (r.done) {
        if (r.done.found) await this.host.refreshFog();
        if (gen !== this.gen) return;
        this.host.announce(r.done.found ? `Bug found in ${r.done.path}. Fog cleared over it.` : `The bug was in ${r.done.path}, lines ${r.done.bug.startLine}–${r.done.bug.endLine}.`);
        return this.show({ kind: 'done', done: r.done });
      }
      if (!r.correct) {
        this.host.announce('Not there. Try again, or ask for a hint.');
        return this.show({ kind: 'step', note: body.step === 'planet' ? 'Not on that planet.' : body.step === 'file' ? 'Not in that file.' : 'Not that line.', hint: this.screen.kind === 'step' ? this.screen.hint : null });
      }
      v.step = r.step;
      if (r.step === 'file') {
        // The server's choices: the files on that planet in the scan the drill started from (Qodo 3e8785be).
        this.files = r.files ?? [];
        this.host.announce(`Right planet. Now the file: ${this.files.length} files here.`);
      } else if (r.step === 'line') {
        const f = await drill.file(v.drillId).catch(() => null);
        if (gen !== this.gen) return; // restarted or closed meanwhile (Qodo 44167ef5)
        // No empty copy to point at (Qodo 94c72c78): the drill can't go on, so say so and offer a new one.
        if (!f?.ok) return this.show({ kind: 'problem', text: 'The read-only copy couldn\'t be loaded: this drill may have ended on the server (it may have restarted).', next: 'Start a new drill.', retry: true });
        this.lines = f.lines;
        this.active = 1;
        this.host.announce('Right file. Now the line, in the read-only copy with the planted bug.');
      }
      this.show({ kind: 'step', note: null, hint: null });
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The answer wasn't sent: ${say(e)}`, next: 'Start a new drill.', retry: true });
    } finally {
      if (this.busyGen === gen) this.hold(-1);
    }
  }

  /** The current step's hint. It's tied to the step it was asked on: one that comes back on another step, or another drill, is dropped (Qodo 68d27973). */
  private async hint(): Promise<void> {
    const drill = this.host.drill;
    const v = this.view;
    if (!drill || !v || this.busy) return;
    const gen = this.gen;
    const step = v.step;
    this.hold(gen);
    try {
      const r = await drill.hint({ drillId: v.drillId }).catch(() => null);
      if (gen !== this.gen || this.view !== v || v.step !== step || this.screen.kind !== 'step') return;
      if (!r?.ok || r.step !== step) { this.host.announce('The hint couldn\'t be loaded.'); return; }
      v.hintsUsed = r.hintsUsed;
      this.host.announce(`Hint: ${r.hint}`);
      this.show({ kind: 'step', note: this.screen.note, hint: { step, text: r.hint } });
    } finally {
      if (this.busyGen === gen) this.hold(-1);
    }
  }

  // ---- DOM ----

  private show(s: Screen): void {
    this.screen = s;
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

  private stepNodes(v: DrillView, s: Extract<Screen, { kind: 'step' }>): HTMLElement[] {
    const out: HTMLElement[] = [el('p', `Incident: ${v.symptom}`, 'prompt'), el('pre', v.error, 'error')];
    const at = DRILL_STEPS.indexOf(v.step);
    const steps = el('p', DRILL_STEPS.map((x, i) => `${i < at ? '✓' : i === at ? '▸' : '·'} ${x}`).join('   '), 'note dim');
    steps.setAttribute('aria-label', `step: find ${STEP_TEXT[v.step]}`);
    out.push(steps, el('p', `hints used: ${v.hintsUsed}`, 'note dim'));
    if (s.note) out.push(el('p', s.note, 'verdict wrong'));
    if (s.hint?.step === v.step) out.push(el('p', `Hint: ${s.hint.text}`, 'note'));
    if (v.step === 'planet') {
      const f = this.host.focused();
      out.push(el('p', 'Fly to the planet you think it\'s on: click it in the map, or use the bracket keys. Free flight means the root files (the star).', 'note dim'));
      out.push(cardCta(this.button('here', f.home === null ? 'it\'s in the root files (the star)' : `it's on ${f.name}`, () => {
        void this.send({ drillId: v.drillId, step: 'planet', home: this.host.focused().home ?? 'star' });
      })));
    } else if (v.step === 'file') {
      const list = el('div', undefined, 'choices');
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', 'the files on this planet');
      for (const f of this.files) list.append(this.button(`file:${f.fileId}`, f.path, () => void this.send({ drillId: v.drillId, step: 'file', fileId: f.fileId })));
      if (this.files.length === 0) list.append(el('p', 'No files are drawn on this planet.', 'note'));
      out.push(list);
    } else out.push(this.fileView(v));
    out.push(cardGhosts(this.button('hint', `hint for ${STEP_TEXT[v.step]}`, () => void this.hint()), this.button('reveal', 'show me the bug', () => void this.send({ drillId: v.drillId, step: 'reveal' }), 'Give up and show the bug: nothing is cleared')));
    return out;
  }

  private fileView(v: DrillView): HTMLElement {
    const box = el('div', undefined, 'point');
    box.append(el('p', 'A read-only copy with the planted bug: nothing here is in your repository. Pick the broken line: click it, or use the arrow keys and Enter.', 'note dim'));
    const list = el('div', undefined, 'file');
    list.tabIndex = 0;
    list.dataset['key'] = 'file';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'the read-only copy with the planted bug, one line per option');
    const lines = this.lines ?? [];
    const width = String(lines.length).length;
    const rows = lines.map((text, i) => {
      const row = el('div', undefined, 'line');
      row.id = `drill-line-${i + 1}`;
      row.dataset['line'] = String(i + 1);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(i + 1 === this.active));
      if (i + 1 === this.active) row.classList.add('active');
      row.append(el('span', String(i + 1).padStart(width), 'no'), el('span', text === '' ? ' ' : shown(text), 'text'));
      row.addEventListener('click', () => void this.send({ drillId: v.drillId, step: 'line', line: i + 1 }));
      return row;
    });
    if (rows.length === 0) list.append(el('p', 'The copy couldn\'t be loaded.', 'note'));
    else list.append(...rows);
    if (rows.length > 0) list.setAttribute('aria-activedescendant', `drill-line-${this.active}`);
    list.addEventListener('keydown', (e) => {
      const k = (e as KeyboardEvent).key;
      const to = k === 'ArrowDown' ? this.active + 1 : k === 'ArrowUp' ? this.active - 1 : k === 'PageDown' ? this.active + PAGE : k === 'PageUp' ? this.active - PAGE
        : k === 'Home' ? 1 : k === 'End' ? lines.length : null;
      if (to !== null && lines.length > 0) {
        e.preventDefault();
        rows[this.active - 1]?.classList.remove('active');
        rows[this.active - 1]?.setAttribute('aria-selected', 'false');
        this.active = Math.min(Math.max(1, to), lines.length);
        rows[this.active - 1]!.classList.add('active');
        rows[this.active - 1]!.setAttribute('aria-selected', 'true');
        list.setAttribute('aria-activedescendant', `drill-line-${this.active}`);
        rows[this.active - 1]!.scrollIntoView?.({ block: 'nearest' });
        return;
      }
      if (k === 'Enter' || k === ' ') { e.preventDefault(); void this.send({ drillId: v.drillId, step: 'line', line: this.active }); }
    });
    box.append(list);
    return box;
  }

  /**
   * After the drill (#206 AC3, Qodo d35deaa8): the real file, read-only, with the planted change shown in place
   * as a diff: its lines as they are, the lines the drill replaced (-) and what it planted (+, numbered as in
   * the bugged copy). The bug's first line is scrolled into view.
   */
  private doneNodes(d: DrillDone): HTMLElement[] {
    const out: HTMLElement[] = [d.found ? el('p', `Bug found in ${d.path}. Fog cleared over it.`, 'win') : el('p', `The bug was in ${d.path}, lines ${d.bug.startLine}–${d.bug.endLine}.`, 'note')];
    out.push(el('p', d.explanation, 'note'), el('p', 'Your real file, read-only, with the planted change as a diff (nothing was ever written to it):', 'note dim'));
    const pre = el('pre', undefined, 'lines diff');
    pre.tabIndex = 0;
    pre.setAttribute('aria-label', `${d.path}, read-only, with the planted change`);
    const { startLine: s, before, after } = d.change;
    const width = String(Math.max(d.lines.length, s - 1 + after.length)).length;
    const row = (no: number, mark: ' ' | '-' | '+', text: string, className: string) => el('span', `${String(no).padStart(width)} ${mark} ${shown(text)}\n`, className);
    d.lines.slice(0, s - 1).forEach((l, i) => pre.append(row(i + 1, ' ', l, 'ctx')));
    before.forEach((l, i) => pre.append(row(s + i, '-', l, 'del')));
    after.forEach((l, i) => {
      const r = row(s + i, '+', l, 'add');
      if (s + i === d.bug.startLine) r.dataset['key'] = 'bug';
      pre.append(r);
    });
    d.lines.slice(s - 1 + before.length).forEach((l, i) => pre.append(row(s + before.length + i, ' ', l, 'ctx')));
    out.push(pre);
    out.push(cardCta(this.button('done', 'close', () => this.close())), cardGhosts(this.button('again', 'another drill', () => void this.start())));
    return out;
  }

  /** Rebuilds the panel; `takeFocus` moves keyboard focus to the screen's first control (never on a redraw for the map's focus, so flying keeps it). */
  private render(takeFocus = true): void {
    // The card's head: "Incident drill" as the kicker, what to find as the title.
    const kicker = el('div');
    kicker.append(el('h2', 'Incident drill'));
    if (this.view?.recorded) kicker.append(el('span', 'recorded', 'tag'));
    const s = this.screen;
    const title = s.kind === 'done' ? (s.done.found ? 'Bug found' : 'The bug') : s.kind === 'step' && this.view ? `Find the ${STEP_TEXT[this.view.step]}` : 'Find a planted bug';
    const parts: HTMLElement[] = cardHead({ kicker, title: el('p', title), close: this.button('close', '×', () => this.close(), 'End the drill and close it') });
    let focus = 'close';
    if (s.kind === 'loading') parts.push(el('p', 'Your agent is planting a bug in a copy of one file (never in your repository). This takes about 30 seconds.', 'note'));
    else if (s.kind === 'problem') {
      parts.push(el('p', s.text, 'note'));
      if (s.next) parts.push(el('p', s.next, 'note dim'));
      if (s.retry) parts.push(cardCta(this.button('retry', 'try again', () => void this.start())), cardGhosts(this.button('done', 'close', () => this.close())));
      else parts.push(cardCta(this.button('done', 'close', () => this.close())));
      focus = s.retry ? 'retry' : 'done';
    } else if (s.kind === 'step' && this.view) {
      parts.push(...this.stepNodes(this.view, s));
      focus = this.view.step === 'planet' ? 'here' : this.view.step === 'file' ? (this.files[0] ? `file:${this.files[0].fileId}` : 'hint') : 'file';
    } else if (s.kind === 'done') {
      parts.push(...this.doneNodes(s.done));
      focus = 'done';
    }
    const had = this.root.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset['key'] : undefined;
    this.root.setAttribute('aria-busy', String(this.busy));
    this.root.replaceChildren(...parts);
    const key = takeFocus ? focus : had;
    if (key) this.root.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
    if (s.kind === 'done') this.root.querySelector<HTMLElement>('[data-key="bug"]')?.scrollIntoView?.({ block: 'center' });
  }
}
