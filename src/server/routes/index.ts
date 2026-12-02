// Every feature the server serves, one line each (R14). A new feature adds its own module here and
// nothing else: startServer builds its route table from this list and gates every route the same way,
// ServerOptions takes each feature's slice from it, and `commet open` wires each one through it.
import { agent } from './agent.js';
import { beacons } from './beacons.js';
import { chain } from './chain.js';
import { chart } from './chart.js';
import { cochange } from './cochange.js';
import { crew } from './crew.js';
import { daily } from './daily.js';
import { debris } from './debris.js';
import { diff } from './diff.js';
import { drill } from './drill.js';
import { drones } from './drones.js';
import { events } from './events.js';
import { imports } from './imports.js';
import { notices } from './notices.js';
import { quiz } from './quiz.js';
import type { Feature, Route, ServerParts, WireContext } from './route.js';
import { state } from './state.js';
import { summary } from './summary.js';
import { tour } from './tour.js';

export const FEATURES = [
  state,
  events,
  chart,
  drones,
  beacons,
  cochange,
  imports,
  crew,
  summary,
  debris,
  diff,
  agent,
  tour,
  notices,
  quiz,
  chain,
  drill,
  daily,
] as const;

type OptionsOf<F> = F extends Feature<infer O> ? O : never;
type Intersection<U> = (U extends unknown ? (u: U) => void : never) extends (i: infer I) => void ? I : never;

/** Every feature's slice of startServer's options, together. */
export type FeatureOptions = Intersection<OptionsOf<(typeof FEATURES)[number]>>;

/** The route table: each path once, in the list's order. Two features claiming one path is a programming error. */
export function routeTable(o: FeatureOptions, server: ServerParts): Map<string, Route> {
  const table = new Map<string, Route>();
  for (const feature of FEATURES) {
    for (const r of feature.routes(o, server)) {
      if (table.has(r.path)) throw new Error(`two routes claim ${r.path}`);
      table.set(r.path, r);
    }
  }
  return table;
}

/**
 * Features' wired slices as one set of options. Two features wiring one option is a programming error, refused
 * as routeTable refuses two routes for one path, never a silent overwrite (Qodo PR #392 4f3a88a4).
 */
export function mergeWired(slices: readonly object[]): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const slice of slices) {
    for (const [key, value] of Object.entries(slice)) {
      if (Object.hasOwn(o, key)) throw new Error(`two features wire ${key}`);
      o[key] = value;
    }
  }
  return o;
}

/** `commet open`'s options for every feature, each from its own `wire`. */
export function wireAll(ctx: WireContext): FeatureOptions {
  return mergeWired(FEATURES.flatMap((feature) => (feature.wire ? [feature.wire(ctx)] : []))) as FeatureOptions;
}
