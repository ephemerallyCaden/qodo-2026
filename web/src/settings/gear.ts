// The HUD's accessibility-settings gear (S2): a hand-drawn pixel icon at the HUD's bitmap scale (device px per
// font px), outside the pixel pass like the HUD's bitmap text, in the ink colour. It's a picture, not text, so it
// stays the same in every font. Its button is named in DOM text (an `.sr` span).
import { UI_COLOURS } from '../ui/colours.js';

/** 11×11 icon pixels, `#` lit. */
const GEAR: readonly string[] = [
  '....###....',
  '.#..###..#.',
  '..#######..',
  '..##...##..',
  '###.....###',
  '###.....###',
  '###.....###',
  '..##...##..',
  '..#######..',
  '.#..###..#.',
  '....###....',
];

/** The gear on a canvas: `px` device px per icon pixel, laid out at `dpr`. */
export function gearCanvas(px: number, dpr: number): HTMLCanvasElement {
  const n = GEAR.length;
  const c = document.createElement('canvas');
  c.width = c.height = n * px;
  c.style.width = c.style.height = `${(n * px) / dpr}px`;
  const g = c.getContext('2d');
  if (!g) return c;
  g.fillStyle = UI_COLOURS.ink;
  GEAR.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') g.fillRect(x * px, y * px, px, px);
  });
  return c;
}

/** Draws the gear into its button (again on every HUD rescale), keeping the button's DOM name. */
export function paintGear(button: HTMLElement, px: number, dpr: number): void {
  button.querySelector(':scope > canvas.icon')?.remove();
  const c = gearCanvas(px, dpr);
  c.classList.add('icon'); // a picture, not bitmap text: it isn't swapped for a reading font
  c.setAttribute('aria-hidden', 'true');
  button.prepend(c);
}
