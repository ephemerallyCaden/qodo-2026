// The debrief notice (#213 AC 2): a small, dismissable offer to debrief a new agent session of yours, shown
// at most once per session (only one first drawn after a rescan) and never while a mission, the help legend or
// a tour card is open (it's held, and shown once they close: it would cover the last two). It never
// takes the keyboard (it's said once instead). "don't offer again" turns the offers off (#213 AC 2: "you can turn
// it off"): `commet open` serves each launch on a new port, so the switch is kept in the repo's own state
// (`notices.json`, as the tour's seen flag), and offered only where the page can keep it. Crisp DOM outside the
// pixel pass, every string set with textContent.

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};

export class DebriefNotice {
  /** Made on the first offer, so a view that never offers one never touches the page. */
  private el: HTMLElement | null;
  /** Told when the user presses "debrief it". */
  onDebrief: () => void = () => {};

  constructor(root?: HTMLElement) {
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

  /** `onOff`: told on "don't offer again" (only where the switch can be kept; without it, no such button). */
  show(text: string, o: { onOff?: () => void } = {}): void {
    const go = el('button', 'debrief it', 'yes');
    const later = el('button', 'not now');
    const never = o.onOff ? el('button', "don't offer again") : null;
    for (const b of [go, later, never]) if (b) b.type = 'button';
    go.addEventListener('click', () => { this.hide(); this.onDebrief(); });
    later.addEventListener('click', () => this.hide());
    const off = o.onOff;
    if (never && off) never.addEventListener('click', () => { this.hide(); off(); });
    const actions = el('div', undefined, 'actions');
    actions.append(go, later, ...(never ? [never] : []));
    this.root.replaceChildren(el('p', text), actions);
    this.root.hidden = false;
  }

  hide(): void {
    if (!this.el) return;
    this.el.hidden = true;
    this.el.replaceChildren();
  }
}
