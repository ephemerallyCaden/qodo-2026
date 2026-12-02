// Types for scripts/new-deps-age.mjs, for its tests.
export declare const MIN_AGE_DAYS: number;
export type Lookup = (name: string, version: string) => { published: string; ms: number } | { error: string };
/** The report on a change to the lockfile named `lockfile` at time `now` (ms); `baseText` null means the base has none. */
export declare function check(baseText: string | null, headText: string, now: number, lookup?: Lookup, lockfile?: string): { ok: boolean; report: string };
