// The reader's view preferences (docs/features/accessibility-settings.md "Contract: the prefs record"): one versioned
// JSON record in localStorage under PREFS_KEY, each key checked against its allowed values on its own, so one bad key
// falls back to its default and the rest still apply. An unreadable record, one of another version, or storage that is
// blocked or full gives the defaults, and nothing throws. Each entry calls startPrefs first, so every key is applied
// to the page before anything is drawn; test mode (`?test=1`) reads nothing and keeps the defaults. In the product a
// localStorage record is per origin, and `commet open` picks a port on each launch, so it lasts only with a fixed port.
import { TEST_MODE_PARAM } from '../../../src/core/contract/api.js';

export const PREFS_KEY = 'commet.prefs';
export const PREFS_VERSION = 1;

/** The UI text's font: the bitmap font, or a reading font (docs/features/readable-fonts.md). */
export const FONTS = ['pixel', 'dyslexic', 'plain'] as const;
export type UiFont = (typeof FONTS)[number];

/** One key: its default, which values it allows, and how it shows on the page. */
interface Spec<T> { initial: T; valid(v: unknown): v is T; apply(v: T): void }

const oneOf = <T extends string>(values: readonly T[]) => (v: unknown): v is T => typeof v === 'string' && (values as readonly string[]).includes(v);
/** Sets `html[data-<name>]`, or removes it for the default. */
const rootData = <T extends string>(name: string, initial: T) => (v: T): void => {
  if (v === initial) delete document.documentElement.dataset[name];
  else document.documentElement.dataset[name] = v;
};

const font: Spec<UiFont> = { initial: 'pixel', valid: oneOf(FONTS), apply: rootData('font', 'pixel') };

