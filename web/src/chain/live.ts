// #204 in live mode: call-chain missions, where the mission panel sits (one at a time). A hop is answered by
// clicking its planet, opening its file in the directory view, or the panel's star button; the chain so far is
// drawn on the map.
import type { DirId, FileId } from '../../../src/core/snapshot/types.js';
import { ensureAgentConsent } from '../agent/consent.js';
import type { DebriefNotice } from '../drones/live.js';
import type { LiveFeature, LiveHost } from '../features.js';
import { ChainPanel } from './panel.js';

export interface LiveChain extends LiveFeature {
  /** A call chain from the open diff's file. */
  start(f: { fileId: FileId; path: string }): void;
  /** `release` false: a switch to another panel in this place, which moves no focus (#311). */
  close(release?: boolean): void;
  readonly open: boolean;
  /** While the chain waits for its next hop, a file opened in the directory view is the answer: true when it took it. */
  pickFile(fileId: FileId): boolean;
}

/**
 * `closeOthers`: the panels that sit where the chain's does (the mission's and the drill's), closed when it starts.
 * `notice`: #213's debrief notice, which waits out an open chain as it does a mission.
 */
export function liveChain(host: LiveHost, closeOthers: () => void, notice: Pick<DebriefNotice, 'offerHeld' | 'holdNotice'>): LiveChain {
  const panel = new ChainPanel({ chain: host.client.chain, head: () => host.head(), ensureConsent: () => ensureAgentConsent(),
    refreshFog: () => host.update('fog'), announce: (t) => host.announce(t), release: () => host.release(),
    draw: (bodies) => { host.view.setChain(bodies); host.redraw(); },
    bodyName: (h) => (h === 'star' ? 'the star' : host.view.model?.planets.find((p) => p.dirId === h)?.path ?? 'a planet'),
    opened: () => notice.holdNotice(), closed: () => notice.offerHeld() });
  return {
    start: (f) => { closeOthers(); void panel.start(f); },
    close: (release) => panel.close(release),
    get open() { return panel.open; },
    pickFile: (fileId) => {
      if (!panel.awaiting) return false;
      void panel.answer({ fileId });
      return true;
    },
    panels: [panel.element],
    // while a call chain waits for its next hop, a planet clicked is the answer (the map still focuses it)
    planetPicked: (i) => { if (panel.awaiting) void panel.answer({ dirId: host.view.model!.planets[i]!.dirId as DirId }); },
  };
}
