// #203, #205 in live mode: missions (a pass refetches the fog, so its front clears the file on the map) and
// today's mission, a HUD chip that starts the file quiz, refetched with every layout load and fog event.
import type { DirId, FileId } from '../../../src/core/snapshot/types.js';
import { ensureAgentConsent } from '../agent/consent.js';
import type { LiveFeature, LiveHost } from '../features.js';
import type { DebriefNotice } from '../drones/live.js';
import { DailyChip, refreshOnWake } from './daily.js';
import { MissionPanel } from './panel.js';
import { missionFile } from './target.js';
import type { MissionTarget } from './text.js';

export interface LiveMission extends LiveFeature {
  /** #203: a mission on the open diff's file, or on the top of the body's "start here" order (#210). */
  start(home: DirId | null, file: { fileId: FileId; path: string } | null): Promise<void> | undefined;
  /** `release` false: a switch to another panel in this place, which moves no focus (#311). */
  close(release?: boolean): void;
  /** #213: a drone's debrief, from its panel or the debrief notice. */
  startTarget(target: MissionTarget): void;
  readonly open: boolean;
}

/** `closeOthers`: what sits where the mission panel does (the drill's and the chain's, #311), closed before a mission, today's or a debrief starts. */
export function liveMission(host: LiveHost, closeOthers: () => void, notice: DebriefNotice): LiveMission {
  const client = host.client;
  const mission = new MissionPanel({ quiz: client.quiz, head: () => host.head(), ensureConsent: () => ensureAgentConsent(),
    refreshFog: () => host.update('fog'), announce: (t) => host.announce(t), release: () => host.release(),
    // #213: a passed debrief marks its drone; a held debrief notice shows once the mission closes
    passed: (t, cleared) => notice.passed(t, cleared), closed: () => notice.offerHeld(), opened: () => notice.holdNotice() });
  const daily = new DailyChip((m) => { closeOthers(); void mission.start({ mode: 'file', fileId: m.fileId, path: m.path }); });
  let dailyGen = 0;
  const refreshDaily = async () => {
    if (!client.daily) return;
    const gen = ++dailyGen;
    const v = await client.daily().catch(() => null); // a chip that can't be read just isn't shown
    if (gen === dailyGen) daily.set(v && v.head === host.head() ? v : null);
  };
  // A new day while the page sits open: asked again on waking and every few minutes (Qodo 598579be).
  if (client.daily) refreshOnWake(() => void refreshDaily(), { doc: document, win: window, every: (fn, ms) => setInterval(fn, ms), stop: (h) => clearInterval(h as ReturnType<typeof setInterval>) });
  return {
    start: (home, file) => {
      closeOthers();
      const f = file ?? missionFile(host.view.fog, home);
      if (!f) { host.announce('no mission here: nothing left to understand on it, or the fog view isn\'t loaded'); return; }
      return mission.start({ mode: 'file', ...f });
    },
    close: (release) => mission.close(release),
    startTarget: (t) => { closeOthers(); void mission.start(t); },
    get open() { return mission.open; },
    panels: [mission.element],
    loaded: () => void refreshDaily(),
    fogEvent: () => void refreshDaily(), // a pass may have done today's mission
  };
}
