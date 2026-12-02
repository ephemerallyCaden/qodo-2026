// The debrief notice (#213 AC 2): a small, dismissable offer to debrief a new agent session of yours, shown
// at most once per session and never while a mission is open. It never takes the keyboard (it's said once
// instead) and can be turned off for good in this browser ("don't offer again", NOTICE_KEY). Crisp DOM
// outside the pixel pass, every string set with textContent.
import { NOTICE_KEY } from './debrief.js';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};

/** This browser's stored switch; a storage that can't be read (private mode, a sandboxed page) reads as on. */
export interface NoticeStore { get(): string | null; set(v: string): void }
export const browserStore = (): NoticeStore => ({
  get: () => { try { return globalThis.localStorage?.getItem(NOTICE_KEY) ?? null; } catch { return null; } },
  set: (v) => { try { globalThis.localStorage?.setItem(NOTICE_KEY, v); } catch { /* not kept: the next visit offers again */ } },
});

export class DebriefNotice {
  /** Made on the first offer, so a view that never offers one never touches the page. */
  private el: HTMLElement | null;
  /** Told when the user presses "debrief it". */
  onDebrief: () => void = () => {};

  constructor(private readonly store: NoticeStore = browserStore(), root?: HTMLElement) {
    this.el = root ?? null;
  }

  private get root(): HTMLElement {
    this.el ??= DebriefNotice.element();
    return this.el;
  }

  /** `#debrief-notice`, made on first use. */
  private static element(): HTMLElement {
    const found = document.getElementById('debrief-notice');
    if (found) return found;
    const aside = document.createElement('aside');
    aside.id = 'debrief-notice';
    aside.hidden = true;
    aside.setAttribute('aria-label', 'Debrief a new agent session');
    document.body.append(aside);
    return aside;
  }

  get element(): HTMLElement { return this.root; }
  get open(): boolean { return this.el !== null && !this.el.hidden; }
  /** Whether the user turned offers off in this browser. */
  get off(): boolean { return this.store.get() === 'off'; }

  show(text: string): void {
    const go = el('button', 'debrief it', 'yes');
    const later = el('button', 'not now');
    const never = el('button', "don't offer again");
    for (const b of [go, later, never]) b.type = 'button';
    go.addEventListener('click', () => { this.hide(); this.onDebrief(); });
    later.addEventListener('click', () => this.hide());
    never.addEventListener('click', () => { this.store.set('off'); this.hide(); });
    const actions = el('div', undefined, 'actions');
    actions.append(go, later, never);
    this.root.replaceChildren(el('p', text), actions);
    this.root.hidden = false;
  }

  hide(): void {
    if (!this.el) return;
    this.el.hidden = true;
    this.el.replaceChildren();
  }
}
