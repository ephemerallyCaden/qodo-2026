// The title's wordmark (docs/features/title-logo.md W1, W2, W6): concept E from the logo lab
// (mockups/logo-lab on feature/logo-lab, 1ec2cf9b, `conceptE` and `faviconE(16)`), the human's pick on
// 2026-12-02. B's comet-commit emblem (an icy nucleus, three commit lanes) with A's two-band cloud
// wordmark under one top-left key light, the whole mark casting the clouds' 1 px offset shadow. It's pixel
// data written out once from the lab, a letter per pixel and a palette colour per letter, never a font or
// an image file, so every reading font and text size leaves it as it is. One mark pixel is drawn as one
// internal pixel of the view (art direction §3 "Wordmark", AGENTS.md Rule 4). Pure: no DOM.
import { palette } from '../../../src/core/palette.js';
import { FONT_HEIGHT, rasterText } from '../labels/font.js';
import { frameWidth, PIXEL_HEIGHT, upscaleFactor } from '../model/pixels.js';
import { UI_COLOURS } from '../ui/colours.js';

/** A pixel mark: `px[y * w + x]` is a palette colour, or null where it's clear. */
export interface PixelMark { readonly w: number; readonly h: number; readonly px: readonly (string | null)[] }

const W = palette.world;
/**
 * Each letter's colour: the cloud's lit top (W), its cream (C) and its dark (S, the offset shadow); the nucleus's
 * ice bands (a b c d); the commit lanes' dim, mid and bright stars (r m h); space (x, the favicon's tile).
 */
const COLOURS: Readonly<Record<string, string>> = {
  W: W.cloud[3], C: W.cloud[1], S: W.cloud[0], a: W.ice[0], b: W.ice[1], c: W.ice[2], d: W.ice[4], r: W.stars[0], m: W.stars[1], h: W.stars[2], x: W.space,
};

function mark(rows: readonly string[]): PixelMark {
  const w = rows[0]!.length;
  const px = rows.flatMap((row) => {
    if (row.length !== w) throw new Error('wordmark rows differ in length');
    return [...row].map((ch) => (ch === '.' ? null : COLOURS[ch] ?? null));
  });
  return { w, h: rows.length, px };
}

/** The stacked lockup, 80×48: the emblem centred above the word. */
const STACKED = [
    '................................................................................',
    '................................................................................',
    '..................................ddcc..........................................',
    '................................dddddccb........................................',
    '...............................dddddcccba.......................................',
    '...............................dddddcccbbS......................................',
    '..............................dddddcccbbaa......................................',
    '..............................ddddccccbbaar.....................................',
    '..............................cccccccbbaaarr....................................',
    '..............................ccccccbbbaaarrr...................................',
    '...............................ccbbbbaaaaSSrrr..................................',
    '...............................bbbbbaaaaaS..rrr.................................',
    '................................aaaaaaaarr...rrrr...............................',
    '.................................SaaaaSSrrr...Srrr..............................',
    '...................................rrrS..rrhh...rrr.............................',
    '....................................rrr...hhhm...rrr............................',
    '.....................................rrr..hhmmS...rrS...........................',
    '......................................rrr..mmrr....SS...........................',
    '.......................................rrS..Srrr................................',
    '........................................rr....rrr...............................',
    '........................................rrr....rrmm.............................',
    '.........................................rrr....mmmr............................',
    '..........................................rrr...mmrrS...........................',
    '...........................................rrS...rrrr...........................',
    '............................................SS....Srrr..........................',
    '....................................................rrS.........................',
    '.....................................................SS.........................',
    '................................................................................',
    '................................................................................',
    '................................................................................',
    '................................................................................',
    '................................................................................',
    '................................................................................',
    '.........................................................................WWW....',
    '.........................................................................WWWS...',
    '.........................................................................WWWS...',
    '..WWWWWW......WWWWWWW......WWWWW.WWWWW......WWWWW.WWWWW......WWWWWWW....WWWWWW..',
    '.WWWWWWWW....WWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWW...WWWWWWS.',
    'WWWSSSSWWS..WWWSSSSSWWW..WWWSSSWWWSSSWWW..WWWSSSWWWSSSWWW..WWWSSSSSWWW...WWWSSS.',
    'WWWS....SS..WWWS....WWCS.WWWS..WWWS..WWCS.WWWS..WWWS..WWCS.WWWWWWWWWWCS..WWWS...',
    'WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWWWWWWCCCS..WWWS...',
    'WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWSSSSSSSSS..WWWS...',
    'WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WWCS...',
    'WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WCCS...',
    'WCCS...CC...WCCS....CCCS.WCCS..CCCS..CCCS.WCCS..CCCS..CCCS.WCCS....CC....CCCS...',
    '.CCCCCCCCS...CCCCCCCCCSS.CCCS..CCCS..CCCS.CCCS..CCCS..CCCS..CCCCCCCCCS....CCCCC.',
    '..CCCCCCSS....CCCCCCCSS..CCCS..CCCS..CCCS.CCCS..CCCS..CCCS...CCCCCCCSS.....CCCCS',
    '...SSSSSS......SSSSSSS....SSS...SSS...SSS..SSS...SSS...SSS....SSSSSSS.......SSSS',
  ];

