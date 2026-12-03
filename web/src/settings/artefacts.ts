// The planet artefacts' switch (art-direction §9 "Adopted: planet artefacts"): a checkbox in the settings dialog's
// Motion pane (sections.ts). Off by default for `commet open`; the demo starts with it on (DEMO_PREFS, startPrefs'
// entry defaults), and Reset goes back to the page's own default. Live mode draws them while it's on (live.ts); test
// mode never reads the record, so goldens draw none.
import { defaultPref } from '../ui/prefs.js';
import { pref } from './a11y.js';
import { checkbox, el } from './controls.js';
import { addSection } from './sections.js';

export const artefacts = pref('artefacts');

let box: HTMLInputElement | null = null;

addSection({
  pane: 'motion',
  order: 5,
  build(report) {
    const set = el('div', 'rows');
    const on = checkbox(set, 'Glitch artefacts');
    on.addEventListener('change', () => report(artefacts.set(on.checked), 'glitch artefacts'));
    on.checked = artefacts.get();
    box = on;
    return set.firstElementChild as HTMLElement;
  },
  sync: () => { if (box) box.checked = artefacts.get(); },
  reset: () => [artefacts.set(defaultPref('artefacts'))],
});
