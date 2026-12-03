// Screen-reader detail (docs/features/accessibility-settings.md T2): how much the map's text equivalent (#summary,
// the canvas's description) says, in full (as before: the info lines, every planet's name, beacon notes and co-change
// links) or brief (the info lines alone), and whether the status line (#status) is announced as it changes (its
// aria-live polite, as before) or kept to read but never said (off). Two prefs keys, in the settings dialog's Screen
// reader pane (sections.ts).
import type { FogView } from '../../../src/core/contract/fog.js';
import { infoLines, summaryText, type BeaconInfo } from '../model/describe.js';
import type { SystemModel } from '../model/system.js';
import type { SummaryDetail } from '../ui/prefs.js';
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

/** The detail choices as the control shows them, briefest first. */
const DETAILS: readonly SummaryDetail[] = ['brief', 'full'];
const DETAIL_NAMES: Readonly<Record<SummaryDetail, string>> = { brief: 'Brief', full: 'Full' };

let details: HTMLInputElement[] = [];
let announce: HTMLInputElement | null = null;
const show = () => {
  for (const i of details) i.checked = i.value === summaryDetail.get();
  if (announce) announce.checked = announceChanges.get();
};

addSection({
  pane: 'reader',
  order: 2,
  build(report) {
    const set = el('div', 'rows');
    details = radios(set, 'Map description', 'settings-detail', DETAILS, (v) => DETAIL_NAMES[v]);
    announce = checkbox(set, 'Announce changes');
    for (const i of details) i.addEventListener('change', () => { if (i.checked) report(summaryDetail.set(i.value as SummaryDetail), `the ${i.value} map description`); });
    announce.addEventListener('change', () => report(announceChanges.set(announce!.checked), 'announce changes'));
    show();
    return set;
  },
  sync: show,
  reset: () => [summaryDetail.set('full'), announceChanges.set(true)],
});
