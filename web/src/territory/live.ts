// fu-territory in live mode: on the focused planet, the territory under the pointer is previewed (ui/hover.ts's
// probe asks `hover`) and a click opens its file (`pick`, through `open`: the review card on its diff and its
// light, as the drones' "review its files" does). Paths come from the snapshot's file list (GET /api/snapshot,
// the directory view's), fetched once per head when a planet is first focused; until then a tooltip says "a file".
// While a mission, drill or call-chain card is open (`busy`), the planet's surface neither previews nor opens a
// territory: a click falls through to the planet pick, which a drill's planet step or a chain's hop answers, and
// the card stays (bar-raiser #440: a second click on the drill's planet closed the drill).
import type { OrbitPose } from '../camera/pose.js';
import type { LiveFeature, LiveHost } from '../features.js';
import { levelBy } from '../model/fog.js';
import { territoryTip } from '../ui/hover.js';

export interface TerritoryHover {
  /** The file whose territory of planet i is under the point, and its tooltip, or null. */
  hover(i: number, x: number, y: number, pose: OrbitPose, frame: number): { fileId: string; lines: string[] } | null;
}

export function liveTerritory(host: LiveHost, open: (fileId: string, path: string | null) => void, busy: () => boolean = () => false): LiveFeature & { readonly territory: TerritoryHover } {
  const { view } = host;
  /** The drawn head's paths by file id, and the head they were asked for (a reload of another head asks again). */
  let paths: { head: string; byId: ReadonlyMap<string, string> | null } | null = null;
  const load = () => {
    const head = host.head();
    if (head === null || paths?.head === head) return;
    const asked: { head: string; byId: ReadonlyMap<string, string> | null } = paths = { head, byId: null };
    host.client.files().then((src) => {
      if (paths === asked && src.head === head) asked.byId = new Map(src.files.map((f) => [f.id, f.path]));
    }, () => { if (paths === asked) paths = null; }); // unavailable: "a file" until the next focus asks again
  };
  const pathOf = (id: string) => (paths?.head === host.head() ? paths?.byId?.get(id) ?? null : null);
  /** The file under the point on the focused planet, when the planet itself is what the point shows there (pickAt: nothing hides it). */
  const under = (x: number, y: number, pose: OrbitPose, frame: number): string | null => {
    const i = host.focus();
    if (i === null || view.pickAt(x, y, pose, frame) !== i) return null;
    return view.territoryAt(i, x, y, pose, frame);
  };
  return {
    territory: {
      hover: (i, x, y, pose, frame) => {
        const id = i === host.focus() && !busy() ? view.territoryAt(i, x, y, pose, frame) : null;
        return id ? { fileId: id, lines: territoryTip(pathOf(id), levelBy(view.fog)(id)) } : null;
      },
    },
    focusChanged: () => { if (host.focus() !== null) load(); },
    pick: (x, y, pose, frame) => {
      if (busy()) return false;
      const id = under(x, y, pose, frame);
      if (id === null) return false;
      open(id, pathOf(id));
      return true;
    },
  };
}
