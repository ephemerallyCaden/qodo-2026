// Map chrome C, the view after Play (the human's pick, 2026-12-03; critique in the archive's redesign/map-chrome):
// one number and one action in the top left, icons for the rest.
// - Top left, always: "uncharted", the repo's files under cloud as `fogged/total` (the view's own fog: systemTally, the
//   source the shader reads), a meter of its fogged, misted and clear files, and "review next file >", the one filled
//   button at rest (outlined while the tour's card shows, so its "next" is the only one). The count opens the review
//   panel on the body in view.
// - Bottom left: the drones, crew and debris counts as three icon chips (#counts), each naming itself on hover or focus
//   and opening the first one's panel. The long count lines stay in #counts as screen-reader text, word for word.
// - Bottom right: "keys", the map's key list (the settings dialog's own table), in the demo's badge when there is one.
// The icon buttons at the top right (files, help, the gear) are drawn by their owners (chrome-icons.ts). Crisp DOM
// outside the pixel pass, palette colours only (style.css), text only ever through textContent.
import type { FogView } from '../../../src/core/contract/fog.js';
import { LISTED_KEYS } from '../settings/dialog.js';
import type { KeyBinding } from './input.js';
import { textWidth } from '../labels/font.js';
import { systemTally } from '../model/fog.js';
import { CHROME_ICONS, filledText, paintIconButton, tip } from './chrome-icons.js';
import { UI_COLOURS } from './colours.js';
import { onFontChange, uiFont, uiText } from './font-pref.js';
import { bodyPx } from './hud.js';
import { iconCanvas, THING_ICONS } from './icons.js';
import { getPref } from './prefs.js';

export type ChipKind = 'drones' | 'crew' | 'debris';

/** What live mode gives the corner HUD (live.ts): its two review actions, the counts drawn and the chips' action. */
export interface ChromeHost {
  /** "review next file": the review panel on the next file to read (next-file.ts). */
  next(): void;
  /** The count: the review panel on the body in view. */
  review(): void;
  /** What the map draws now. */
  counts(): Record<ChipKind, number>;
  /** A chip: the first one's panel (a drone's, the captain's or the first seat's, a piece's). */
  pick(kind: ChipKind): void;
}

/** Each chip's icon and its hover and focus lines: repo totals only, never a per-person number (Rule 6). */
const CHIPS: readonly { kind: ChipKind; icon: keyof typeof THING_ICONS; say: (n: number) => [string, string] }[] = [
  { kind: 'drones', icon: 'drone', say: (n) => [`${n} agent ${n === 1 ? 'session' : 'sessions'}`, 'click one to see what it edited'] },
  { kind: 'crew', icon: 'ship', say: (n) => [`${n} crew aboard`, 'click a porthole to see what they touched'] },
  { kind: 'debris', icon: 'debris', say: (n) => [`${n} ${n === 1 ? 'piece' : 'pieces'} of debris`, 'stale branches: click one to clean it up'] },
];

/** The key list (the settings dialog's own table, LISTED_KEYS: the view's bindings and the O key), read-only. */
function keyTable(keys: readonly KeyBinding[]): HTMLTableElement {
  const t = el('table', 'keys');
  const head = el('tr');
  for (const h of ['Key', 'What it does']) {
    const th = el('th');
    th.scope = 'col';
    th.textContent = h;
    head.append(th);
  }
  t.createTHead().append(head);
  const body = el('tbody');
  for (const b of keys) {
    const tr = el('tr');
    const k = el('td');
    b.keys.forEach((name, i) => {
      if (i > 0) k.append(' or ');
      const kbd = el('kbd');
      kbd.textContent = name;
      k.append(kbd);
    });
    const does = el('td');
    does.textContent = b.does;
    tr.append(k, does);
    body.append(tr);
  }
  t.append(body);
  return t;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, id?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (id) e.id = id;
  return e;
};
const sr = (text: string): HTMLSpanElement => { const s = el('span', 'sr'); s.textContent = text; return s; };
const button = (id: string, cls?: string): HTMLButtonElement => { const b = el('button', cls, id); b.type = 'button'; return b; };

