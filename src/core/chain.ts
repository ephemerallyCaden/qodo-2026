// #204 (U5): the call-chain mission's engine. Pure and isomorphic (the server runs it, the demo runs it in the
// page): a checked chain becomes hops the user finds one at a time by pointing at the next file, or its body.
// A miss gets a hint (the body it's on, and the import that leads there when one does); after CHAIN.misses
// misses the hop is revealed and the chain goes on, but it no longer passes. Passed only when every hop was
// found: then, and only then, the caller clears the chain's files (Rule 6: understanding, never a timer).
import { CHAIN, type ChainDone, type ChainStep, type Home, type HopTarget, type HopView } from './contract/chain.js';
import type { FileId } from './snapshot/types.js';

/** A step of the chain the engine holds: what the view sees once it's found, and nothing more. */
export type Step = ChainStep;

export interface ChainState {
  start: Step;
  hops: readonly Step[];
  /** The pending hop's index into `hops`; `hops.length` once done. */
  at: number;
  /** Misses on the pending hop. */
  misses: number;
  /** Per hop: found by the user (true) or revealed (false); only settled hops have an entry. */
  found: boolean[];
}

export const startChain = (start: Step, hops: readonly Step[]): ChainState => ({ start, hops, at: 0, misses: 0, found: [] });

export const chainDone = (s: ChainState): boolean => s.at >= s.hops.length;

/** Whether `t` points at step `h`: the file itself, or the body it's drawn on. */
export function hits(h: Step, t: HopTarget): boolean {
  if ('fileId' in t) return t.fileId === h.fileId;
  if ('dirId' in t) return h.home !== 'star' && t.dirId === h.home;
  return h.home === 'star';
}

/** The step the flow is at now: the start, or the last settled hop. */
const fromOf = (s: ChainState): Step => (s.at === 0 ? s.start : s.hops[s.at - 1]!);

/** The pending hop as the view may see it: where the flow is, never where it goes. Null once done. */
export function hopView(s: ChainState): HopView | null {
  if (chainDone(s)) return null;
  const f = fromOf(s);
  return {
    hop: s.at + 1, hops: s.hops.length, misses: s.misses,
    prompt: `The flow is at ${f.symbol} in ${f.path}. Where does it go next? Point at the file, or the planet it's on.`,
    from: { fileId: f.fileId, path: f.path, home: f.home, symbol: f.symbol },
  };
}

/** A miss's hint: the body the hop is on (`bodyName`), and the import that leads there when one does. */
export function hintFor(s: ChainState, bodyName: (home: Home) => string): string {
  const h = s.hops[s.at]!, f = fromOf(s);
  const where = h.home === 'star' ? 'It\'s a root file, by the star' : `It's on ${bodyName(h.home)}`;
  return h.imported ? `${where}; ${f.path} imports it.` : `${where}.`;
}

export type HopAnswer =
  | { correct: true; step: Step; state: ChainState }
  | { correct: false; revealed: false; hint: string; state: ChainState }
  | { correct: false; revealed: true; step: Step; state: ChainState };

/** Answers the pending hop. Null when the chain is done. */
export function answerHop(s: ChainState, t: HopTarget, bodyName: (home: Home) => string): HopAnswer | null {
  if (chainDone(s)) return null;
  const h = s.hops[s.at]!;
  if (hits(h, t)) return { correct: true, step: h, state: { ...s, at: s.at + 1, misses: 0, found: [...s.found, true] } };
  const misses = s.misses + 1;
  if (misses < CHAIN.misses) return { correct: false, revealed: false, hint: hintFor(s, bodyName), state: { ...s, misses } };
  return { correct: false, revealed: true, step: h, state: { ...s, at: s.at + 1, misses: 0, found: [...s.found, false] } };
}

/** How a finished chain went: passed only when every hop was found; then it clears the start and every hop's file. */
export function chainResult(s: ChainState): ChainDone {
  const found = s.found.filter(Boolean).length;
  const passed = chainDone(s) && found === s.hops.length;
  const cleared: FileId[] = passed ? [s.start.fileId, ...s.hops.map((h) => h.fileId)] : [];
  return { passed, cleared, found, hops: s.hops.length };
}
