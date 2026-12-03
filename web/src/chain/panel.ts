// The call-chain mission (#204, U5): "this request lands here; where does it go next?". The server's agent
// proposed a flow through the file's import neighbourhood; the panel shows where it is now, and the user finds
// each next file by clicking its planet on the map, opening the file in the directory view, or the star
// button for a root file. A miss gets a hint, a second reveals the hop; the chain so far is listed (its
// symbols, why, and the lines that hand on, each tagged "import" or "agent says") and drawn on the map as
// lines between planets, cleared when it ends. A whole chain found clears its files (the fog is refetched, so
// the map's front plays); a partial chain clears nothing. Crisp DOM over the view, text only through
// textContent (the agent wrote it), nothing animated. Escape ends it and gives focus back.
import type { ChainDone, ChainStep, Home, HopTarget, HopView } from '../../../src/core/contract/chain.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import { reasonText } from '../agent/reasons.js';
import { ViewError, type ChainClient } from '../data/client.js';
import { cardCta, cardGhosts, cardHead } from '../ui/card.js';

export interface ChainHost {
  /** The chain routes; absent where there are none (the dev fixtures). */
  chain: ChainClient | undefined;
  head(): string | null;
  /** The one-time AI opt-in (web/src/agent/consent.ts). */
  ensureConsent(): Promise<boolean>;
  /** Fetches and applies the current fog: after a pass its front clears the chain's files on the map. */
  refreshFog(): Promise<void>;
  announce(text: string): void;
  /** Hands keyboard focus back to the 3D view. */
  release(): void;
  /** #213: told when the panel opens (a debrief notice on show steps aside until it closes). */
  opened?(): void;
  /** #213: told when the panel closes, not for a switch to another panel in this place (#311): a held debrief notice may show then. */
  closed?(): void;
  /** The bodies the chain has reached, in order (null: none; the map draws lines between them). */
  draw(bodies: readonly Home[] | null): void;
  /** A body's name ('the star' for the star). */
  bodyName(home: Home): string;
}

type Screen =
  | { kind: 'loading' }
  | { kind: 'problem'; text: string; retry: boolean }
  | { kind: 'hop'; hop: HopView; hint: string | null; last: 'right' | 'revealed' | null }
  | { kind: 'done'; done: ChainDone };

/** `recorded`: the demo's chain, labelled so (Qodo 1ccece1b), as the mission panel labels a recorded quiz. */
interface Run { chainId: string; recorded: boolean; steps: { step: ChainStep; found: boolean | null }[] }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};
const say = (e: unknown) => (e instanceof ViewError ? e.title : 'something went wrong');
const base = (path: string) => path.slice(path.lastIndexOf('/') + 1);
export const CHAIN_LOADING = 'Your agent is tracing a flow through this file and the files it imports. This takes about 30 seconds.';
export const CHAIN_HOW = 'Click the planet it\'s on, open the file in the directory view, or, for a root file, the star button.';

export class ChainPanel {
  private readonly root: HTMLElement;
  private file: { fileId: FileId; path: string } | null = null;
  private run: Run | null = null;
  private screen: Screen = { kind: 'loading' };
  private gen = 0;
  private busy = false;
  private opener: HTMLElement | null = null;
  /** The panel just opened: its first render takes the keyboard. */
  private claim = false;

