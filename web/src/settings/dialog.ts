// The accessibility settings dialog (docs/features/accessibility-settings.md S1–S9): a WAI-ARIA modal dialog,
// docked to the right under the HUD so the map stays in view beside it, opened from the HUD's gear, the O key on
// the map, or the demo title card's link. Every change applies at once (the prefs store saves it and sets the page
// attributes; live mode follows the motion keys) and nothing waits for a Close. Esc or Close shuts it and focus
// goes back to what opened it. Native controls in DOM text, palette colours only (settings.css). Text only ever
// goes in through textContent.
import { textCanvas } from '../labels/overlay.js';
import { UI_COLOURS } from '../ui/colours.js';
import { byId } from '../ui/dom.js';
import { FONT_NAMES, FONTS, onFontChange, uiFont, type UiFont } from '../ui/font-pref.js';
import { VIEW_KEYS, type KeyBinding } from '../ui/input.js';
import { setPref, subscribe } from '../ui/prefs.js';
import {
  contrast, noFlashes, pauseAnimation, reduceMotion, spacing, SPACINGS, textPx, textSize, TEXT_SIZES, type Spacing, type TextSize,
} from './a11y.js';

/** The key on the map that opens the dialog (S2): no other key of the view, the tour or the panels uses it. */
export const SETTINGS_KEY: KeyBinding & { value: string } = { value: 'o', keys: ['O'], does: 'open these accessibility settings' };
/** Every key the list shows (S9): the view's own table, then this dialog's. */
export const LISTED_KEYS: readonly KeyBinding[] = [...VIEW_KEYS, SETTINGS_KEY];

const REDUCE = '(prefers-reduced-motion: reduce)';
const SIZE_NAMES: Readonly<Record<TextSize, string>> = { 100: '100%', 150: '150%', 200: '200%' };
/** The font option's bitmap name, in CSS px per font px: the dialog's own text is 12 px, the bitmap 6 rows of 2. */
const FACE_PX = 2;
const SPACING_NAMES: Readonly<Record<Spacing, string>> = { normal: 'normal', wide: 'wide' };
const KEPT_NOT = 'for this page only: this browser didn\'t let it be remembered';

let ids = 0;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** A hint under a control, which names it in full for assistive tech too (aria-describedby). */
function hint(text: string): HTMLParagraphElement {
  const p = el('p', 'hint', text);
  p.id = `settings-hint-${++ids}`;
  return p;
}

/** One radio group as a fieldset; returns the inputs in `values` order. Each option's name is `label`'s, in a span. */
function radios<T extends string>(box: HTMLElement, title: string, name: string, values: readonly T[], label: (v: T) => string, about?: string): HTMLInputElement[] {
  const set = el('fieldset');
  set.append(el('legend', undefined, title));
  const row = el('div', 'choices');
  const inputs = values.map((v) => {
    const l = el('label');
    const i = el('input');
    i.type = 'radio';
    i.name = name;
    i.value = String(v);
    l.append(i, el('span', 'name', label(v)));
    row.append(l);
    return i;
  });
  set.append(row);
  if (about) {
    const h = hint(about);
    set.setAttribute('aria-describedby', h.id);
    set.append(h);
  }
  box.append(set);
  return inputs;
}

/** One checkbox with its hint. */
function checkbox(box: HTMLElement, label: string, about: string): HTMLInputElement {
  const l = el('label', 'check');
  const i = el('input');
  i.type = 'checkbox';
  const h = hint(about);
  i.setAttribute('aria-describedby', h.id);
  l.append(i, el('span', undefined, label));
  box.append(l, h);
  return i;
}

/** The keyboard list (S9), generated from the bindings themselves: read-only, no remapping. */
function keyList(keys: readonly KeyBinding[]): HTMLTableElement {
  const t = el('table', 'keys');
  const head = el('tr');
  for (const h of ['Key', 'What it does']) {
    const th = el('th', undefined, h);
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
      if (i > 0) k.append(' or ');
      k.append(el('kbd', undefined, name));
    });
    tr.append(k, el('td', undefined, b.does));
    body.append(tr);
  }
  t.append(body);
  return t;
}

/** What can take the keyboard in the dialog, in Tab order: a radio group is one stop, its checked radio. */
function tabStops(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, input')].filter((e) => {
    if (e instanceof HTMLInputElement && e.type === 'radio' && !e.checked) return false;
    return !(e as HTMLButtonElement | HTMLInputElement).disabled && e.getClientRects().length > 0;
  });
}

export class SettingsDialog {
  private readonly root = byId<HTMLDialogElement>('settings');
  private readonly status = el('p', 'sr');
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
    root.setAttribute('aria-labelledby', 'settings-title');
    const top = el('div', 'top');
    const title = el('h2', undefined, 'Accessibility settings');
    title.id = 'settings-title';
    const close = el('button', undefined, 'Close');
    close.type = 'button';
    close.addEventListener('click', () => this.close());
    top.append(title, close);
    const lede = el('p', 'note', 'Each change shows at once, on the map beside this, and is remembered in this browser.');
    const body = el('div', 'body');

