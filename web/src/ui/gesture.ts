// Which pointer gestures pan, pure so the rules can be tested without a browser. A secondary (a trackpad's
// two-finger click) or middle press drags the view sideways; a primary press looks. The wheel is either a
// zoom or a pan: browsers send a trackpad pinch as a wheel with ctrlKey, a two-finger scroll as a wheel
// without it, and a mouse wheel looks like a vertical scroll, so each event is read for evidence of the
// device and a burst of events keeps the device it showed (a scroll's momentum tail has no sideways motion).

/** What a pointer press does: look (turn or orbit), pan, or nothing. */
export type PressMode = 'look' | 'pan';

/** The press mode of a DOM `button`: 0 (primary) looks; 1 (middle) and 2 (secondary, a two-finger click) pan. */
export function pressMode(button: number): PressMode | null {
  if (button === 0) return 'look';
  if (button === 1 || button === 2) return 'pan';
  return null;
}

/** The fields of a DOM WheelEvent the classifier reads. */
export interface WheelSample { deltaMode: number; deltaX: number; deltaY: number; ctrlKey: boolean; timeStamp: number }
export type WheelDevice = 'mouse' | 'trackpad';
/** The burst a wheel event belongs to: the device it showed so far (null: no evidence yet) and its last event's time. */
export interface WheelBurst { device: WheelDevice | null; last: number }

/** Events closer than this (ms, by the events' own timeStamp) are one gesture, momentum included. */
export const BURST_GAP_MS = 400;
/** One notch of a mouse wheel in Chrome and Safari on macOS, in px: a mouse's pixel deltas are whole multiples of it. */
export const MAC_NOTCH = 4.000244140625;
/** No wheel notch is smaller than this (px); a trackpad's slow start and momentum tail are. */
const SMALLEST_NOTCH = 4;

/** Whether `navigator.platform` is macOS (iPadOS with a trackpad reports MacIntel too). */
export const isMac = (platform: string): boolean => /^Mac/.test(platform);

/**
 * The device one wheel event shows, or null when it could be either. A mouse: line or page deltas (Firefox's
 * wheel), or a whole number of macOS notches. A trackpad: sideways motion, or a vertical step smaller than any
 * notch, or on macOS (`mac`) any other pixel step, since there a mouse wheel's pixel steps are whole notches and
 * Chrome snaps a mostly vertical two-finger scroll to deltaX 0. Elsewhere a pixel-mode vertical step of 4 px or
 * more that isn't a macOS notch (Chrome's 100 px notch on Windows, or a fast trackpad) is unknown.
 */
export function wheelDevice(e: WheelSample, mac = false): WheelDevice | null {
  if (e.deltaMode !== 0) return 'mouse';
  if (e.deltaX !== 0) return 'trackpad';
  const y = Math.abs(e.deltaY);
  if (y === 0) return null;
  if (y % MAC_NOTCH === 0) return 'mouse';
  if (y < SMALLEST_NOTCH || mac) return 'trackpad';
  return null;
}

/**
 * Zoom or pan for one wheel event, and the burst it leaves. ctrlKey (a pinch, or ctrl and the wheel) always
 * zooms and leaves the burst's device as it was. Otherwise the event's own evidence decides, else its burst's,
 * else it zooms, as the wheel always did: a two-finger scroll pans once it shows a trackpad, and a mouse wheel
 * keeps zooming.
 */
export function classifyWheel(e: WheelSample, prev: WheelBurst | null, mac = false): { action: 'zoom' | 'pan'; burst: WheelBurst } {
  const gap = prev === null ? Infinity : e.timeStamp - prev.last;
  const carried = prev !== null && gap >= 0 && gap < BURST_GAP_MS ? prev.device : null;
  if (e.ctrlKey) return { action: 'zoom', burst: { device: carried, last: e.timeStamp } };
  const device = wheelDevice(e, mac) ?? carried;
  return { action: device === 'trackpad' ? 'pan' : 'zoom', burst: { device, last: e.timeStamp } };
}
