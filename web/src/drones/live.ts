// #80: the agent drones in live mode, refetched with every layout load and snapshot event.
import type { LiveFeature, LiveHost } from '../features.js';
import { byId } from '../ui/dom.js';
import { Drones } from './controller.js';

export function liveDrones(host: LiveHost): LiveFeature & { readonly drones: Drones } {
  const drones = new Drones({ view: host.view, client: host.client, announce: (t) => host.announce(t), redraw: () => host.redraw(), release: () => host.release(),
    others: () => host.others(), hudBottom: () => host.hudBottom() });
  return {
    drones,
    panels: [byId('drone-panel')],
    refresh: (head) => drones.refresh(head),
    snapshot: (head) => void drones.refresh(head),
    pick: (x, y, pose, frame) => drones.pick(x, y, pose, frame),
    deselect: () => drones.deselect(),
    // #189: before the labels, which move out from under the panel where it docks (#169)
    dock: (frame, pose, focus) => drones.dock(frame, pose, focus),
  };
}