    this.fonts = radios(body, 'Font', 'settings-font', FONTS, (v) => FONT_NAMES[v],
      'OpenDyslexic or plain is easier for some readers to read. Each is shown in its own face. Diffs and commands stay monospace, and planet names on the map stay in the pixel font.');
    for (const i of this.fonts) i.nextElementSibling?.classList.add('face', i.value);
    this.sizes = radios(body, 'Text size', 'settings-size', TEXT_SIZES, (v) => SIZE_NAMES[v],
      'All text in the panels and controls. The pixel font grows in whole pixels, so it stays sharp. Planet names on the map keep their size.');
    this.spacings = radios(body, 'Spacing', 'settings-spacing', SPACINGS, (v) => SPACING_NAMES[v],
      'Wide adds space between letters, words and lines of text, which some readers find easier. The pixel font keeps its own spacing; diffs and commands keep theirs, so their columns line up.');
    const look = el('fieldset');
    look.append(el('legend', undefined, 'Contrast'));
    this.highContrast = checkbox(look, 'High-contrast panels and controls',
      'Brighter secondary text, solid 2 px borders and bold focus outlines. The map keeps its own colours.');
    const motion = el('fieldset');
    motion.append(el('legend', undefined, 'Motion'));
    this.reduce = checkbox(motion, 'Reduce motion',
      'Holds every layer still and cuts the camera to where it\'s going instead of gliding. It follows this system\'s setting until you change it here.');
    this.pause = checkbox(motion, 'Pause all animation',
      'Holds the orbits, spin, drones and debris still. The camera still glides.');
    this.calm = checkbox(motion, 'No flashes',
      'Fog and debris changes appear at once, with no fog front, flash or sweep. Everything else keeps moving.');
    body.append(look, motion);

    const keys = el('section', 'keys');
    const keysTitle = el('h3', undefined, 'Keys on the map');
    keysTitle.id = 'settings-keys-title';
    keys.setAttribute('aria-labelledby', keysTitle.id);
    keys.append(keysTitle, el('p', 'hint', 'While the map has keyboard focus. Click it, or Tab to it, first.'), keyList(LISTED_KEYS));
    body.append(keys);

    const reset = el('button', 'reset', 'Reset to defaults');
    reset.type = 'button';
    reset.addEventListener('click', () => this.reset());
    const actions = el('div', 'actions');
    actions.append(reset);
    this.status.setAttribute('role', 'status');
    root.replaceChildren(top, lede, body, actions, this.status);

    this.wire();
    this.paintFace();
    onFontChange(() => this.paintFace()); // the pixel option's bitmap follows the text size
    addEventListener('resize', () => this.paintFace()); // and the device pixel ratio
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
    this.sync();
    this.root.showModal();
    (tabStops(this.root).find((e) => e.closest('fieldset')) ?? tabStops(this.root)[0])?.focus({ preventScroll: true });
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

  /** Each control sets its key at once (S3); a write the browser refused is said once, and still applies to this page. */
  private wire(): void {
    const saved = (kept: boolean, what: string) => { this.status.textContent = kept ? '' : `${what} ${KEPT_NOT}`; };
    for (const i of this.fonts) i.addEventListener('change', () => { if (i.checked) saved(setPref('font', i.value as UiFont), `the font ${FONT_NAMES[i.value as UiFont]}`); });
    for (const i of this.sizes) i.addEventListener('change', () => { if (i.checked) saved(textSize.set(i.value as TextSize), `text size ${i.value}%`); });
    for (const i of this.spacings) i.addEventListener('change', () => { if (i.checked) saved(spacing.set(i.value as Spacing), `${i.value} spacing`); });
    this.highContrast.addEventListener('change', () => saved(contrast.set(this.highContrast.checked ? 'high' : 'normal'), 'high contrast'));
    this.reduce.addEventListener('change', () => saved(reduceMotion.set(this.reduce.checked), 'reduce motion'));
    this.pause.addEventListener('change', () => saved(pauseAnimation.set(this.pause.checked), 'pause all animation'));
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
  }

  /** Every setting back to its default (reduce motion follows the system again), shown at once. */
  private reset(): void {
    const kept = [setPref('font', 'pixel'), textSize.set('100'), spacing.set('normal'), contrast.set('normal'), reduceMotion.set(null), pauseAnimation.set(false), noFlashes.set(false)];
    this.sync();
    this.status.textContent = kept.every(Boolean) ? 'every setting is back to its default' : `the defaults are back ${KEPT_NOT}`;
  }

  /**
   * The pixel option's name in the bitmap font itself (S4: each option in its own face, whatever the font now), at
   * the text size, its words kept for assistive tech; the reading fonts' names are their own text (settings.css).
   */
  private paintFace(): void {
    const name = this.fonts[0]?.nextElementSibling;
    if (!(name instanceof HTMLElement)) return;
    const dpr = devicePixelRatio || 1;
    name.querySelector(':scope > canvas')?.remove();
    if (!name.querySelector(':scope > .sr')) {
      const sr = el('span', 'sr', name.textContent ?? '');
      name.replaceChildren(sr);
    }
    name.prepend(textCanvas(FONT_NAMES.pixel, textPx(Math.max(1, Math.round(FACE_PX * dpr))), dpr, UI_COLOURS.ink));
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

  /** Focus goes back to what opened the dialog, if it can still take it, else to the map. */
  private closed(): void {
    this.status.textContent = '';
    const back = this.opener;
    this.opener = null;
    if (back?.isConnected && back.getClientRects().length > 0 && !back.closest('[inert]')) back.focus({ preventScroll: true });
    else byId('view').focus({ preventScroll: true });
  }
}
