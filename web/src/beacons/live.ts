// #79: the captain's log beacons in live mode, refetched with every layout load, snapshot and beacons event.
import type { LiveFeature, LiveHost } from '../features.js';
import { Beacons } from './controller.js';

export function liveBeacons(host: LiveHost): LiveFeature & { readonly beacons: Beacons } {
  const beacons = new Beacons({ view: host.view, client: host.client, announce: (t) => host.announce(t), changed: () => {
    host.summarise();
    host.redraw();
  } });
  return {
    beacons,
    loaded: (head) => void beacons.refresh(head),
    snapshot: (head) => void beacons.refresh(head),
    // a note left here or by `commet beacon`
    event: (ev, head) => { if (ev.type === 'beacons') void beacons.refresh(head); },
  };
}
