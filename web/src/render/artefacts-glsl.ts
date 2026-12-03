// Planet artefacts' GLSL (art-direction §9 "Adopted: planet artefacts"), ported from the asset viewer's ARTEFACTS_GLSL
// (feature/hype-gif mockups/asset-viewer/artefacts.js; the ASCII/cyberbrutalist concept 3, "filter" form). Corrupted
// sectors lodged in a planet's surface glitch the planet's OWN colours (Rule 5's filter rule: a cell reuses the colour
// it covers, a darker or lighter band, inverted lightness, terrain moshed in from elsewhere; never a new colour and never
// teal, so the mockup's teal sub-toggle is left out). They live in the planet surface shader, so they rotate with the
// planet and pass under the clouds; the fog's cloud, the file highlight and the hover bracket draw over them as before.
//
// Sector membership is decided per glyph cell. The cell grid is screen-aligned and anchored at the sector's projected
// centre (snapped to whole pixels), so glyphs stay crisp while they travel; the shape is squashed by how much the
// sector faces the camera, so it foreshortens and slides off the limb. Cell types, all from surface():
//   glyph   a bug glyph in the terrain's inverted lightness (edges: a band up), on a darker band
//   block   the terrain at the cell centre, flat and a band up (pixelated)
//   mosh    terrain from somewhere else on the planet
//   invert  inverted lightness, or the light bands flipped (lit terrain goes dark)
//   tear    the cell's rows slid around the axis by different amounts
// Time is a loop-locked tick (model/artefacts.ts artefactTick: ART_TICKS a surface turn, held at 0 when still); glyphs
// that would vanish into the terrain (lava's near-black crust) take inverted lightness so they stay legible. With
// uArtN 0 (the pref off, test mode, or a planet whose disc can't hold a sector) artefacts() returns c untouched.
import { ART_CELL_PX, ART_CELLS, MAX_ART } from '../model/artefacts.js';

// 5x5 glyphs ('#' = ink), from mockups/ascii-fx/glyphs.js through the asset viewer.
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  cross: ['##.##', '##.##', '..#..', '##.##', '##.##'],
  times: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  hash: ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'],
  semi: ['..#..', '.....', '..#..', '..#..', '.#...'],
  bang: ['..#..', '..#..', '..#..', '.....', '..#..'],
  lbrace: ['..##.', '..#..', '.#...', '..#..', '..##.'],
  rbrace: ['.##..', '..#..', '...#.', '..#..', '.##..'],
  star: ['#.#.#', '.###.', '#####', '.###.', '#.#.#'],
  zero: ['.###.', '#..##', '#.#.#', '##..#', '.###.'],
  one: ['..#..', '.##..', '..#..', '..#..', '.###.'],
  plus: ['..#..', '..#..', '#####', '..#..', '..#..'],
};
/** A glyph's ink as a 25-bit mask, bit (y * 5 + x), y down. */
export const glyphMask = (rows: readonly string[]): number => rows.join('').split('').reduce((m, ch, i) => (ch === '#' ? m | (1 << i) : m), 0);
const BUGS = ['cross', 'times', 'hash', 'semi', 'bang', 'lbrace', 'rbrace', 'star', 'zero', 'one'] as const;

