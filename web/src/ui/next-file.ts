// The corner HUD's "review next file" (map chrome C): which file to read next, and on which body. Pure. The first
// fogged (unread) file of the focused planet's "start here" list (#210, `learningOrder`: heaviest first, never clear,
// never trivial), else of the same order over the whole system (every body's start list merged, so its top is the
// system's heaviest), else the first fogged file by file id that the map draws on a body. With nothing unread, the
// first misted (read, not yet understood) file of those lists, whose next step is a mission. Null when there is no
// usable fog view or nothing is left.
import type { FogView, StartFile } from '../../../src/core/contract/fog.js';
import { learningOrder } from '../../../src/core/mastery.js';
import type { DirId, FileId } from '../../../src/core/snapshot/types.js';
import { startFiles } from '../model/fog.js';
import type { SystemModel } from '../model/system.js';

export interface NextFile {
  fileId: FileId;
  /** Its repo-relative path, when the fog view's start lists name it (the fallback's file has none there). */
  path: string | null;
  state: 'fogged' | 'haze';
  weight: number | null;
  /** The planet it's on, null for the star. */
  home: DirId | null;
  /** Which rule chose it: the focused planet's start list, the system's, or the first fogged file. */
  from: 'planet' | 'system' | 'fogged';
}

type Model = Pick<SystemModel, 'planets' | 'star'>;

/** The body the map draws a file on: a planet (settlement or test moon), the star (a moonlet), or undefined when not drawn. */
function homeOf(model: Model, fileId: string): DirId | null | undefined {
  if (model.star.moonlets.some((m) => m.fileId === fileId)) return null;
  const p = model.planets.find((x) => x.surface.settlements.some((s) => s.fileId === fileId) || x.moons.some((m) => m.fileId === fileId));
  return p ? (p.dirId as DirId) : undefined;
}

export function nextFile(fog: FogView | null, model: Model | null, focused: string | null): NextFile | null {
  if (!fog || !model) return null;
  type At = StartFile & { home: DirId | null };
  const pick = (f: At, from: NextFile['from']): NextFile =>
    ({ fileId: f.fileId, path: f.path, state: f.state, weight: f.weight, home: f.home, from });
  const planet: At[] = focused === null ? [] : startFiles(fog, focused).map((f) => ({ ...f, home: focused as DirId }));
  const bodies: (DirId | null)[] = [null, ...fog.planets.map((p) => p.dirId)];
  const system: At[] = learningOrder(bodies.flatMap((home): At[] => startFiles(fog, home).map((f) => ({ ...f, home }))));
  // a file to read first (fogged), the focused planet's before the system's; then the first fogged file drawn
  const unread: At | undefined = planet.find((f) => f.state === 'fogged') ?? system.find((f) => f.state === 'fogged');
  if (unread) return pick(unread, planet.includes(unread) ? 'planet' : 'system');
  for (const f of fog.files) {
    if (f.state !== 'fogged') continue;
    const home = homeOf(model, f.fileId);
    if (home !== undefined) return { fileId: f.fileId, path: null, state: 'fogged', weight: null, home, from: 'fogged' };
  }
  // nothing unread: the first file read but not yet understood, whose next step is its mission
  const read: At | undefined = planet[0] ?? system[0];
  return read ? pick(read, planet.includes(read) ? 'planet' : 'system') : null;
}

/** What "review next file" announces: the file (when its path is known), its level and the body the map went to. */
export function nextText(n: NextFile, model: Pick<SystemModel, 'planets'> | null): string {
  const body = n.home === null ? 'the star' : `the planet ${model?.planets.find((p) => p.dirId === n.home)?.path ?? 'not on the map drawn now'}`;
  const level = n.state === 'haze' ? 'misted (read, not yet understood)' : 'fogged';
  return `review next file: ${n.path ?? 'the first fogged file'}, ${level}, on ${body}`;
}
