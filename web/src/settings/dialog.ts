// The accessibility settings dialog (docs/features/accessibility-settings.md S1–S9; the human's mockup B, "Sidebar:
// one category per pane"): a WAI-ARIA modal dialog over the whole window, opaque, opened from the HUD's gear, the O key
// on the map, or the demo title card's link. A sidebar of tabs (a vertical tablist, arrow keys between them) picks one
// pane of controls: Reading, Motion, Controls, Screen reader, Keys. Labels only, no hints. Every change applies at
// once (the prefs store saves it and sets the page attributes; live mode follows the motion keys) and nothing waits
// for Done; Reading's preview card shows the font, size and spacing, since the dialog hides the map. Esc or Done shuts
// it and focus goes back to what opened it. Native controls in DOM text, palette colours only (settings.css). Text
// only ever goes in through textContent.
import { FONT_HEIGHT, rasterText } from '../labels/font.js';
import { UI_COLOURS } from '../ui/colours.js';
import { byId } from '../ui/dom.js';
import { FONT_NAMES, FONTS, onFontChange, readingFont, uiFont, uiText, type UiFont } from '../ui/font-pref.js';
import { VIEW_KEYS, type KeyBinding } from '../ui/input.js';
import { defaultPref, setPref, subscribe } from '../ui/prefs.js';
import {
  contrast, contrastColour, noFlashes, pauseAnimation, reduceMotion, spacing, SPACINGS, textPx, textSize, TEXT_SIZES, type Spacing, type TextSize,
} from './a11y.js';
import { checkbox, el, radios } from './controls.js';
import { PANES, SECTIONS, type PaneId, type Report } from './sections.js';

/** The key on the map that opens the dialog (S2): no other key of the view, the tour or the panels uses it. */
export const SETTINGS_KEY: KeyBinding & { value: string } = { value: 'o', keys: ['O'], does: 'open these accessibility settings' };
/** Every key the list shows (S9): the view's own table, then this dialog's. */
export const LISTED_KEYS: readonly KeyBinding[] = [...VIEW_KEYS, SETTINGS_KEY];

const REDUCE = '(prefers-reduced-motion: reduce)';
const FONT_LABELS: Readonly<Record<UiFont, string>> = { pixel: FONT_NAMES.pixel, dyslexic: FONT_NAMES.dyslexic, plain: 'Plain' };
const SIZE_NAMES: Readonly<Record<TextSize, string>> = { 100: '100%', 150: '150%', 200: '200%' };
const SPACING_NAMES: Readonly<Record<Spacing, string>> = { normal: 'Normal', wide: 'Wide' };
/** CSS px per bitmap font px at 100%: the font option's name (the labels are 22 px), the title, the pane headings, Done. */
const FACE_PX = 3, TITLE_PX = 4, HEADING_PX = 4, DONE_PX = 4;
/** The preview card's planet label, in the UI's bitmap text at the HUD's scale, and its sentence. */
const PREVIEW_PLANET = 'src/core', PREVIEW_PX = 3;
const PREVIEW_TEXT = 'The fog over a file lifts once you have read its change.';
const KEPT_NOT = 'for this page only: this browser didn\'t let it be remembered';

/**
 * One line in the bitmap font with no backing (the labels' own, labels/overlay.ts, has one in space), so it can sit
 * on a filled button: `px` device px per font px, laid out at `dpr`, in `colour` (no dim text under high contrast).
 */
function bareText(text: string, px: number, dpr: number, colour: string): HTMLCanvasElement {
  const mask = rasterText(text);
  const c = document.createElement('canvas');
  c.width = Math.max(1, mask.w * px);
  c.height = mask.h * px;
  c.style.width = `${c.width / dpr}px`;
  c.style.height = `${c.height / dpr}px`;
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  if (!g) return c;
  g.fillStyle = contrastColour(colour);
  for (let y = 0; y < mask.h; y++) for (let x = 0; x < mask.w; x++) if (mask.bits[y * mask.w + x] === 1) g.fillRect(x * px, y * px, px, px);
  return c;
}

/**
 * Words in the bitmap font at `cssPx` CSS px per font px and the reader's text size (whole device px, S5), in
 * `colour`, named in DOM text; in a reading font, the same words as real text the bitmap's height (readable-fonts R3).
 */
