// Camera and mouse speed (docs/features/accessibility-settings.md T1): one prefs key, from 0.5× to 2× (default 1×),
// which scales how far a drag turns, the wheel zooms and the fly keys fly (FreeFlightRig.speed); a focus glide keeps
// its pace. Live mode's rig follows it; the render hook never reads it, so test mode is as deterministic as it was.
// Its slider is a section of the settings dialog (sections.ts).
import type { FreeFlightRig } from '../camera/rig.js';
import { CAMERA_SPEEDS, type CameraSpeed } from '../ui/prefs.js';
import { pref } from './a11y.js';
import { el, hint } from './controls.js';
import { addSection } from './sections.js';

export const cameraSpeed = pref('cameraSpeed');

/** The rig at the reader's speed now, and at every change. */
export function followCameraSpeed(rig: Pick<FreeFlightRig, 'speed'>): void {
  rig.speed = Number(cameraSpeed.get());
  cameraSpeed.subscribe((v) => { rig.speed = Number(v); });
}

/** A speed as the slider says it. */
export const speedName = (v: CameraSpeed): string => `${v}×`;

let slider: HTMLInputElement | null = null;
let shown: HTMLElement | null = null;
const show = (v: CameraSpeed) => {
  if (!slider || !shown) return;
  slider.value = String(Math.max(0, CAMERA_SPEEDS.indexOf(v)));
  slider.setAttribute('aria-valuetext', speedName(v));
  shown.textContent = speedName(v);
};

addSection({
  order: 1,
  build(report) {
    const set = el('fieldset');
    set.append(el('legend', undefined, 'Camera'));
    const label = el('label', 'slide');
    const input = el('input');
    input.type = 'range';
    input.min = '0';
    input.max = String(CAMERA_SPEEDS.length - 1);
    input.step = '1';
    const value = el('span', 'value');
    const h = hint('How far a drag turns, the wheel zooms and the fly keys go. 1× is the default; a focus glide keeps its pace.');
    input.setAttribute('aria-describedby', h.id);
    label.append(el('span', undefined, 'Camera and mouse speed'), input, value);
    set.append(label, h);
    slider = input;
    shown = value;
    input.addEventListener('input', () => {
      const v = CAMERA_SPEEDS[Number(input.value)] ?? '1';
      show(v);
      report(cameraSpeed.set(v), `camera speed ${speedName(v)}`);
    });
    show(cameraSpeed.get());
    return set;
  },
  sync: () => show(cameraSpeed.get()),
  reset: () => [cameraSpeed.set('1')],
});