export class CornerHud {
  /** The top-left block. */
  readonly root = el('section', undefined, 'uncharted');
  private readonly count = button('review-open', 'count');
  private readonly meter = el('div', 'meter');
  private readonly cta = button('review-next', 'cta');
  private readonly chips = new Map<ChipKind, HTMLButtonElement>();
  private readonly keys = button('keys-toggle', 'chrome-icon');
  private readonly keysPanel = el('aside', undefined, 'keys-panel');
  private fog: FogView | null = null;
  private loaded = false;
  private host: ChromeHost | null = null;
  private px = 2;
  private dpr = 1;
  /** The tour's card shows: the call to action steps back to an outline. */
  private touring = false;

  constructor(private readonly hud: HTMLElement = document.getElementById('hud')!) {
    this.root.setAttribute('aria-label', 'Uncharted: the files under cloud, and the next one to review');
    this.count.addEventListener('click', () => this.host?.review());
    this.cta.addEventListener('click', () => this.host?.next());
    this.meter.setAttribute('aria-hidden', 'true');
    this.root.append(this.count, this.meter, this.cta);
    hud.prepend(this.root); // first by Tab, and hidden with the HUD (test mode, an error)

    const counts = document.getElementById('counts');
    for (const c of CHIPS) {
      const b = button(`chip-${c.kind}`, 'chip');
      b.dataset['kind'] = c.kind;
      b.addEventListener('click', () => this.host?.pick(c.kind));
      b.hidden = true;
      this.chips.set(c.kind, b);
      counts?.append(b);
    }
    // the controllers rewrite their count lines whenever what they draw changes: the chips follow
    const lines = new MutationObserver(() => this.paintChips());
    for (const p of counts?.querySelectorAll('p') ?? []) lines.observe(p, { subtree: true, childList: true, characterData: true });

    this.keys.setAttribute('aria-controls', 'keys-panel');
    this.keys.setAttribute('aria-expanded', 'false');
    this.keys.append(sr('Keys on the map'));
    this.keys.addEventListener('click', () => (this.keysPanel.hidden ? this.openKeys() : this.closeKeys()));
    this.keysPanel.hidden = true;
    this.keysPanel.tabIndex = -1;
    this.keysPanel.setAttribute('aria-labelledby', 'keys-panel-title');
    this.keysPanel.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      this.closeKeys();
    });
    // bottom right: in the demo's badge, before its source link; in the product, a corner of its own
    const badge = document.getElementById('demo-badge');
    if (badge) badge.insertBefore(this.keys, badge.querySelector('a'));
    else { const corner = el('div', undefined, 'keys-corner'); corner.append(this.keys); hud.append(corner); }
    document.body.append(this.keysPanel);

    const tour = document.getElementById('tour');
    if (tour) {
      const follow = () => { const on = !tour.hidden; if (on !== this.touring) { this.touring = on; this.paint(); } };
      new MutationObserver(follow).observe(tour, { attributes: true, attributeFilter: ['hidden'] });
    }
    onFontChange(() => this.paint());
    this.paint();
  }

  /** The elements the docked panels keep off (drones/dock.ts `others`): this block and the chips. */
  get elements(): HTMLElement[] { return [this.root, ...this.chips.values()]; }

  wire(host: ChromeHost): void {
    this.host = host;
    this.paintChips();
  }

  /** Every fog the view applies (null: none usable, so every file counts as under cloud, Rule 1). */
  setFog(fog: FogView | null): void {
    this.fog = fog;
    this.loaded = true;
    this.paint();
  }

  /** The HUD's bitmap text scale (device px per font px), as the HUD's. */
  scale(px: number, dpr: number): void {
    this.px = px;
    this.dpr = dpr;
    this.paint();
  }

  /** The body text's scale (hud.ts bodyPx). */
  private get body(): number { return bodyPx(this.px); }

  private paint(): void {
    const { px, dpr } = this;
    // The block stops short of the top-right controls (chrome.css --hud-left): at a large text size in a narrow window the
    // number and the call to action step down a size rather than run under them or out of the block.
    const room = this.hud.hidden ? Infinity : this.hud.getBoundingClientRect().left - 48; // its margins, padding and borders
    const fits = (text: string, s: number) => ((textWidth(text) + 2) * s) / dpr + 24 <= room;
    const cta = 'review next file >';
    const body = fits(cta, this.body) ? this.body : px;
    const t = systemTally(this.fog);
    const total = this.fog ? (t?.total ?? 0) : null;
    const number = !this.loaded ? '…' : t ? `${t.fogged}/${t.total}` : '?';
    const words = !this.loaded ? 'files under cloud' : t ? 'files under cloud' : 'fog unreadable: all under cloud';
    this.count.replaceChildren(
      sr(!this.loaded ? 'Uncharted: the fog is loading. Open the review panel.'
        : t ? `Uncharted: ${t.fogged} of ${t.total} ${t.total === 1 ? 'file' : 'files'} under cloud, ${t.haze} misted, ${t.clear} clear. Open the review panel.`
        : 'Uncharted: the fog couldn\'t be read, so every file is drawn under cloud. Open the review panel.'),
      this.line('uncharted', px, UI_COLOURS.dim, 'label'),
      this.row(this.line(number, fits(number, px * 3) ? px * 3 : body, UI_COLOURS.ink, 'number'), this.line(words, px, UI_COLOURS.ink, 'words')));
    this.meter.replaceChildren(...(t && total ? [['fogged', t.fogged], ['misted', t.haze], ['clear', t.clear]] as const : [])
      .filter(([, n]) => n > 0).map(([cls, n]) => { const s = el('span', cls); s.style.flexGrow = String(n); return s; }));
    this.meter.hidden = !(t && total);
    this.root.classList.toggle('touring', this.touring);
    this.cta.replaceChildren(sr('Review next file: open the review panel on the next file to read'),
      this.touring ? this.line(cta, body, UI_COLOURS.accent) : filledText(cta, body, dpr, UI_COLOURS.space, UI_COLOURS.accent));
    paintIconButton(this.keys, CHROME_ICONS.keys, 'keys', this.body, this.body, dpr);
    const source = document.querySelector<HTMLElement>('#demo-badge a.chrome-icon');
    if (source) paintIconButton(source, CHROME_ICONS.source, 'source', this.body, this.body, dpr);
    this.paintChips();
  }

  private paintChips(): void {
    const counts = this.host?.counts();
    const { px, dpr } = this, body = this.body;
    for (const c of CHIPS) {
      const b = this.chips.get(c.kind)!;
      const n = counts?.[c.kind] ?? 0;
      b.hidden = n === 0;
      if (b.hidden) continue;
      const [what, how] = c.say(n);
      // Everything the chip's drawing depends on: a font or contrast change repaints it too (PR #440 bar-raiser).
      const key = `${n}|${px}|${dpr}|${this.touring}|${uiFont()}|${getPref('contrast')}`;
      if (b.dataset['shown'] === key) continue;
      b.dataset['shown'] = key;
      b.replaceChildren(sr(`${what}: open the first one's panel`), iconCanvas(THING_ICONS[c.icon], px / dpr, dpr), this.line(String(n), body, UI_COLOURS.ink), tip([what, how], body, dpr));
    }
  }

  private line(text: string, px: number, colour: string, cls?: string): HTMLElement {
    const c = uiText(text, px, this.dpr, colour);
    if (cls) c.classList.add(cls);
    return c;
  }

  private row(...parts: HTMLElement[]): HTMLElement {
    const r = el('span', 'row');
    r.append(...parts);
    return r;
  }

  private openKeys(): void {
    if (this.keysPanel.childElementCount === 0) {
      const top = el('div', 'top');
      const title = el('h2', undefined, 'keys-panel-title');
      title.textContent = 'Keys on the map';
      const close = button('keys-close');
      close.textContent = 'Close';
      close.addEventListener('click', () => this.closeKeys());
      top.append(title, close);
      const note = el('p', 'hint');
      note.textContent = 'While the map has keyboard focus. Click it, or Tab to it, first.';
      this.keysPanel.append(top, note, keyTable(LISTED_KEYS));
    }
    this.keysPanel.hidden = false;
    this.keys.setAttribute('aria-expanded', 'true');
    document.getElementById('keys-close')?.focus({ preventScroll: true });
  }

  private closeKeys(): void {
    if (this.keysPanel.hidden) return;
    const inside = this.keysPanel.contains(document.activeElement);
    this.keysPanel.hidden = true;
    this.keys.setAttribute('aria-expanded', 'false');
    if (inside) this.keys.focus({ preventScroll: true });
  }
}

