// Onboarding O4–O7 in live mode: the first-run tour, after the first map's drones, crew and debris are in (the
// host's `extras`), and the help control's legend, which replays it.
import type { DebriefNotice } from '../drones/live.js';
import type { LiveFeature, LiveHost } from '../features.js';
import { byId } from '../ui/dom.js';
import { helpParts, Legend } from '../ui/legend.js';
import { liveTourHost, type LiveTourDeps } from './host.js';
import { Tour } from './tour.js';

/**
 * `help`: the page's own legend (the demo's), else one over the page's help control. `notice`: #213's debrief notice,
 * which never covers a tour card or the legend. `things.hideReview`: a card on a drone, the crew or debris closes the
 * review card (#440).
 */
export function liveTour(host: LiveHost, things: Pick<LiveTourDeps, 'drones' | 'crew' | 'debris' | 'hideReview'>, help: Legend | undefined,
  notice: Pick<DebriefNotice, 'offerHeld' | 'holdNotice'>): LiveFeature & { readonly tour: Tour; readonly help: Legend } {
  const release = () => host.release();
  const tour = new Tour(liveTourHost({ view: host.view, client: host.client, announce: (t) => host.announce(t), release, redraw: () => host.redraw(), ...things,
    home: () => { host.goHome(); host.setFocus(null); }, focus: (i) => host.setFocus(i), focusShip: () => host.focusShip(), deselect: () => host.deselect(), ready: () => host.extras(),
    still: () => host.stillAtHome(),
    hudBottom: () => host.hudBottom(), frame: () => host.frame(), pose: () => host.pose(), focused: () => host.focus(),
    ended: () => notice.offerHeld(), started: () => notice.holdNotice() })); // #213: the debrief notice never covers a card
  const legend = help ?? new Legend(helpParts());
  // #213: a debrief notice held while the legend was open shows once it closes. Queued, so a "replay the tour"
  // (close, then start) has started the tour by then, and the notice waits for that too.
  legend.release = () => { release(); queueMicrotask(() => notice.offerHeld()); };
  legend.opened = () => notice.holdNotice(); // and a notice on show steps aside while it's open
  legend.replay = () => tour.start();
  return {
    tour,
    help: legend,
    panels: [byId('tour'), byId('help-panel')],
    scale: (px, dpr) => {
      legend.scale(px, dpr); // onboarding O6, O7
      legend.rescale();
      tour.scale(px, dpr);
    },
    dock: () => tour.relayout(), // O7: the tour's card moves off a panel that docked over it
    refreshed: () => void tour.rescan(), // a tour on show is rebuilt for the new map once its things are in (Qodo 77686829)
    started: () => void tour.autoStart(), // O4, O5: the first time this repo's view opens
  };
}
