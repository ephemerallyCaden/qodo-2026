// #207: the crew aboard the ship in live mode, refetched with every layout load and snapshot event. One
// selection at a time: picking a crew member closes a drone's panel, and the other way round.
import { ensureAgentConsent } from '../agent/consent.js';
import type { LiveFeature, LiveHost } from '../features.js';
import { byId } from '../ui/dom.js';
import { Crew } from './controller.js';

export function liveCrew(host: LiveHost): LiveFeature & { readonly crew: Crew } {
  const crew = new Crew({ view: host.view, client: host.client, announce: (t) => host.announce(t), redraw: () => host.redraw(), release: () => host.release(),
    others: () => host.others(), hudBottom: () => host.hudBottom(),
    // the ship changed: a camera still where Home put it frames the new ship (#207)
    reframe: () => { if (host.stillAtHome()) { host.goHome(); host.redraw(); } },
    // #208: the one-time agent opt-in (#202's card) before a teammate's first summary
    ensureConsent: () => ensureAgentConsent() });
  return {
    crew,
    panels: [byId('crew-panel')],
    refresh: (head) => crew.refresh(head),
    snapshot: (head) => void crew.refresh(head),
    pick: (x, y, pose, frame) => crew.pick(x, y, pose, frame),
    deselect: () => crew.deselect(),
    // the crew panel docks as the drone panel does
    dock: (frame, pose, focus) => crew.dock(frame, pose, focus),
  };
}