/** The side-by-side lockup, 112×29: the emblem left of the word, its tail pointing down at the c. */
const SIDE = [
    '................................................................................................................',
    '................................................................................................................',
    '......ddcc......................................................................................................',
    '....dddddccb....................................................................................................',
    '...dddddcccba...................................................................................................',
    '...dddddcccbbS..................................................................................................',
    '..dddddcccbbaa..................................................................................................',
    '..ddddccccbbaar.................................................................................................',
    '..cccccccbbaaarr................................................................................................',
    '..ccccccbbbaaarrr...............................................................................................',
    '...ccbbbbaaaaSSrrr..............................................................................................',
    '...bbbbbaaaaaS..rrr.............................................................................................',
    '....aaaaaaaarr...rrrr...........................................................................................',
    '.....SaaaaSSrrr...Srrr...................................................................................WWW....',
    '.......rrrS..rrhh...rrr..................................................................................WWWS...',
    '........rrr...hhhm...rrr.................................................................................WWWS...',
    '.........rrr..hhmmS...rrS.........WWWWWW......WWWWWWW......WWWWW.WWWWW......WWWWW.WWWWW......WWWWWWW....WWWWWW..',
    '..........rrr..mmrr....SS........WWWWWWWW....WWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWWWWWW....WWWWWWWWW...WWWWWWS.',
    '...........rrS..Srrr............WWWSSSSWWS..WWWSSSSSWWW..WWWSSSWWWSSSWWW..WWWSSSWWWSSSWWW..WWWSSSSSWWW...WWWSSS.',
    '............rr....rrr...........WWWS....SS..WWWS....WWCS.WWWS..WWWS..WWCS.WWWS..WWWS..WWCS.WWWWWWWWWWCS..WWWS...',
    '............rrr....rrmm.........WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWWWWWWCCCS..WWWS...',
    '.............rrr....mmmr........WWWS........WWWS....CCCS.WWWS..WWWS..CCCS.WWWS..WWWS..CCCS.WWWSSSSSSSSS..WWWS...',
    '..............rrr...mmrrS.......WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WWCS...',
    '...............rrS...rrrr.......WWWS........WWWS....CCCS.WWWS..CCCS..CCCS.WWWS..CCCS..CCCS.WWWS..........WCCS...',
    '................SS....Srrr......WCCS...CC...WCCS....CCCS.WCCS..CCCS..CCCS.WCCS..CCCS..CCCS.WCCS....CC....CCCS...',
    '........................rrS......CCCCCCCCS...CCCCCCCCCSS.CCCS..CCCS..CCCS.CCCS..CCCS..CCCS..CCCCCCCCCS....CCCCC.',
    '.........................SS.......CCCCCCSS....CCCCCCCSS..CCCS..CCCS..CCCS.CCCS..CCCS..CCCS...CCCCCCCSS.....CCCCS',
    '...................................SSSSSS......SSSSSSS....SSS...SSS...SSS..SSS...SSS...SSS....SSSSSSS.......SSSS',
    '................................................................................................................',
  ];

/** The 16 px favicon: a smaller comet (no shadow: it fills the gaps between the lanes at this size) on a rounded space tile. */
const FAVICON_ROWS = [
    '.xxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxx',
    'xxxxddcxxxxxxxxx',
    'xxxdddcbrxxxxxxx',
    'xxdddccbarxxxxxx',
    'xxcdccbbarrxxxxx',
    'xxcccbbaarrrxxxx',
    'xxxbbbaarxrrxxxx',
    'xxxraaarrrxxxxxx',
    'xxxxrrrxrhmxxxxx',
    'xxxxxrrrxmmrxxxx',
    'xxxxxxrrxxrrrxxx',
    'xxxxxxxxxxxrrxxx',
    'xxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxx.',
  ];

export type Lockup = 'stacked' | 'side';
export const WORDMARK: Readonly<Record<Lockup, PixelMark>> = { stacked: mark(STACKED), side: mark(SIDE) };
export const FAVICON: PixelMark = mark(FAVICON_ROWS);

/**
 * The lockup for a card (W2): stacked, unless the stacked card scrolls; then side by side when it fits the
 * card's inner width (CSS px), else stacked anyway (the card scrolls either way).
 */
export function chooseLockup(o: { stackedScrolls: boolean; sideWidth: number; room: number }): Lockup {
  return o.stackedScrolls && o.sideWidth <= o.room ? 'side' : 'stacked';
}

/** The view's grid line nearest `pos` (device px from the view canvas's corner), `k` device px apart. */
export const snapToGrid = (pos: number, k: number): number => Math.round(pos / k) * k;

/**
 * The view's grid: `k` device px per internal pixel, the view canvas's top left in CSS px, and its size in
 * device px. `predictedGrid` is the title's still before the view has drawn it: the default 180 px tall
 * frame at the largest whole upscale that fits the window, centred, as PixelPass.resize and style.css put it.
 */
export interface Grid { k: number; left: number; top: number; width: number; height: number }
export function predictedGrid(cssW: number, cssH: number, dpr: number): Grid {
  const h = PIXEL_HEIGHT.default, w = frameWidth(h);
  const k = upscaleFactor(w, h, Math.floor(cssW * dpr), Math.floor(cssH * dpr));
  return { k, left: (cssW - (w * k) / dpr) / 2, top: (cssH - (h * k) / dpr) / 2, width: w * k, height: h * k };
}

/**
 * One line of the UI font as a mark, as overlay.ts bitmap() draws it: the glyphs one font pixel in from the
 * corner, on a space backing one font pixel round them (or none, `backing` null, over a fill of the host's own),
 * and a clear last row (the line height).
 */
export function textMark(text: string, colour: string, backing: string | null = UI_COLOURS.space): PixelMark {
  const m = rasterText(text);
  const w = m.w + 2, h = FONT_HEIGHT + 2;
  const px: (string | null)[] = Array.from({ length: w * h }, (_, i) => (i < w * (m.h + 1) ? backing : null));
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.bits[y * m.w + x] === 1) px[(y + 1) * w + x + 1] = colour;
  return { w, h, px };
}
