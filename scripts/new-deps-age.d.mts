// Types for scripts/new-deps-age.mjs, for its tests.
export declare const MIN_AGE_DAYS: number;
export type Lookup = (name: string, version: string) => { published: string; ms: number } | { error: string };
/** The report on a lockfile change at time `now` (ms); `baseText` null means the base has no lockfile. */
export declare function check(baseText: string | null, headText: string, now: number, lookup?: Lookup): { ok: boolean; report: string };
