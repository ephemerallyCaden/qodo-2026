// The map chrome's icon buttons (map chrome C): files, help, the keys list and the source link (the gear is
// settings/gear.ts's), hand-drawn pixel
// icons in the ink colour at whole device pixels, outside the pixel pass like the HUD's gear (settings/gear.ts). Each
// button keeps its DOM name (an `.sr` span) and shows a short label under or over it on hover or keyboard focus (a
// `.tip`, hidden from assistive tech, which hears the name). The label is the bitmap font, or the reader's font.
import { FONT_HEIGHT, rasterText } from '../labels/font.js';
import { UI_COLOURS } from './colours.js';
import { readingFont, uiText } from './font-pref.js';
import { iconCanvas, type PixelIcon } from './icons.js';

const ink = (rows: readonly string[]): PixelIcon => ({ rows, colours: { '#': UI_COLOURS.ink } });

export const CHROME_ICONS = {
  files: ink([
    '.####.......',
    '#....#......',
    '#.....######',
    '############',
    '#..........#',
    '#..........#',
    '#..........#',
    '#..........#',
    '#..........#',
    '############',
  ]),
  help: ink([
    '..######..',
    '.##....##.',
    '.##....##.',
    '......##..',
    '.....##...',
    '....##....',
    '....##....',
    '..........',
    '....##....',
    '....##....',
  ]),
  keys: ink([
    '#############',
    '#...........#',
    '#.#.#.#.#.#.#',
    '#...........#',
    '#.#.#.#.#.#.#',
    '#...........#',
    '#..#######..#',
    '#...........#',
    '#############',
  ]),
  source: ink([
    '.#.......#.',
    '.##.....##.',
    '.#########.',
    '###########',
    '##..###..##',
    '###########',
    '.#########.',
    '..#######..',
    '.##.###.##.',
    '.#..###..#.',
    '....###....',
  ]),
} as const;

/** An icon as a canvas at `px` device px per icon pixel, hidden from assistive tech. */
export function chromeIcon(icon: PixelIcon, px: number, dpr: number): HTMLCanvasElement {
  return iconCanvas(icon, px / dpr, dpr);
}

/**
 * Draws `icon` into `button` (again on every rescale) with its hover and focus label, keeping its DOM name and any
 * other children. `px` is device px per icon pixel; the label is drawn at `textPx`, the HUD's text scale.
 */
export function paintIconButton(button: HTMLElement, icon: PixelIcon, label: string, px: number, textPx: number, dpr: number): void {
  button.querySelector(':scope > canvas.icon')?.remove();
  button.querySelector(':scope > .tip')?.remove();
  button.prepend(chromeIcon(icon, px, dpr));
  button.append(tip([label], textPx, dpr));
}

/** A hover and focus label: lines of UI text, hidden from assistive tech (its control's name says it). */
export function tip(lines: readonly string[], px: number, dpr: number): HTMLElement {
  const t = document.createElement('span');
  t.className = 'tip';
  t.setAttribute('aria-hidden', 'true');
  lines.forEach((line, i) => {
    const c = uiText(line, px, dpr, i === 0 ? UI_COLOURS.ink : UI_COLOURS.accent);
    c.classList.add('line');
    t.append(c);
  });
  return t;
}

/**
 * One line of UI text on a filled backing (the one filled call to action: "review next file", the tour's "next"): the
 * bitmap font's glyphs in `fg` on `bg`, one font px of padding as the HUD's text has, or in a reading font the same
 * words as DOM text (`.filled`, whose backing style.css sets). Hidden from assistive tech: its control names itself.
 */
export function filledText(text: string, px: number, dpr: number, fg: string, bg: string): HTMLElement {
  if (readingFont()) {
    const s = uiText(text, px, dpr, fg);
    s.classList.add('filled');
    return s;
  }
  const mask = rasterText(text);
  const c = document.createElement('canvas');
  c.width = Math.max(1, (mask.w + 2) * px);
  c.height = (FONT_HEIGHT + 2) * px;
  c.style.width = `${c.width / dpr}px`;
  c.style.height = `${c.height / dpr}px`;
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  if (!g) return c;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  for (let y = 0; y < mask.h; y++) for (let x = 0; x < mask.w; x++) if (mask.bits[y * mask.w + x] === 1) g.fillRect((x + 1) * px, (y + 1) * px, px, px);
  return c;
}
