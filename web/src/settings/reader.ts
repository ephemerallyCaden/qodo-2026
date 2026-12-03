// Screen-reader detail (docs/features/accessibility-settings.md T2): how much the map's text equivalent (#summary,
// the canvas's description) says, in full (as before: the info lines, every planet's name, beacon notes and co-change
// links) or brief (the info lines alone), and whether the status line (#status) is announced as it changes (its
// aria-live polite, as before) or kept to read but never said (off). Two prefs keys, in a section of the settings
// dialog (sections.ts).
import type { FogView } from '../../../src/core/contract/fog.js';
import { infoLines, summaryText, type BeaconInfo } from '../model/describe.js';
import type { SystemModel } from '../model/system.js';
import { SUMMARY_DETAILS, type SummaryDetail } from '../ui/prefs.js';
import { pref } from './a11y.js';
import { checkbox, el, radios } from './controls.js';
import { addSection } from './sections.js';

export const summaryDetail = pref('summaryDetail');
export const announceChanges = pref('announceChanges');

/** The map's text equivalent at the reader's detail: `more` is the focus's co-change lines (#211), said in full only. */
export function mapText(m: SystemModel, focus: number | null, fog: FogView | null, beacons: BeaconInfo | null, more: readonly string[]): string {
  if (summaryDetail.get() === 'brief') return infoLines(m, focus, fog, beacons).join('. ');
  return [summaryText(m, focus, fog, beacons), ...more].join('. ');
}

/** Calls `changed` when the detail changes, so the text is written again. */
export function onMapText(changed: () => void): void { summaryDetail.subscribe(changed); }

/** Keeps the status line announced, or not, as the reader chose. */
export function liveStatus(status: HTMLElement): void {
  const live = (on: boolean) => status.setAttribute('aria-live', on ? 'polite' : 'off');
  live(announceChanges.get());
  announceChanges.subscribe(live);
}

let details: HTMLInputElement[] = [];
let announce: HTMLInputElement | null = null;
const show = () => {
  for (const i of details) i.checked = i.value === summaryDetail.get();
  if (announce) announce.checked = announceChanges.get();
};

addSection({
  order: 2,
  build(report) {
    const set = el('fieldset');
    set.append(el('legend', undefined, 'Screen reader'));
    details = radios(set, 'Map description', 'settings-detail', SUMMARY_DETAILS, (v) => v,
      'What the map says it shows: full is the info lines, every planet\'s name, beacon notes and co-change links; brief is the info lines alone.');
    announce = checkbox(set, 'Announce changes',
      'Says each change as it happens: a focus, a chart, a live update. Off stops spoken updates, including which planet is focused; the map description still describes it, and the status line is still there to read.');
    for (const i of details) i.addEventListener('change', () => { if (i.checked) report(summaryDetail.set(i.value as SummaryDetail), `the ${i.value} map description`); });
    announce.addEventListener('change', () => report(announceChanges.set(announce!.checked), 'announce changes'));
    show();
    return set;
  },
  sync: show,
  reset: () => [summaryDetail.set('full'), announceChanges.set(true)],
});