// The accessibility settings' keys (docs/features/accessibility-settings.md S5–S8; web/src/settings/a11y.ts uses them).
/** UI text size, in percent of the default. */
export const TEXT_SIZES = ['100', '150', '200'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
/** Letter, word and line spacing of the UI's prose text. */
export const SPACINGS = ['normal', 'wide'] as const;
export type Spacing = (typeof SPACINGS)[number];
/** The UI's own contrast; the map keeps its colours. */
export const CONTRASTS = ['normal', 'high'] as const;
export type Contrast = (typeof CONTRASTS)[number];
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
/** Nothing on the page: live mode reads the key (live.ts). */
const none = (): void => {};

const textSize: Spec<TextSize> = { initial: '100', valid: oneOf(TEXT_SIZES), apply: rootData('textSize', '100') };
/** Tier 2 (T1, settings/camera.ts): the camera and mouse speed, as a multiple of the default. Nothing on the page. */
export const CAMERA_SPEEDS = ['0.5', '0.75', '1', '1.5', '2'] as const;
export type CameraSpeed = (typeof CAMERA_SPEEDS)[number];
const cameraSpeed: Spec<CameraSpeed> = { initial: '1', valid: oneOf(CAMERA_SPEEDS), apply: () => {} };
const spacing: Spec<Spacing> = { initial: 'normal', valid: oneOf(SPACINGS), apply: rootData('spacing', 'normal') };
const contrast: Spec<Contrast> = { initial: 'normal', valid: oneOf(CONTRASTS), apply: rootData('contrast', 'normal') };
/** Tier 2 (T2, settings/reader.ts): how much the map's text equivalent (#summary) says, and whether #status is announced. */
export const SUMMARY_DETAILS = ['full', 'brief'] as const;
export type SummaryDetail = (typeof SUMMARY_DETAILS)[number];
const summaryDetail: Spec<SummaryDetail> = { initial: 'full', valid: oneOf(SUMMARY_DETAILS), apply: () => {} };
const announceChanges: Spec<boolean> = { initial: true, valid: (v): v is boolean => typeof v === 'boolean', apply: () => {} };
/** Reduce motion: null follows the system's prefers-reduced-motion, true or false is the reader's choice, which wins over it. */
const reduceMotion: Spec<boolean | null> = { initial: null, valid: (v): v is boolean | null => v === null || isBool(v), apply: none };
const pauseAnimation: Spec<boolean> = { initial: false, valid: isBool, apply: none };
const noFlashes: Spec<boolean> = { initial: false, valid: isBool, apply: none };
/** The planet artefacts (art-direction §9, settings/artefacts.ts): off in the product, on in the demo (its entry default). */
const artefacts: Spec<boolean> = { initial: false, valid: isBool, apply: none };
/** Tier 2 (T3, settings/click-bar.ts): click-only mode, shown as `html[data-click-only]`. */
const clickOnly: Spec<boolean> = {
  initial: false, valid: isBool,
  apply: (v) => { if (v) document.documentElement.dataset['clickOnly'] = ''; else delete document.documentElement.dataset['clickOnly']; },
};

/**
 * The side card's width in CSS px (its resize handle, ui/card-resize.ts), or null for its own default. Kept as dragged;
 * card.css clamps it to the window (at least the card's 440 px, at most 70% of the window) where it's drawn.
 */
export const CARD_WIDTH_MIN = 440;
export const CARD_WIDTH_STORED_MAX = 4000;
export const validCardWidth = (v: unknown): v is number | null =>
  v === null || (typeof v === 'number' && Number.isInteger(v) && v >= CARD_WIDTH_MIN && v <= CARD_WIDTH_STORED_MAX);
const cardWidth: Spec<number | null> = {
  initial: null, valid: validCardWidth,
  apply: (v) => {
    const s = globalThis.document?.documentElement?.style;
    if (!s) return;
    if (v === null) s.removeProperty('--card-w');
    else s.setProperty('--card-w', `${v}px`);
  },
};

/** Every key. A new one is a row here; the record's version changes only when a key's meaning does. */
const SPECS = {
  font,
  cameraSpeed,
  textSize, spacing, contrast,
  summaryDetail, announceChanges,
  reduceMotion, pauseAnimation, noFlashes,
  artefacts,
  clickOnly,
  cardWidth,
};

export type Prefs = { [K in keyof typeof SPECS]: (typeof SPECS)[K] extends Spec<infer T> ? T : never };
export type PrefKey = keyof Prefs;
const KEYS = Object.keys(SPECS) as PrefKey[];

export const DEFAULT_PREFS: Readonly<Prefs> = Object.fromEntries(KEYS.map((k) => [k, SPECS[k].initial])) as Prefs;

/** The page's localStorage, or null where reading it throws (blocked storage, a sandboxed frame). */
export function storage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * The stored record, key by key: a missing or invalid key is its default (`base`: the product's, or the page's own,
 * startPrefs); no record, another version, bad JSON or a refused read is every default.
 */
export function readPrefs(store: Pick<Storage, 'getItem'> | null, base: Readonly<Prefs> = DEFAULT_PREFS): Prefs {
  let raw: string | null = null;
  try {
    raw = store?.getItem(PREFS_KEY) ?? null;
  } catch {
    return { ...base };
  }
  let rec: unknown;
  try {
    rec = raw === null ? null : JSON.parse(raw);
  } catch {
    return { ...base };
  }
  if (rec === null || typeof rec !== 'object' || Array.isArray(rec) || (rec as Record<string, unknown>)['v'] !== PREFS_VERSION) return { ...base };
  const o = rec as Record<string, unknown>;
  const out: Prefs = { ...base };
  const take = <K extends PrefKey>(k: K): void => { const v = o[k]; if ((SPECS[k] as Spec<Prefs[K]>).valid(v)) out[k] = v; };
  for (const k of KEYS) take(k);
  return out;
}

/** Writes the whole record. False when the storage refuses (blocked, full): the prefs then last this page only. */
export function writePrefs(store: Pick<Storage, 'setItem'> | null, prefs: Prefs): boolean {
  if (!store) return false;
  try {
    store.setItem(PREFS_KEY, JSON.stringify({ v: PREFS_VERSION, ...prefs }));
    return true;
  } catch {
    return false;
  }
}

let current: Prefs = { ...DEFAULT_PREFS };
/** This page's defaults: the product's, with an entry's own (the demo starts in the plain font) over them (startPrefs). */
let defaults: Prefs = { ...DEFAULT_PREFS };
/** False in test mode (`?test=1`): the page's choices last the page only, and the reader's saved record is never touched. */
let saving = true;
const listeners = new Set<(key: PrefKey, prefs: Readonly<Prefs>) => void>();

/** A preference's default on this page: what a first visit gets, and what the settings dialog's Reset goes back to. */
export function defaultPref<K extends PrefKey>(key: K): Prefs[K] {
  return defaults[key];
}

/** A preference's value now. */
export function getPref<K extends PrefKey>(key: K): Prefs[K] {
  return current[key];
}

/**
 * Sets one preference: applied to the page at once, saved, and every subscriber told. A value the key doesn't allow
 * changes nothing. Returns whether the record was saved (false: blocked or full storage; the change still applies here).
 */
export function setPref<K extends PrefKey>(key: K, value: Prefs[K]): boolean {
  const spec = SPECS[key] as Spec<Prefs[K]>;
  if (!spec.valid(value)) return false;
  current = { ...current, [key]: value };
  spec.apply(value);
  const kept = saving && writePrefs(storage(), current);
  for (const l of listeners) l(key, current);
  return kept;
}

/** Calls `changed` after every setPref, with the key that changed. Returns the unsubscribe. */
export function subscribe(changed: (key: PrefKey, prefs: Readonly<Prefs>) => void): () => void {
  listeners.add(changed);
  return () => { listeners.delete(changed); };
}

/**
 * Reads the record and applies every key, before anything is drawn (main.ts, demo/main.ts call it first). `own` is
 * the entry's defaults over the product's (the demo's `font: 'plain'`; an invalid value is ignored): a key the record
 * lacks takes it, and a stored choice still wins. Test mode (`?test=1`) reads nothing, writes nothing and takes no
 * `own`: the render tests always see the product's defaults, and a change made there (the demo's dialog is there in
 * test mode too) never replaces the reader's saved record (Qodo 4e22d2b4).
 */
export function startPrefs(search: string, own: Partial<Prefs> = {}): Readonly<Prefs> {
  const test = new URLSearchParams(search).get(TEST_MODE_PARAM) === '1';
  saving = !test;
  defaults = { ...DEFAULT_PREFS };
  if (!test) for (const k of KEYS) { const v = own[k]; if (v !== undefined && (SPECS[k] as Spec<unknown>).valid(v)) (defaults as Record<PrefKey, unknown>)[k] = v; }
  current = test ? { ...DEFAULT_PREFS } : readPrefs(storage(), defaults);
  for (const k of KEYS) (SPECS[k] as Spec<Prefs[typeof k]>).apply(current[k]);
  return current;
}
