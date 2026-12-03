// The file highlight on the GPU (file-highlight): each planet's cell texture and uniforms, shared by its surface,
// cloud shadows, clouds and haze (render/planet.ts). The GLSL is highlight-glsl.ts, the marks model/highlight.ts.
// Colours come only from palette.ts (AGENTS.md Rule 5): the starfield's middle step.
import * as THREE from 'three';
import { palette } from '../../../src/core/palette.js';
import type { SurfacePlan } from '../model/fog.js';
import { highlightCap, highlightMarks, WHOLE_SPHERE, withHover } from '../model/highlight.js';
import { centresOf } from '../model/territory.js';
import { color } from './materials.js';

/** The lit file's colour: the starfield's lavender, as the constellations' bead tails (art-direction §6). */
const HIGHLIGHT_COLOUR = palette.world.stars[1];
/** The hover preview's (fu-territory): the same starlight a band lighter, its brightest step. */
const HOVER_COLOUR = palette.world.stars[2];
/** Uniforms every planet's highlight shares. */
const HI_SHARED = { uHiStar: { value: color(HIGHLIGHT_COLOUR) }, uHiHover: { value: color(HOVER_COLOUR) } };

/** One planet's highlight: its cells' centres and marks, and the uniforms its materials share. */
export class PlanetHighlight {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly data: Float32Array;
  private readonly tex: THREE.DataTexture;
  private key = '';

  /** `dirs`: the continent each of the plan's files grows from, in plan order (Settlement.dirId). */
  constructor(private readonly plan: SurfacePlan, private readonly dirs: readonly string[]) {
    const n = plan.territory.cells, c = centresOf(n);
    this.data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) this.data.set([c[3 * i]!, c[3 * i + 1]!, c[3 * i + 2]!, 0], 4 * i);
    this.tex = new THREE.DataTexture(this.data, n, 1, THREE.RGBAFormat, THREE.FloatType);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; // texelFetch only; never filtered (Rule 4)
    this.tex.generateMipmaps = false;
    this.tex.needsUpdate = true;
    this.uniforms = { ...HI_SHARED, uHiOn: { value: 0 }, uHiCells: { value: this.tex }, uHiN: { value: n }, uHiWin: { value: plan.window },
      uHiCap: { value: new THREE.Vector4(...WHOLE_SPHERE) }, uHiEye: { value: new THREE.Vector3() } };
  }

  /**
   * Lights this file's area (null, or a file with no area here: nothing lit on this planet), and previews the
   * territory of `hover` (fu-territory: the one under the pointer on the focused planet; null: none).
   */
  set(fileId: string | null, hover: string | null = null): void {
    const key = `${fileId}\n${hover}`;
    if (key === this.key) return;
    this.key = key;
    const marks = withHover(this.plan, fileId === null ? null : highlightMarks(this.plan, this.dirs, fileId), hover);
    for (let i = 0; i < this.plan.territory.cells; i++) this.data[4 * i + 3] = marks ? marks[i]! : 0;
    this.tex.needsUpdate = true;
    this.uniforms['uHiOn']!.value = marks ? 1 : 0;
    (this.uniforms['uHiCap']!.value as THREE.Vector4).set(...highlightCap(this.plan.territory.cells, marks));
  }

  /**
   * Each frame (render/planet.ts update): the eye in the surface's own frame, for the clouds' and haze's ray
   * (hiBehind), once a draw instead of once a fragment. Always, since set() may turn the light on after it.
   */
  pose(toSurface: THREE.Matrix4, eye: THREE.Vector3): void {
    (this.uniforms['uHiEye']!.value as THREE.Vector3).copy(eye).applyMatrix4(toSurface);
  }

  dispose(): void { this.tex.dispose(); }
}