/** After SURFACE (surface(), band(), gGlow, modelMatrix): artefacts(p, b, c), the sectors' glitch over the terrain colour c. */
export const ARTEFACTS_GLSL = /* glsl */ `
  uniform int uArtN;                // sectors drawn on this planet; 0 = off: artefacts() returns c untouched
  uniform int uArtTick;             // the loop-locked glitch tick
  uniform vec4 uArtSec[${MAX_ART}]; // xyz = centre direction (the surface's own frame), w = size in cells
  uniform vec2 uArtView;            // the internal target, px
  uniform float uArtRadiusPx;       // the planet's radius on screen, internal px
  uniform mat4 projectionMatrix;
  const float ART_CELLS_MIN = ${ART_CELLS.min.toFixed(1)}, ART_CELLS_MAX = ${ART_CELLS.max.toFixed(1)}, ART_CELL_PX = ${ART_CELL_PX.toFixed(1)};
  const int ART_BUGS[10] = int[10](${BUGS.map((n) => glyphMask(GLYPHS[n]!)).join(', ')});
  const int ART_PLUS = ${glyphMask(GLYPHS['plus']!)};
  const vec3 ART_LUMA = vec3(0.299, 0.587, 0.114); // Rec. 601 luma weights, not a colour
  float ah(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 artInvL(vec3 c) { float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); return clamp(c + (1.0 - mx - mn), 0.0, 1.0); }
  vec3 artRotY(vec3 p, float a) { float s = sin(a), k = cos(a); return vec3(k * p.x + s * p.z, p.y, -s * p.x + k * p.z); }
  bool artInk(int g, ivec2 lp) { return lp.x < 5 && lp.y < 5 && ((g >> (lp.y * 5 + lp.x)) & 1) == 1; }

  vec3 artefacts(vec3 p, int b, vec3 c) {
    if (uArtN == 0) return c; // uniform, so the derivatives below stay in uniform control flow
    vec3 dpx = dFdx(p), dpy = dFdy(p); // to find each cell's centre on the sphere
    vec3 base = c;
    vec2 fp = vec2(gl_FragCoord.x, uArtView.y - gl_FragCoord.y); // px, top-down
    float k = max(1.0, floor(uArtView.y / 180.0 + 0.5)); // base glyph pixel scale: 1 at 180p, 2 at 360p
    float radiusPx = uArtRadiusPx;
    int lo = max(b - 1, 0), hi = min(b + 1, 3);
    for (int i = 0; i < ${MAX_ART}; i++) {
      if (i >= uArtN) break;
      vec3 dir = uArtSec[i].xyz;
      if (dot(p, dir) < 0.55) continue;
      vec4 w = modelMatrix * vec4(dir, 1.0);
      vec4 clip = projectionMatrix * viewMatrix * w;
      vec2 s = vec2(clip.x / clip.w + 1.0, 1.0 - clip.y / clip.w) * 0.5 * uArtView;
      float facing = dot(normalize(mat3(modelMatrix) * dir), normalize(cameraPosition - w.xyz));
      if (facing < 0.2) continue;
      // natural half-width in base cells: ~half the disc across on big planets, a smaller share on small ones (down
      // to 0.6x below ~25 px radius), so one sector never swamps a small disc (model/artefacts.ts artefactClamp)
      float cells = uArtSec[i].w * radiusPx / (50.0 * k) * mix(0.6, 1.0, clamp((radiusPx - 25.0) / 35.0, 0.0, 1.0));
      if (radiusPx < ART_CELLS_MIN * 4.5 * k) continue; // the disc can't hold an ART_CELLS_MIN sector: too small to read
      // glyph clamp: grow the glyph pixel g (whole px) until at most ART_CELLS_MAX cells span the sector, then hold at least ART_CELLS_MIN
      float g = max(k, ceil(2.0 * cells * k / ART_CELLS_MAX - 1e-3));
      cells = max(cells * k / g, ART_CELLS_MIN * 0.5);
      float cellPx = ART_CELL_PX * g;
      float seed = float(i) * 17.3 + 3.1;
      // whole-sector row slip on a few ticks
      float slipStep = floor(float(uArtTick) / 3.0);
      vec2 rel = fp - floor(s);
      if (ah(vec2(slipStep, seed)) > 0.8) rel.x += (floor(ah(vec2(floor(rel.y / (3.0 * g)), slipStep + seed)) * 7.0) - 3.0) * g;
      ivec2 cell = ivec2(floor(rel / cellPx));
      ivec2 lp = ivec2(floor((rel - vec2(cell) * cellPx) / g));
      vec2 cc = vec2(cell) + 0.5;
      vec2 hs = vec2(cells * max(facing, 0.25), cells * 0.8);
      float e = length(cc / hs);
      float rough = ah(vec2(cell) + seed);
      if (e > 0.7 + rough * 0.55) continue;
      vec2 toCentre = cc * cellPx - rel; // px, top-down
      vec3 pc = normalize(p + dpx * toCentre.x - dpy * toCentre.y);
      // each cell re-rolls at its own rate (2..6 ticks, all dividing the ticks a turn), so the sector simmers
      float rate = 2.0 + floor(ah(vec2(cell) * 1.7 + seed) * 5.0);
      float st = floor(float(uArtTick) / rate);
      float r = ah(vec2(cell) + seed * 3.1 + st * 0.37);
      bool core = e < 0.45;
      if (r < (core ? 0.2 : 0.08)) {
        c = surface(pc, hi); // block
      } else if (r < 0.3) {
        vec3 off = vec3(ah(vec2(st, seed)), ah(vec2(seed, st)), ah(vec2(st + seed, 2.0))) - 0.5;
        c = surface(normalize(pc + off * 0.9), b); // mosh
      } else if (r < 0.46) {
        c = ah(vec2(cell) + 9.1) > 0.5 ? artInvL(base) : surface(p, 3 - b); // invert: lightness, or the light bands
      } else if (r < 0.55) {
        c = surface(artRotY(p, (ah(vec2(floor(rel.y / (2.0 * g)), st + seed)) - 0.5) * 0.6), b); // tear
      } else {
        int glyph = ART_BUGS[int(ah(vec2(cell) * 2.3 + st) * 10.0)];
        if (!core && r > 0.85) glyph = ART_PLUS;
        vec3 bg = surface(pc, core ? max(b - 2, 0) : lo);
        if (artInk(glyph, lp)) {
          vec3 fg = core ? artInvL(surface(pc, b)) : surface(pc, hi);
          // legibility: the terrain colour or its inverted lightness, whichever stands out more from the cell
          // background (lava's near-black crust takes the inverted one)
          vec3 fi = artInvL(fg);
          c = abs(dot(fi, ART_LUMA) - dot(bg, ART_LUMA)) > abs(dot(fg, ART_LUMA) - dot(bg, ART_LUMA)) ? fi : fg;
        } else c = bg; // glyph
      }
    }
    return c;
  }
`;
