// Which file a planet's "Start mission" quizzes on (#203 AC1): the top of the body's "start here" order
// (#210, U12) once the fog carries it, else its foggiest drawn file: fogged before misted, then by path.
// A clear file is never picked (there is nothing left to chart). Pure: the one entry point the panel's
// button, the daily mission (#205) and the tests share.
import type { FogView } from '../../../src/core/contract/fog.js';
import { byCodepoint } from '../../../src/core/canonical-json.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import type { SystemModel } from '../model/system.js';

export interface MissionFile { fileId: FileId; path: string }

/** The "start here" list as the fog view carries it (#210), when it does. */
type WithStart = FogView & { mastery?: { star: { start: readonly MissionFile[] }; planets: readonly { start: readonly MissionFile[] }[] } };

/**
 * The file to start a mission on for planet `home` (null: the star's moonlets), or null when every file
 * there is clear, unknown to the fog or has no path. `paths` maps a file id to its repo path (the directory
 * view's source, GET /api/snapshot).
 */
export function missionFile(model: SystemModel, fog: FogView | null, home: string | null, paths: ReadonlyMap<FileId, string>): MissionFile | null {
  if (!fog) return null;
  const m = (fog as WithStart).mastery;
  if (m) {
    const i = home === null ? -1 : fog.planets.findIndex((p) => p.dirId === home);
    const start = home === null ? m.star.start : i < 0 ? [] : m.planets[i]?.start ?? [];
    if (start[0]) return { fileId: start[0].fileId, path: start[0].path };
  }
  const planet = home === null ? null : model.planets.find((p) => p.dirId === home);
  if (home !== null && !planet) return null;
  const ids = (planet ? [...planet.surface.settlements.map((s) => s.fileId), ...planet.moons.map((x) => x.fileId)] : model.star.moonlets.map((x) => x.fileId)) as FileId[];
  const state = new Map(fog.files.map((f) => [f.fileId, f.state]));
  const rank = { fogged: 0, haze: 1 } as const;
  const candidates = ids.flatMap((id) => {
    const s = state.get(id);
    const path = paths.get(id);
    return s && s !== 'clear' && path !== undefined ? [{ fileId: id, path, r: rank[s] }] : [];
  });
  candidates.sort((a, b) => a.r - b.r || byCodepoint(a.path, b.path));
  const top = candidates[0];
  return top ? { fileId: top.fileId, path: top.path } : null;
}
