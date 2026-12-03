// #204 (U5): the call-chain mission's routes, on top of the bridge contract (./agent.ts, its `chain` kind). The
// agent proposes where a flow starts in a file and the files it goes through next (Commet never parses code:
// it only checks every hop is a real file it sent); the user finds each next file by pointing at its planet
// or the file itself. The chain lives in the server's memory like a quiz; a hop's file is never sent before
// it is found or revealed. A whole chain found clears its files (through the quiz module's one pass write);
// a partial chain writes nothing.
import type { AgentNotFound, AgentUnavailable, NotSendable } from './agent.js';
import type { ChartUnknownHead } from './fog.js';
import type { DirId, FileId, Sha } from '../snapshot/types.js';

/** A chain's length (hops after its start), its neighbourhood (files sent besides the start, import depth), and the misses before a hop is revealed. */
export const CHAIN = { minHops: 2, maxHops: 6, maxFiles: 12, depth: 3, misses: 2 } as const;

/** Where a body is: a planet, or `star` for root files. */
export type Home = DirId | 'star';

/** A step shown: its file and body, the symbol the flow is at there, why it goes on, and its lines at the chain's head. */
export interface ChainStep {
  fileId: FileId;
  path: string;
  home: Home;
  symbol: string;
  why: string;
  /** Whether an import edge (#212) joins it to the step before: the view tags it "import", else "agent says". */
  imported: boolean;
  cite: { startLine: number; endLine: number; lines: string[] };
}

/** The pending hop as the view sees it: where the flow is now, never where it goes. */
export interface HopView {
  /** 1-based, of `hops`. */
  hop: number;
  hops: number;
  prompt: string;
  from: { fileId: FileId; path: string; home: Home; symbol: string };
  /** Misses so far on this hop (a hint after the first; revealed after CHAIN.misses). */
  misses: number;
}

/** `POST /api/chain/start`: exactly these keys. */
export interface ChainStartBody { at: Sha; fileId: FileId }

export type ChainStartResult =
  | { ok: true; chainId: string; at: Sha; start: ChainStep; hop: HopView; recorded?: true }
  /** `no-chain`: the file imports nothing Commet can show the agent, or the agent's chain didn't hold (every hop must be a file it was sent). */
  | { ok: false; error: 'no-chain'; head?: undefined }
  | ChartUnknownHead | AgentUnavailable | NotSendable | AgentNotFound;

/** What the user pointed at: a file (the directory view), a planet, or the star. */
export type HopTarget = { fileId: FileId } | { dirId: DirId } | { star: true };

/** `POST /api/chain/answer`: exactly these keys; `hop` is the pending HopView's. */
export interface ChainAnswerBody { chainId: string; hop: number; target: HopTarget }

export interface ChainDone { passed: boolean; cleared: FileId[]; found: number; hops: number }

export type ChainAnswerResult =
  | {
    ok: true;
    correct: boolean;
    /** After a miss that isn't the last: where to look (its planet, and the import that leads there). */
    hint?: string;
    /** The hop's step, once found or revealed. */
    step?: ChainStep;
    revealed?: true;
    next?: HopView;
    done?: ChainDone;
  }
  | ChartUnknownHead | AgentNotFound;

/**
 * A recorded chain for the public demo (#204, bridge §10): what the real bridge wrote for one showcase file at
 * its head (`npm run demo:record-chain`), with the files it was sent (their blob ids, lines and bodies) and
 * their import edges, so the demo build can check it holds on them. The demo serves it as `POST
 * /api/chain/start` would, and runs the same engine in the page, labelled "recorded".
 */
export interface DemoChain {
  schemaVersion: 'demo-chain.1';
  fileId: FileId;
  path: string;
  files: { fileId: FileId; path: string; blobSha: string; lines: string[]; home: Home }[];
  edges: [number, number][];
  model: string;
  chain: import('./agent.js').AgentChain;
}
