// #206 in live mode: incident drills. The map stays live for the planet step; a find refetches the fog so its
// front clears the file.
import type { DirId } from '../../../src/core/snapshot/types.js';
import { ensureAgentConsent } from '../agent/consent.js';
import type { DebriefNotice } from '../drones/live.js';
import type { LiveFeature, LiveHost } from '../features.js';
import { DrillPanel } from './panel.js';

/**
 * `closeOthers`: what sits where the drill panel does (the mission's and the chain's, #311), closed before a drill starts.
 * `notice`: #213's debrief notice, which waits out an open drill as it does a mission.
 */
export function liveDrill(host: LiveHost, closeOthers: () => void, notice: Pick<DebriefNotice, 'offerHeld' | 'holdNotice'>):
  LiveFeature & { start(): Promise<void>; close(release?: boolean): void; readonly open: boolean } {
  const drill = new DrillPanel({ drill: host.client.drill, head: () => host.head(), ensureConsent: () => ensureAgentConsent(),
    refreshFog: () => host.update('fog'), announce: (t) => host.announce(t), release: () => host.release(),
    opened: () => notice.holdNotice(), closed: () => notice.offerHeld(),
    focused: () => {
      const focus = host.focus();
      const p = focus === null ? undefined : host.view.model?.planets[focus];
      return p ? { home: p.dirId as DirId, name: p.path } : { home: null, name: 'the star' };
    } });
  return {
    start: () => { closeOthers(); return drill.start(); },
    close: (release) => drill.close(release),
    get open() { return drill.open; },
    panels: [drill.element],
    focusChanged: () => drill.focusChanged(), // the planet step answers with the body in focus
  };
}
