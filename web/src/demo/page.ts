// The demo's own page parts (live-demo L3): the title screen and the permanent "demo" badge (map chrome C).
// The legend is the product's help panel (web/src/ui/legend.ts), opened from the HUD's help button. Crisp UI
// outside the pixel pass, as the product's HUD and panels: bitmap-font titles and buttons with their names
// in DOM text, palette colours only. Text only ever goes in through textContent.
import { byId } from '../ui/dom.js';

/** The title screen: shown until Play, which resolves the promise. Enter or Space on the focused Play button plays too. */
export function titleScreen(): Promise<void> {
  const title = byId<HTMLElement>('demo-title');
  const play = byId<HTMLButtonElement>('demo-play');
  play.focus({ preventScroll: true });
  return new Promise((resolve) => {
    play.addEventListener('click', () => {
      title.hidden = true;
      resolve();
    }, { once: true });
  });
}

/** The permanent badge (the demo tag, the keys button and the source link), shown from Play on. */
export function showBadge(): void {
  byId<HTMLElement>('demo-badge').hidden = false;
}
