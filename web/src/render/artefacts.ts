// Planet artefacts on the GPU (art-direction §9): each planet's sector uniforms, shared by its surface material, and
// the tick and frame size every planet shares, set once a draw by the scene. The GLSL is artefacts-glsl.ts, the
// placement and maths model/artefacts.ts.
import * as THREE from 'three';
import { artefactClamp, artefactTick, MAX_ART, planetSectors } from '../model/artefacts.js';
import { frameWidth } from '../model/pixels.js';
import type { PlanetModel } from '../model/system.js';

/** Every planet's: the loop-locked glitch tick and the internal target's size (render/scene.ts pose). */
export const ART_SHARED = {
  uArtTick: { value: 0 },
  uArtView: { value: new THREE.Vector2(1, 1) },
};

/** This draw's tick and frame size: held at tick 0 when `still` (reduced motion, no flashes), so nothing re-rolls. */
export function poseArtefacts(frame: number, pixelHeight: number, still: boolean): void {
  ART_SHARED.uArtTick.value = artefactTick(frame, still);
  ART_SHARED.uArtView.value.set(frameWidth(pixelHeight), pixelHeight);
}

/** One planet's sectors, seeded from its own seed, and the uniforms its surface reads. */
export class PlanetArtefacts {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly count: number;
  private readonly sizes: number[];

  constructor(model: Pick<PlanetModel, 'seed' | 'radius'>) {
    const sectors = planetSectors(model);
    this.count = sectors.length;
    this.sizes = sectors.map((s) => s.size);
    const sec = Array.from({ length: MAX_ART }, (_, i) => { const s = sectors[i]; return s ? new THREE.Vector4(s.dir[0], s.dir[1], s.dir[2], s.size) : new THREE.Vector4(); });
    this.uniforms = { ...ART_SHARED, uArtN: { value: 0 }, uArtSec: { value: sec }, uArtRadiusPx: { value: 0 } };
  }

  /**
   * Each frame: on or off (the pref; test mode keeps it off), and the planet's radius on screen. A disc too small to
   * hold any of its sectors draws none: uArtN 0, so the shader returns at once (a planet with no sector costs nothing).
   */
  set(on: boolean, radiusPx: number): void {
    const viewH = ART_SHARED.uArtView.value.y;
    const fits = on && this.sizes.some((size) => artefactClamp(radiusPx, size, viewH) !== null);
    this.uniforms['uArtN']!.value = fits ? this.count : 0;
    this.uniforms['uArtRadiusPx']!.value = radiusPx;
  }
}
