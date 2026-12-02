// HUD controls and messages. Native inputs (keyboard and screen-reader friendly) whose visible text
// is the bitmap font at native resolution, or the reader's reading font (font-pref.ts); their accessible
// names are plain DOM text. Messages are set with textContent only, never parsed as HTML.
import { textCanvas } from '../labels/overlay.js';
import { PIXEL_HEIGHT } from '../model/pixels.js';
import { UI_COLOURS } from './colours.js';
import { byId as $ } from './dom.js';
import { onFontChange, readingFont, uiText } from './font-pref.js';

/**
 * Replaces an element's visible text (keeps any screen-reader-only children): the bitmap font, or real text in a
 * reading font. An `.sr` child saying the same words is hidden in a reading font, whose visible words then name
 * the control themselves, so they are said and present once.
 */
function setBitmap(host: HTMLElement, text: string, px: number, dpr: number): void {
  host.querySelector(':scope > .bitmap')?.remove();
  const sr = host.querySelector<HTMLElement>(':scope > .sr');
  const spoken = readingFont() && sr?.textContent === text;
  if (sr) sr.hidden = spoken;
  const c = uiText(text, px, dpr, UI_COLOURS.ink, spoken);
  c.classList.add('bitmap');
  host.prepend(c);
}

export class Hud {
  private readonly hud = $<HTMLDivElement>('hud');
  private readonly counts = $<HTMLDivElement>('counts');
  private readonly pixel = $<HTMLInputElement>('pixel');
  private readonly motion = $<HTMLInputElement>('motion');
  private readonly pixelLabel = $<HTMLLabelElement>('pixel-control');
  private readonly motionLabel = $<HTMLLabelElement>('motion-control');
  private readonly status = $<HTMLParagraphElement>('status');
  private readonly summaryBox = $<HTMLParagraphElement>('summary');
  private readonly errorBox = $<HTMLDivElement>('error');
  /** The error shown, drawn again in a new font. */
  private shownError: { title: string; detail: readonly string[] } | null = null;
  private px = 2;
  private dpr = 1;
  /** Keeps `--hud-bottom` at the HUD's bottom edge while it's shown (show()). */
  private watch: ResizeObserver | null = null;
  /** The internal-resolution slider moved (120..480). */
  onPixelHeight: (h: number) => void = () => {};
  /** The in-app reduced-motion toggle changed. */
  onReducedMotion: (on: boolean) => void = () => {};

  constructor() {
    this.pixel.min = String(PIXEL_HEIGHT.min);
    this.pixel.max = String(PIXEL_HEIGHT.max);
    this.pixel.value = String(PIXEL_HEIGHT.default);
    this.pixel.addEventListener('input', () => { this.onPixelHeight(Number(this.pixel.value)); this.paint(); });
    this.motion.addEventListener('change', () => this.onReducedMotion(this.motion.checked));
    onFontChange(() => {
      this.paint();
      if (this.shownError) this.error(this.shownError.title, this.shownError.detail);
    });
  }

  /**
   * Shows the controls (live mode only; test mode has no HUD), and from then on keeps the page's `--hud-bottom`
   * at the HUD's bottom edge (bottom()): the review panel opens under it (style.css #panel), so it never covers
   * a control or a count line, however tall the text scale or the counts make them (#250, #222).
   */
  show(): void {
    this.hud.hidden = false;
    if (this.watch) return;
    const publish = () => document.documentElement.style.setProperty('--hud-bottom', `${Math.ceil(this.bottom())}px`);
    this.watch = new ResizeObserver(publish);
    this.watch.observe(this.hud);
    this.watch.observe(this.counts); // fixed at the top centre, outside the controls' box; its lines come and go with the data
    publish();
  }

  /** The HUD's bottom edge in the window, CSS px: the lower of its controls (top right) and its count lines (top centre); 0 while hidden. */
  bottom(): number {
    if (this.hud.hidden) return 0;
    return Math.max(0, ...[this.hud, this.counts].map((e) => { const r = e.getBoundingClientRect(); return r.height > 0 ? r.bottom : 0; }));
  }

  setReducedMotion(on: boolean): void { this.motion.checked = on; }

  /** Redraws the bitmap text at the label scale (device px per font px). */
  scale(px: number, dpr: number): void {
    this.px = px;
    this.dpr = dpr;
    this.paint();
  }

  private paint(): void {
    setBitmap(this.pixelLabel, `pixels ${this.pixel.value}`, this.px, this.dpr);
    setBitmap(this.motionLabel, 'reduce motion', this.px, this.dpr);
  }

  /** The canvas's text equivalent (its aria-describedby): what the labels and info panel show. */
  summary(text: string): void { this.summaryBox.textContent = text; }

  /** Polite screen-reader announcement (focus changes, live-update state). */
  announce(text: string): void { this.status.textContent = text; }

  /** A readable error in place of the view (AC9), as bitmap text plus a DOM copy for assistive tech, or in a reading font as its own text. */
  error(title: string, detail: readonly string[]): void {
    this.shownError = { title, detail };
    const box = this.errorBox;
    box.replaceChildren();
    if (readingFont()) {
      [title, ...detail].forEach((line, i) => {
        const t = uiText(line, this.px, this.dpr, i === 0 ? UI_COLOURS.ink : UI_COLOURS.dim, true);
        t.classList.add('line');
        box.append(t);
      });
      box.hidden = false;
      return;
    }
    const sr = document.createElement('p');
    sr.className = 'sr';
    sr.textContent = [title, ...detail].join(' ');
    box.append(sr);
    [title, ...detail].forEach((line, i) => {
      const c = textCanvas(line, this.px, this.dpr, i === 0 ? UI_COLOURS.ink : UI_COLOURS.dim);
      c.classList.add('line');
      box.append(c);
    });
    box.hidden = false;
  }

  clearError(): void { this.shownError = null; this.errorBox.hidden = true; this.errorBox.replaceChildren(); }
}