function pixelWords(host: HTMLElement, text: string, cssPx: number, colour: string): void {
  const dpr = devicePixelRatio || 1;
  const px = textPx(Math.max(1, Math.round(cssPx * dpr)));
  if (readingFont()) {
    host.textContent = text;
    host.style.fontSize = `${(FONT_HEIGHT * px) / dpr}px`;
    return;
  }
  host.style.fontSize = '';
  const c = bareText(text, px, dpr, colour);
  c.classList.add('bitmap');
  host.replaceChildren(el('span', 'sr', text), c);
}

/** The keyboard list (S9), generated from the bindings themselves: read-only, no remapping. */
function keyList(keys: readonly KeyBinding[]): HTMLTableElement {
  const t = el('table', 'keys');
  const head = el('tr');
  for (const h of ['Key', 'What it does']) {
    const th = el('th', 'sr', h);
    th.scope = 'col';
    head.append(th);
  }
  t.append(el('thead'));
  t.tHead!.append(head);
  const body = el('tbody');
  for (const b of keys) {
    const tr = el('tr');
    const k = el('td');
    b.keys.forEach((name, i) => {
      if (i > 0) k.append(el('span', 'sr', ' or ')); // said, not shown: the keys stand side by side
      k.append(el('kbd', undefined, name));
    });
    tr.append(k, el('td', undefined, b.does));
    body.append(tr);
  }
  t.append(body);
  return t;
}

/** What can take the keyboard in the dialog, in Tab order: a radio group is one stop, its checked radio; a tablist, its selected tab. */
function tabStops(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, input, [tabindex]')].filter((e) => {
    if (e instanceof HTMLInputElement && e.type === 'radio' && !e.checked) return false;
    return e.tabIndex >= 0 && !(e as HTMLButtonElement | HTMLInputElement).disabled && e.getClientRects().length > 0;
  });
}

interface Pane { id: PaneId; tab: HTMLButtonElement; panel: HTMLElement; rows: HTMLElement }

export class SettingsDialog {
  private readonly root = byId<HTMLDialogElement>('settings');
  private readonly status = el('p', 'sr');
  private readonly panes: Pane[];
  private readonly title = el('h2', 'title');
  private readonly done = el('button', 'done');
  private readonly preview = el('div', 'preview');
  private readonly previewPlanet = el('div', 'planet');
  private readonly fonts: HTMLInputElement[];
  private readonly sizes: HTMLInputElement[];
  private readonly spacings: HTMLInputElement[];
  private readonly highContrast: HTMLInputElement;
  private readonly reduce: HTMLInputElement;
  private readonly pause: HTMLInputElement;
  private readonly calm: HTMLInputElement;
  private readonly media = matchMedia(REDUCE);
  /** What opened the dialog, where focus goes back when it shuts. */
  private opener: HTMLElement | null = null;