  constructor(private readonly host: ChainHost, root?: HTMLElement) {
    this.root = root ?? ChainPanel.element();
    this.root.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key !== 'Escape') return;
      e.preventDefault();
      this.close();
    });
  }

  /** `#chain`, made on first use. */
  private static element(): HTMLElement {
    const found = document.getElementById('chain');
    if (found) return found;
    const aside = document.createElement('aside');
    aside.id = 'chain';
    aside.hidden = true;
    aside.setAttribute('aria-label', 'Mission: trace a call chain');
    document.body.append(aside);
    return aside;
  }

  get element(): HTMLElement { return this.root; }
  get open(): boolean { return !this.root.hidden; }
  /** A hop is waiting for the user to point at its file or body: the map's and the directory view's clicks answer it. */
  get awaiting(): boolean { return this.open && this.screen.kind === 'hop' && !this.busy; }

  async start(file: { fileId: FileId; path: string }): Promise<void> {
    const gen = ++this.gen;
    const opening = !this.open;
    if (opening) {
      const a = document.activeElement;
      this.opener = a instanceof HTMLElement && !this.root.contains(a) ? a : null;
    }
    this.file = file;
    this.run = null;
    this.busy = false;
    this.claim = true;
    this.root.hidden = false;
    if (opening) this.host.opened?.();
    this.host.draw(null);
    const chain = this.host.chain;
    if (!chain) return this.show({ kind: 'problem', text: 'Call chains need `commet open`: this view has no repository to trace.', retry: false });
    this.show({ kind: 'loading' });
    this.host.announce(`Trace a chain from ${file.path}. ${CHAIN_LOADING}`);
    let consent = false;
    try {
      consent = await this.host.ensureConsent();
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The agent's status couldn't be read: ${say(e)}`, retry: true });
      return;
    }
    if (gen !== this.gen) return;
    if (!consent) { const t = reasonText('unasked'); return this.show({ kind: 'problem', text: `${t.text} ${t.next}`, retry: true }); }
    const at = this.host.head();
    if (at === null) return this.show({ kind: 'problem', text: 'The map hasn\'t loaded yet. Try again in a moment.', retry: true });
    try {
      const r = await chain.start({ at, fileId: file.fileId });
      if (gen !== this.gen) return;
      if (!r.ok) {
        if (r.error === 'unknown-head') await this.host.refreshFog();
        if (gen !== this.gen) return;
        return this.show({ kind: 'problem', text: startText(r), retry: r.error !== 'not-found' });
      }
      this.run = { chainId: r.chainId, recorded: r.recorded === true, steps: [{ step: r.start, found: null }] };
      this.drawRun();
      this.host.announce(`Hop 1 of ${r.hop.hops}. ${r.hop.prompt}`);
      this.show({ kind: 'hop', hop: r.hop, hint: null, last: null });
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The chain couldn't start: ${say(e)}`, retry: true });
    }
  }

  /** Points at `target` for the pending hop. */
  async answer(target: HopTarget): Promise<void> {
    const run = this.run, chain = this.host.chain, s = this.screen;
    if (!run || !chain || s.kind !== 'hop' || this.busy) return;
    const gen = this.gen;
    this.busy = true;
    this.root.setAttribute('aria-busy', 'true');
    try {
      const r = await chain.answer({ chainId: run.chainId, hop: s.hop.hop, target });
      if (gen !== this.gen) return;
      if (!r.ok) {
        if (r.error === 'unknown-head') {
          await this.host.refreshFog();
          if (gen !== this.gen) return;
          return this.show({ kind: 'problem', text: 'The repo changed during the chain, so nothing was cleared. Start it again on the new version.', retry: true });
        }
        return this.show({ kind: 'problem', text: 'This chain has ended on the server (it may have restarted). Start it again.', retry: true });
      }
      if (r.step) { run.steps.push({ step: r.step, found: r.correct }); this.drawRun(); }
      if (r.done) {
        if (r.done.passed) await this.host.refreshFog();
        if (gen !== this.gen) return;
        this.host.announce(doneText(r.done, run.steps.map((x) => x.step.path)));
        return this.show({ kind: 'done', done: r.done });
      }
      const next = r.next!;
      const said = r.correct ? `Right: ${r.step!.path}.` : r.revealed ? `It was ${r.step!.path}.` : `Not there. ${r.hint ?? ''}`;
      this.host.announce(`${said} Hop ${next.hop} of ${next.hops}. ${next.prompt}`);
      this.show({ kind: 'hop', hop: next, hint: r.correct || r.revealed ? null : r.hint ?? null, last: r.correct ? 'right' : r.revealed ? 'revealed' : null });
    } catch (e) {
      if (gen === this.gen) this.show({ kind: 'problem', text: `The answer wasn't sent: ${say(e)}`, retry: true });
    } finally {
      if (gen === this.gen) { this.busy = false; this.root.setAttribute('aria-busy', 'false'); }
    }
  }

  /**
   * Ends the chain: its lines leave the map, nothing is cleared that wasn't passed, and focus goes back, unless
   * `release` is false (#311: another panel in this place is starting, and keeps the control that started it).
   */
  close(release = true): void {
    if (!this.open) return;
    this.gen++;
    this.root.hidden = true;
    this.root.replaceChildren();
    this.run = null;
    this.busy = false;
    this.host.draw(null);
    const back = this.opener?.isConnected ? this.opener : null;
    this.opener = null;
    if (!release) return;
    if (back) back.focus({ preventScroll: true });
    else this.host.release();
    this.host.closed?.();
  }

  private drawRun(): void {
    this.host.draw(this.run ? this.run.steps.map((s) => s.step.home) : null);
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

  private stepsEl(): HTMLElement {
    const ol = el('ol', undefined, 'steps');
    ol.setAttribute('aria-label', 'the chain so far');
    for (const [i, { step, found }] of (this.run?.steps ?? []).entries()) {
      const li = el('li', undefined, found === false ? 'step revealed' : 'step');
      const head = el('p', undefined, 'head');
      head.append(el('span', step.symbol, 'symbol'), el('span', ` in ${step.path}`, 'path'));
      const tag = i === 0 ? 'start' : step.imported ? 'import' : 'agent says';
      head.append(el('span', found === false ? `${tag} · revealed` : tag, 'tag'));
      li.append(head, el('p', step.why, 'why'));
      const pre = el('pre', step.cite.lines.map((l, k) => `${String(step.cite.startLine + k).padStart(4)}| ${l}`).join('\n'), 'lines');
      pre.setAttribute('aria-label', `${step.path}, lines ${step.cite.startLine} to ${step.cite.endLine}`);
      li.append(pre);
      ol.append(li);
    }
    return ol;
  }

  private render(): void {
    const s = this.screen;
    // The card's head: the mission as the kicker, the hop's question (or how it went) as the title.
    const kicker = el('div');
    kicker.append(el('h2', `Trace a chain from ${this.file ? base(this.file.path) : 'a file'}`));
    if (this.run?.recorded) kicker.append(el('span', 'recorded', 'tag'));
    const title = s.kind === 'hop' ? `Hop ${s.hop.hop} of ${s.hop.hops}` : s.kind === 'done' ? (s.done.passed ? 'Chain found' : 'Chain ended') : 'Call chain';
    const parts: HTMLElement[] = cardHead({ kicker, title: el('p', title), close: this.button('end', '×', () => this.close(), 'End the chain mission') });
    if (s.kind === 'loading') parts.push(el('p', CHAIN_LOADING, 'note'));
    else if (s.kind === 'problem') {
      parts.push(el('p', s.text, 'note'));
      if (s.retry && this.file) { const f = this.file; parts.push(cardCta(this.button('retry', 'try again', () => void this.start(f)))); }
    } else {
      parts.push(this.stepsEl());
      if (s.kind === 'hop') {
        if (s.last === 'right') parts.push(el('p', 'Right.', 'verdict right'));
        if (s.last === 'revealed') parts.push(el('p', 'Revealed: that hop won\'t count.', 'verdict wrong'));
        parts.push(el('p', s.hop.prompt, 'prompt'));
        if (s.hint) parts.push(el('p', `Not there. ${s.hint}`, 'verdict wrong'));
        parts.push(el('p', CHAIN_HOW, 'dim'));
        parts.push(cardGhosts(this.button('star', 'the star (root files)', () => void this.answer({ star: true }), 'It goes to a root file, by the star')));
      } else {
        parts.push(el('p', doneText(s.done, (this.run?.steps ?? []).map((x) => x.step.path)), s.done.passed ? 'win' : 'note'));
        if (!s.done.passed && this.file) { const f = this.file; parts.push(cardCta(this.button('retry', 'try again', () => void this.start(f)))); }
      }
    }
    // The keyboard stays where it is: on the same control when it was in the panel, on the map after a click
    // there (so flying and clicking go on); the panel takes it only when it opens.
    const active = document.activeElement as HTMLElement | null;
    const inside = active !== null && this.root.contains(active);
    const focusKey = inside ? active.dataset?.['key'] : undefined;
    this.root.replaceChildren(...parts);
    if (!inside && !this.claim) return;
    this.claim = false;
    const target = (focusKey && this.root.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)) || this.root.querySelector<HTMLElement>('[data-key="star"], [data-key="retry"], [data-key="end"]');
    target?.focus({ preventScroll: true });
  }
}

/** Why a chain didn't start, in words. */
export function startText(r: Exclude<Awaited<ReturnType<ChainClient['start']>>, { ok: true }>): string {
  switch (r.error) {
    case 'no-chain': return 'No chain to trace from here: this file imports nothing Commet can show your agent, or its chain named a file it wasn\'t shown. Try a file that imports others.';
    case 'unknown-head': return 'The repository changed before the chain started. The map has been updated; start it again.';
    case 'not-found': return 'That file isn\'t in this scan any more.';
    case 'not-sendable': return 'This file can\'t be sent to your agent (a secret, an excluded or a too-large file).';
    case 'unavailable': { const t = reasonText(r.reason); return `${t.text} ${t.next}`; }
  }
}

/** How a chain went: every file it cleared, or how many hops were found. */
export function doneText(d: ChainDone, paths: readonly string[]): string {
  return d.passed
    ? `You traced it: ${paths.join(' → ')}. Those ${paths.length} files are clear.`
    : `Not traced yet: ${d.found} of ${d.hops} hops found on your own, so nothing was cleared. Try again and trace it without the hints.`;
}
