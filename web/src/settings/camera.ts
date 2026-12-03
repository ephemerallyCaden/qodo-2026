// Camera and mouse speed (docs/features/accessibility-settings.md T1): one prefs key, from 0.5× to 2× (default 1×),
// which scales how far a drag turns, a pan moves, the wheel zooms and the fly keys fly (FreeFlightRig.speed); a focus glide keeps
// its pace. Live mode's rig follows it; the render hook never reads it, so test mode is as deterministic as it was.
// Its segmented control is a section of the settings dialog's Controls pane (sections.ts).
import type { FreeFlightRig } from '../camera/rig.js';
import { CAMERA_SPEEDS, type CameraSpeed } from '../ui/prefs.js';
import { pref } from './a11y.js';
import { radios } from './controls.js';
import { addSection } from './sections.js';

export const cameraSpeed = pref('cameraSpeed');

/** The rig at the reader's speed now, and at every change. */
export function followCameraSpeed(rig: Pick<FreeFlightRig, 'speed'>): void {
  rig.speed = Number(cameraSpeed.get());
  cameraSpeed.subscribe((v) => { rig.speed = Number(v); });
}

/** A speed as its control says it. */
export const speedName = (v: CameraSpeed): string => `${v}×`;

let speeds: HTMLInputElement[] = [];
const show = (v: CameraSpeed) => { for (const i of speeds) i.checked = i.value === v; };

addSection({
  pane: 'controls',
  order: 1,
  build(report) {
    const box = document.createElement('div');
    speeds = radios(box, 'Camera speed', 'settings-camera', CAMERA_SPEEDS, speedName);
    for (const i of speeds) i.addEventListener('change', () => { if (i.checked) report(cameraSpeed.set(i.value as CameraSpeed), `camera speed ${speedName(i.value as CameraSpeed)}`); });
    show(cameraSpeed.get());
    return box.firstElementChild as HTMLElement;
  },
  sync: () => show(cameraSpeed.get()),
  reset: () => [cameraSpeed.set('1')],
});
