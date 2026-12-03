// visual-proof: what a take's server serves that moves the view's Home (the crew aboard the ship, the debris
// round its planets), read by each build's own readers, and the scripted drones a scene places from it. The
// run's preflight and every take go through these, so the preflight never picks drones from a Home its takes
// don't see (Qodo efca26c0, #374). A build's readers are its own code: the run calls them only under the
// sandbox, through `main.js served` (main.ts) or a take.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Stop } from './rules.js';
import type { Scene, SceneData, ScenePart, Served } from './scene.js';

type CrewModule = typeof import('../../../../src/state/crew.js');
type DebrisModule = typeof import('../../../../src/state/debris.js');
export interface Readers { crew: Pick<CrewModule, 'readCrew' | 'readCrewDetail'> | null; debris: Pick<DebrisModule, 'readDebrisView' | 'readDebrisDetail'> | null }

/** A build's own crew (#207) and debris (R13) readers, from its dist/; null for one the build doesn't have (its server answers 501). */
export async function readersOf(build: string): Promise<Readers> {
  const load = async <T>(rel: string): Promise<T | null> => {
    const file = join(build, 'dist', rel);
    return existsSync(file) ? (await import(pathToFileURL(file).href)) as T : null;
  };
  return { crew: await load<CrewModule>('state/crew.js'), debris: await load<DebrisModule>('state/debris.js') };
}

/** What a server with these readers serves that moves Home, read as it reads it: null for a route it lacks, or a read that fails. */
export async function readServed(r: Readers, repo: string): Promise<Served> {
  return {
    crew: r.crew ? await r.crew.readCrew(repo).catch(() => null) : null,
    debris: r.debris ? await r.debris.readDebrisView(repo).catch(() => null) : null,
  };
}

/**
 * One part's scripted drones over `data`, what its build serves included; undefined for a part with none. A
 * selector that throws (no drone where the scene needs one, from that Home) stops the scene as unreachable.
 */
export function partDrones(scene: Scene, part: ScenePart, data: SceneData, side?: string): ReturnType<NonNullable<Scene['drones']>> | undefined {
  try {
    return (part.drones ?? scene.drones)?.(data);
  } catch (e) {
    throw new Stop('scene-unreachable', `scene ${scene.name}${part.name ? ` ${part.name}` : ''} drones${side ? ` (the ${side} build)` : ''}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/**
 * The run's preflight (Qodo efca26c0, #374): every part's drones over each build's own served crew and debris,
 * as that build's takes will place them (take.ts reads `served` with the same readServed), so a drone the takes
 * reach is never refused, nor one they can't passed. Returns the most sessions any part scripts.
 */
export function preflightDrones(scene: Scene, parts: readonly ScenePart[], data: Omit<SceneData, 'served'>, served: Readonly<Record<string, Served>>): number {
  let most = 0;
  for (const [side, s] of Object.entries(served)) {
    for (const part of parts) most = Math.max(most, partDrones(scene, part, { ...data, served: s }, side)?.view.sessions.length ?? 0);
  }
  return most;
}
