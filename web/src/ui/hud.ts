// HUD controls and messages. Native inputs (keyboard and screen-reader friendly) whose visible text
// is the bitmap font at native resolution, or the reader's reading font (font-pref.ts); their accessible
// names are plain DOM text. Messages are set with textContent only, never parsed as HTML.
import { textCanvas } from '../labels/overlay.js';
import { paintGear } from '../settings/gear.js';
import { liveStatus } from '../settings/reader.js';
import { CHROME_ICONS, paintIconButton, tip } from './chrome-icons.js';
import { UI_COLOURS } from './colours.js';
import { byId as $ } from './dom.js';
import { onFontChange, readingFont, uiText } from './font-pref.js';
import { cardTop } from './card-width.js';
import { CARD_WIDTH_MIN, getPref, subscribe } from './prefs.js';

/** The HUD's body text and icons (map chrome C): half again its label scale, in whole device px (at least 16 px type at the default size). */
export const bodyPx = (px: number): number => Math.max(1, Math.round(px * 1.5));

export class Hud {
  private readonly hud = $<HTMLDivElement>('hud');
  private readonly counts = $<HTMLDivElement>('counts');
  /** The accessibility settings' gear (S2); the dialog opens itself from it (settings/dialog.ts). */
  private readonly gear = $<HTMLButtonElement>('settings-open');
  private readonly status = $<HTMLParagraphElement>('status');
  private readonly summaryBox = $<HTMLParagraphElement>('summary');
  private readonly errorBox = $<HTMLDivElement>('error');
  /** Map chrome C: the one help entry point, an icon beside files and the gear (the legend, with "replay the tour": ui/legend.ts). */
  private readonly help = $<HTMLButtonElement>('help-toggle');
  /** The error shown, drawn again in a new font. */
  private shownError: { title: string; detail: readonly string[] } | null = null;
  private px = 2;
  private dpr = 1;
  /** Keeps `--hud-bottom` at the HUD's bottom edge while it's shown (show()). */
  private watch: ResizeObserver | null = null;

  constructor() {
    liveStatus(this.status); // T2: announced as it changes, or kept to read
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
    let corner: HTMLElement | null = null; // the corner block (ui/corner-hud.ts), built after the HUD shows
    const publish = () => {
      if (!corner && (corner = document.getElementById('uncharted'))) this.watch?.observe(corner);
      const root = document.documentElement.style;
      // the cards docked under the HUD (review, mission, drill, chain: ui/card.css) open under the corner block too when
      // even their narrowest reaches it (a big text size in a small window), so they never cover "review next file"
      const c = corner && !corner.hidden ? corner.getBoundingClientRect() : null;
      const min = CARD_WIDTH_MIN * (Number(getPref('textSize')) / 100);
      root.setProperty('--hud-bottom', `${Math.ceil(cardTop(innerWidth, min, this.bottom(), c && c.height > 0 ? c : null))}px`);
      // map chrome C: the corner block at the top left stops short of the controls' left edge (chrome.css #uncharted)
      root.setProperty('--hud-left', `${Math.floor(this.hud.getBoundingClientRect().left)}px`);
    };
    this.watch = new ResizeObserver(publish);
    this.watch.observe(this.hud);
    this.watch.observe(this.counts); // map chrome C: the count chips, fixed at the bottom left, outside the controls' box
    addEventListener('resize', publish); // the cards' width follows the window's
    subscribe((key) => { if (key === 'textSize') publish(); }); // and the text size, which needn't resize the HUD
    publish();
  }

  /**
   * The HUD's bottom edge in the window, CSS px: its controls' at the top right (map chrome C: the count chips sit at
   * the bottom left and the corner block at the top left, both fixed outside its box); 0 while hidden.
   */
  bottom(): number {
    if (this.hud.hidden) return 0;
    const r = this.hud.getBoundingClientRect();
    return r.height > 0 ? Math.max(0, r.bottom) : 0;
  }

  /** Redraws the bitmap text at the label scale (device px per font px). */
  scale(px: number, dpr: number): void {
    this.px = px;
    this.dpr = dpr;
    this.paint();
  }

  private paint(): void {
    paintGear(this.gear, bodyPx(this.px), this.dpr);
    this.paintIcons();
  }

  /** Map chrome C: the gear's hover and focus label, and the help icon with its own, at the body text's scale. */
  private paintIcons(): void {
    const px = bodyPx(this.px);
    this.gear.querySelector(':scope > .tip')?.remove();
    this.gear.append(tip(['settings'], px, this.dpr));
    paintIconButton(this.help, CHROME_ICONS.help, 'help', px, px, this.dpr);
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
