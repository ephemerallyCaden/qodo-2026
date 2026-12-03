// #211: co-change links and the missing-pair flags in live mode, refetched with every layout load, snapshot
// and fog event (a chart may have dismissed a flag).
import type { LiveFeature, LiveHost } from '../features.js';
import { CoChange } from './controller.js';

/** `changed` runs after the summary and the redraw, each time what's drawn changed (the connections panel follows it). */
export function liveCoChange(host: LiveHost, changed: () => void): LiveFeature {
  const cochange = new CoChange({ view: host.view, client: host.client, announce: (t) => host.announce(t), changed: () => { host.summarise(); host.redraw(); changed(); } });
  return {
    loaded: (head) => void cochange.refresh(head),
    snapshot: (head) => void cochange.refresh(head),
    fogEvent: (head) => void cochange.refresh(head),
  };
}
