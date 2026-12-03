// The file highlight's GLSL (file-highlight): opening a file lights its own area of its planet (its territory,
// model/highlight.ts) in one flat band of starlight (world.stars[1], the lavender, which no planet, cloud or ground
// colour is near, so the area's whole outline reads over cream cloud, ice and dark ground alike), never depth-faded:
// a HUD mark, as the constellations are (art-direction §6 "Constellations"), over everything its planet draws
// there: the ground, the cloud shadows, and, as an x-ray, the clouds (the fog's cream weather, its mist and teal,
// the seeded weather) and the haze shell, which find the ground behind them along the view ray. Its continent's other files' ground is drawn one light band lighter, as
// context (a step of its own ramp; the clouds over it stay). Constant: nothing here moves, so reduced motion,
// "pause all animation" and "no flashes" have nothing to freeze. With uHiOn 0 every shader draws exactly as before.
//
// This module is the GLSL only (no three.js), so shaders.ts can splice it in; render/highlight.ts holds the
// uniforms and the cell texture.

/** For every planet material: the nearest cell's mark, the context's band and the lit file's colour. */
export const HIGHLIGHT = /* glsl */ `
  uniform int uHiOn;                // 0: no file lit on this planet
  uniform highp sampler2D uHiCells; // cells x 1 RGBA float: the cell's centre (the surface's own frame), its mark (0 none, 1 context, 2 the file, 3 the hover)
  uniform int uHiN;                 // grid cells
  uniform int uHiWin;               // search window, cells either side of p's latitude index (the fog's, model/territory.ts searchWindow)
  uniform vec3 uHiStar;             // world.stars[1]: the lit file's colour
  uniform vec3 uHiHover;            // world.stars[2]: the hover preview's (fu-territory), the same starlight a band lighter
  uniform vec4 uHiCap;              // a cap holding every point whose nearest cell is marked: unit centre, cos of its radius (model/highlight.ts highlightCap)
  // The mark of the cell nearest p (unit sphere, the surface's own frame), found as the fog finds its cells; 0 with nothing lit here.
  int hiMark(vec3 p) {
    if (uHiOn == 0 || dot(p, uHiCap.xyz) < uHiCap.w) return 0; // outside the cap nothing is marked: skip the search (perf)
    int i0 = uHiN <= 1 ? 0 : int(floor((1.0 - p.y) * 0.5 * float(uHiN - 1) + 0.5));
    float best = -2.0;
    int mark = 0;
    for (int i = max(0, i0 - uHiWin); i <= min(uHiN - 1, i0 + uHiWin); i++) {
      vec4 t = texelFetch(uHiCells, ivec2(i, 0), 0);
      float d = dot(p, t.xyz);
      if (d > best) { best = d; mark = int(t.w + 0.5); }
    }
    return mark;
  }
  // The context's ground is one light band lighter: the next step of its own ramp (surface() clamps at the top step).
  int hiBand(int mark, int b) { return mark == 1 ? min(b + 1, 4) : b; }
  // The lit file's area (mark 2) or the hovered territory (mark 3), whatever lies over it: one flat starlight band.
  vec4 hiFile(int mark) { return vec4(mark == 3 ? uHiHover : uHiStar, 1.0); }
`;

/**
 * For the clouds and the haze shell, after HIGHLIGHT and FOG_HAZE (uFogToSurface, world → the
 * surface's own frame, where the planet is the unit sphere): the mark of the ground behind posW along the view
 * ray, 0 when the ray misses the planet.
 */
export const HIGHLIGHT_SKY = /* glsl */ `
  uniform vec3 uHiEye; // the eye in the surface's own frame, once a frame (render/highlight.ts pose)
  int hiBehind(vec3 posW) {
    if (uHiOn == 0) return 0;
    vec3 e = uHiEye, d = normalize((uFogToSurface * vec4(posW, 1.0)).xyz - e);
    float b = dot(e, d), disc = b * b - (dot(e, e) - 1.0);
    if (disc < 0.0 || b >= 0.0) return 0;
    return hiMark(normalize(e + d * (-b - sqrt(disc))));
  }
`;