  constructor() {
    const root = this.root;
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Accessibility settings');

    const side = el('div', 'side');
    const list = el('div', 'tabs');
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-orientation', 'vertical');
    list.setAttribute('aria-label', 'Settings');
    const scroller = el('div', 'panes');
    this.panes = PANES.map(({ id, name }) => {
      const tab = el('button');
      tab.type = 'button';
      tab.id = `settings-tab-${id}`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', `settings-pane-${id}`);
      tab.append(el('span', undefined, name));
      const panel = el('section', 'pane');
      panel.id = `settings-pane-${id}`;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      const heading = el('h3', 'heading');
      heading.dataset['text'] = name;
      const rows = el('div', 'rows');
      panel.append(heading, rows);
      list.append(tab);
      scroller.append(panel);
      return { id, tab, panel, rows };
    });
    side.append(this.title, list);
    const rows = (id: PaneId) => this.panes.find((p) => p.id === id)!.rows;

    const reading = rows('reading');
    this.fonts = radios(reading, 'Font', 'settings-font', FONTS, (v) => FONT_LABELS[v]);
    for (const i of this.fonts) i.nextElementSibling?.classList.add('face', i.value);
    this.sizes = radios(reading, 'Text size', 'settings-size', TEXT_SIZES, (v) => SIZE_NAMES[v]);
    this.spacings = radios(reading, 'Spacing', 'settings-spacing', SPACINGS, (v) => SPACING_NAMES[v]);
    this.highContrast = checkbox(reading, 'High contrast');
    const motion = rows('motion');
    this.reduce = checkbox(motion, 'Reduce motion');
    this.pause = checkbox(motion, 'Pause animation');
    this.calm = checkbox(motion, 'No flashes');
    for (const section of SECTIONS) rows(section.pane).append(section.build((kept, what) => this.saved(kept, what)));
    // Reading's preview: a planet label and a sentence in the font, size and spacing chosen; it says nothing the
    // controls don't, so assistive tech skips it
    this.preview.setAttribute('aria-hidden', 'true');
    this.preview.append(this.previewPlanet, el('p', 'line', PREVIEW_TEXT));
    reading.append(this.preview);
    const keys = this.panes.find((p) => p.id === 'keys')!;
    keys.rows.append(keyList(LISTED_KEYS));
    keys.panel.tabIndex = 0; // no control in it: the pane itself takes the keyboard, to scroll it

    const reset = el('button', 'reset', 'Reset');
    reset.type = 'button';
    reset.addEventListener('click', () => this.reset());
    this.done.type = 'button';
    this.done.addEventListener('click', () => this.close());
    const actions = el('div', 'actions');
    actions.append(reset, this.done);
    const main = el('div', 'main');
    main.append(scroller, actions);
    this.status.setAttribute('role', 'status');
    root.replaceChildren(side, main, this.status);

    this.select('reading');
    list.addEventListener('keydown', (e) => this.arrows(e));
    for (const p of this.panes) p.tab.addEventListener('click', () => this.select(p.id));
    this.wire();
    this.paint();
    onFontChange(() => this.paint()); // the bitmap words follow the font and the text size
    addEventListener('resize', () => this.paint()); // and the device pixel ratio
    subscribe(() => this.sync()); // a change from anywhere (a reset, another control) shows here
    root.addEventListener('keydown', (e) => this.trap(e));
    root.addEventListener('close', () => this.closed());
    this.media.addEventListener('change', () => this.sync());
    this.openFrom(byId<HTMLButtonElement>('settings-open'));
    const link = document.getElementById('demo-settings');
    if (link) this.openFrom(link);
    byId('view').addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.key !== SETTINGS_KEY.value) return;
      e.preventDefault();
      this.open(e.currentTarget as HTMLElement);
    });
  }

  get isOpen(): boolean { return this.root.open; }

  /** Opens the dialog over everything else, which goes inert until it shuts; `from` gets focus back then. */
  open(from: HTMLElement | null): void {
    if (this.root.open) return;
    this.opener = from;
    this.status.textContent = ''; // closed() may not have run yet for the last time
    this.sync();
    this.root.showModal();
    this.selected().tab.focus({ preventScroll: true });
  }

  close(): void {
    if (this.root.open) this.root.close(); // closed() runs on its close event, as after Esc
  }

  /** Clicking `trigger` opens the dialog. */
  private openFrom(trigger: HTMLElement): void {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'settings');
    trigger.addEventListener('click', (e) => { e.preventDefault(); this.open(trigger); });
  }

  private selected(): Pane { return this.panes.find((p) => p.tab.getAttribute('aria-selected') === 'true') ?? this.panes[0]!; }

  /** Shows one pane, its tab selected and the only one in the Tab order (WAI-ARIA tabs). */
  private select(id: PaneId): void {
    for (const p of this.panes) {
      const on = p.id === id;
      p.tab.setAttribute('aria-selected', String(on));
      p.tab.tabIndex = on ? 0 : -1;
      p.panel.hidden = !on;
    }
    this.root.querySelector('.panes')?.scrollTo(0, 0);
  }

  /** The tablist's keys: the arrows go to the next or previous tab, round the ends, Home and End to the first and last; each shows its pane. */
  private arrows(e: KeyboardEvent): void {
    const at = this.panes.findIndex((p) => p.tab === document.activeElement);
    if (at < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const n = this.panes.length;
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const p = this.panes[(to + n) % n]!;
    this.select(p.id);
    p.tab.focus();
  }

  /** Says a write the browser refused, once (it still applies to this page); a kept one clears what was said. */
  private saved(kept: boolean, what: string): void { this.status.textContent = kept ? '' : `${what} ${KEPT_NOT}`; }

  /** Each control sets its key at once (S3); a write the browser refused is said once, and still applies to this page. */
  private wire(): void {
    const saved: Report = (kept, what) => this.saved(kept, what);
    for (const i of this.fonts) i.addEventListener('change', () => { if (i.checked) saved(setPref('font', i.value as UiFont), `the font ${FONT_NAMES[i.value as UiFont]}`); });
    for (const i of this.sizes) i.addEventListener('change', () => { if (i.checked) saved(textSize.set(i.value as TextSize), `text size ${i.value}%`); });
    for (const i of this.spacings) i.addEventListener('change', () => { if (i.checked) saved(spacing.set(i.value as Spacing), `${i.value} spacing`); });
    this.highContrast.addEventListener('change', () => saved(contrast.set(this.highContrast.checked ? 'high' : 'normal'), 'high contrast'));
    this.reduce.addEventListener('change', () => saved(reduceMotion.set(this.reduce.checked), 'reduce motion'));
    this.pause.addEventListener('change', () => saved(pauseAnimation.set(this.pause.checked), 'pause animation'));
    this.calm.addEventListener('change', () => saved(noFlashes.set(this.calm.checked), 'no flashes'));
  }

  /** The controls show the settings in force: reduce motion is the system's while no choice was made. */
  private sync(): void {
    for (const i of this.fonts) i.checked = i.value === uiFont();
    for (const i of this.sizes) i.checked = i.value === textSize.get();
    for (const i of this.spacings) i.checked = i.value === spacing.get();
    this.highContrast.checked = contrast.get() === 'high';
    this.reduce.checked = reduceMotion.get() ?? this.media.matches;
    this.pause.checked = pauseAnimation.get();
    this.calm.checked = noFlashes.get();
    for (const section of SECTIONS) section.sync();
  }

  /** Every setting back to its default (reduce motion follows the system again), shown at once. */
  private reset(): void {
    const kept = [setPref('font', defaultPref('font')), textSize.set('100'), spacing.set('normal'), contrast.set('normal'), reduceMotion.set(null), pauseAnimation.set(false), noFlashes.set(false),
      ...SECTIONS.flatMap((section) => section.reset())];
    this.sync();
    this.status.textContent = kept.every(Boolean) ? 'every setting is back to its default' : `the defaults are back ${KEPT_NOT}`;
  }

  /**
   * The bitmap words, at the text size: the title, the pane headings and Done, real text in a reading font; the
   * pixel option's name in the bitmap font itself whatever the font (S4: each option in its own face), its words kept
   * for assistive tech (the reading fonts' names are their own text, settings.css); and the preview's planet label.
   */
  private paint(): void {
    pixelWords(this.title, 'Settings', TITLE_PX, UI_COLOURS.ink);
    for (const p of this.panes) {
      const h = p.panel.querySelector<HTMLElement>(':scope > .heading');
      if (h) pixelWords(h, h.dataset['text'] ?? '', HEADING_PX, UI_COLOURS.ink);
    }
    pixelWords(this.done, 'Done', DONE_PX, UI_COLOURS.space);
    const dpr = devicePixelRatio || 1;
    this.previewPlanet.replaceChildren(uiText(PREVIEW_PLANET, textPx(Math.max(1, Math.round(PREVIEW_PX * dpr))), dpr, UI_COLOURS.ink));
    const name = this.fonts[0]?.nextElementSibling;
    if (!(name instanceof HTMLElement)) return;
    name.querySelector(':scope > canvas')?.remove();
    if (!name.querySelector(':scope > .sr')) {
      const sr = el('span', 'sr', name.textContent ?? '');
      name.replaceChildren(sr);
    }
    name.prepend(bareText(FONT_NAMES.pixel, textPx(Math.max(1, Math.round(FACE_PX * dpr))), dpr, UI_COLOURS.ink));
  }

  /** Tab and Shift+Tab go round the dialog's own controls, never out of it. */
  private trap(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;
    const stops = tabStops(this.root);
    if (stops.length === 0) return;
    const first = stops[0]!, last = stops[stops.length - 1]!;
    const at = document.activeElement;
    if (e.shiftKey && (at === first || !this.root.contains(at))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (at === last || !this.root.contains(at))) { e.preventDefault(); first.focus(); }
  }

  /**
   * Focus goes back to what opened the dialog, if it can still take it, else to the map. The browser already gives
   * focus back as the dialog shuts; this close event comes a task later (about 46 ms on a busy page, #440 CI), so a
   * focus the reader moved on since is left where it is, and an event that lands after the dialog opened again is the
   * last time's and does nothing.
   */
  private closed(): void {
    if (this.root.open) return;
    this.status.textContent = '';
    const back = this.opener;
    this.opener = null;
    const at = document.activeElement;
    if (at && at !== document.body && !this.root.contains(at)) return;
    if (back?.isConnected && back.getClientRects().length > 0 && !back.closest('[inert]')) back.focus({ preventScroll: true });
    else byId('view').focus({ preventScroll: true });
  }
}
