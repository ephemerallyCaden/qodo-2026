// R13: the stale work drifting round its planets in live mode, refetched with every layout load and snapshot
// event; one selection at a time with the drones and the crew.
import type { LiveFeature, LiveHost } from '../features.js';
import { byId } from '../ui/dom.js';
import { Debris } from './controller.js';

export function liveDebris(host: LiveHost): LiveFeature & { readonly debris: Debris } {
  const debris = new Debris({ view: host.view, client: host.client, announce: (t) => host.announce(t), redraw: () => host.redraw(), release: () => host.release(),
    others: () => host.others(), hudBottom: () => host.hudBottom() });
  return {
    debris,
    panels: [byId('debris-panel')],
    refresh: (head) => debris.refresh(head),
    snapshot: (head) => void debris.refresh(head),
    pick: (x, y, pose, frame) => debris.pick(x, y, pose, frame),
    deselect: () => debris.deselect(),
    // the debris panel docks as the drone panel does
    dock: (frame, pose, focus) => debris.dock(frame, pose, focus),
  };
}
