// #80: the agent drones in live mode, refetched with every layout load and snapshot event. #213: a drone's debrief
// is a mission on what its session changed, and the debrief notice offers one for a new session; the fog is its
// mark's evidence.
import type { FileId } from '../../../src/core/snapshot/types.js';
import { ViewError } from '../data/client.js';
import type { LiveFeature, LiveHost } from '../features.js';
import type { MissionTarget } from '../mission/text.js';
import { byId } from '../ui/dom.js';
import { Drones, type DronesHost } from './controller.js';

/** #213: the debrief notice, as the panels it waits for tell it they open and close. */
export interface DebriefNotice {
  /** A mission passed: a debrief's drone takes its mark. */
  passed(target: MissionTarget, cleared: readonly FileId[]): void;
  /** A notice held while something it would cover was open shows now, if nothing still is. */
  offerHeld(): void;
  /** A notice on show steps aside until what opened closes. */
  holdNotice(): void;
}

/**
 * `deps`: the debrief's start, and what the notice waits out (a mission, the help legend, a tour card); `review`, the drone
 * card's REVIEW ITS FILES (panel cards): live mode focuses the file and opens the review card on its diff.
 */
export function liveDrones(host: LiveHost, deps: Pick<DronesHost, 'debrief' | 'missionOpen' | 'helpOpen' | 'tourOpen' | 'review'>): LiveFeature & { readonly drones: Drones; readonly notice: DebriefNotice } {
  const client = host.client;
  const drones = new Drones({ view: host.view, client, announce: (t) => host.announce(t), redraw: () => host.redraw(), release: () => host.release(),
    others: () => host.others(), hudBottom: () => host.hudBottom(),
    debrief: (t) => deps.debrief(t), fog: () => host.view.fog, missionOpen: () => deps.missionOpen(),
    // the notice waits out the help legend and a tour card too, which it would cover (both are made before any drone view lands)
    helpOpen: () => deps.helpOpen(), tourOpen: () => deps.tourOpen(),
    ...(deps.review ? { review: deps.review } : {}),
    // #213 AC 2: "don't offer again", kept in the repo's notices.json where the server keeps it
    ...(client.setNotices ? { turnOffNotices: async () => (await client.setNotices!(false))?.debrief === false } : {}) });
  // #213 AC 2: whether new sessions are offered for a debrief. A switch that can't be read offers nothing (it may be off).
  if (client.notices) {
    void client.notices().then((v) => { if (v) drones.setNoticesOn(v.debrief); },
      (e: unknown) => { drones.setNoticesOn(false); host.announce(`new sessions aren't offered for a debrief: ${e instanceof ViewError ? e.title : 'their setting could not be read'}`); });
  }
  return {
    drones,
    notice: { passed: (t, cleared) => drones.missionPassed(t, cleared), offerHeld: () => drones.offerHeld(), holdNotice: () => drones.holdNotice() },
    panels: [byId('drone-panel')],
    refresh: (head) => drones.refresh(head),
    fogDrawn: () => drones.fogChanged(), // #213: once the new fog is drawn, the open drone panel's debriefed mark follows it
    pick: (x, y, pose, frame) => drones.pick(x, y, pose, frame),
    deselect: () => drones.deselect(),
    // #189: before the labels, which move out from under the panel where it docks (#169)
    dock: (frame, pose, focus) => drones.dock(frame, pose, focus),
  };
}
