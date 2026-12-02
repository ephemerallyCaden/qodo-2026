// The hardened local server behind `commet open` (R14). The only listener Commet has: 127.0.0.1,
// Host-checked, token-gated data routes, no CORS. Surface: docs/contracts/phase2.md.
import { isUtf8 } from 'node:buffer';
import { createServer, type IncomingMessage, type OutgoingHttpHeaders, type ServerResponse } from 'node:http';
import { API, TOKEN_HEADER, type ChartResult, type DiffQuery, type DiffResult, type LiveEvent, type ResourceEvent, type UnseenQuery, type UnseenResult } from '../core/contract/api.js';
import { beaconTextProblem } from '../core/beacons.js';
import { AGENT_API, AGENT_TIMEOUT_MS, type AgentConsent, type AgentStatus, type SummaryBody, type SummaryResult } from '../core/contract/agent.js';
import type { BeaconAction, BeaconResult, BeaconView } from '../core/contract/beacons.js';
import type { CoChangeView } from '../core/contract/cochange.js';
import { DAILY_API, type DailyView } from '../core/contract/daily.js';
import { DRILL_API } from '../core/contract/drill.js';
import type { CrewDetailQuery, CrewDetailResult, CrewView } from '../core/contract/crew.js';
import type { DebrisDetailQuery, DebrisDetailResult, DebrisView } from '../core/contract/debris.js';
import type { DroneDetailQuery, DroneDetailResult, DroneView } from '../core/contract/drones.js';
import type { ChartAction, FogView } from '../core/contract/fog.js';
import type { ImportView } from '../core/contract/imports.js';
import { TOUR_BODY_MAX, type TourResult, type TourView } from '../core/contract/tour.js';
import { CommetError } from '../core/errors.js';
import { isSha } from '../core/sha.js';
import { BEACONS_FILE } from '../state/beacons.js';
import { CHART_FILE } from '../state/chart.js';
import { readStateBytes } from '../state/io.js';
import { bundleKey, contentType, loadBundle, NO_SNAPSHOT, readBundleFile, STATE_FILES } from './files.js';
import {
  BIND_HOST, hostAllowed, parseAgentConsent, parseBeaconAction, parseChartAction, parseCrewDetailQuery, parseDebrisDetailQuery, parseDiffQuery, parseDroneDetailQuery,
  parseChainAnswer, parseChainStart, parseDrillAnswer, parseDrillFileQuery, parseDrillHint, parseDrillStart, parseQuizAnswer, parseQuizFlag, parseQuizStart, parseSummaryBody,
  parseTourSeenAction, parseUnseenQuery, sameOrigin, tokenMatches,
} from './guard.js';
import type { DrillRoutes } from './drill.js';
import type { QuizRoutes } from './quiz.js';
import { watchState, type StateWatcher } from './watch.js';

export interface ServerOptions {
  /** `<git-common-dir>/commet`, already checked by `stateDir()`. */
  stateDir: string;
  /** The built web bundle, listed once at startup. While it's missing, static requests answer 503 and the API still works. */
  webRoot: string;
  /** 0 picks a free port. */
  port: number;
  token: string;
  /** R5 (#33) fog view. Without it, `GET /api/fog` answers 501. */
  fog?: () => Promise<FogView>;
  /**
   * R5 (#33, #58) chart-state writes. Without it, `POST /api/chart` answers 501. Its result maps to
   * 200 (ok), 409 (an `at` the snapshot doesn't know: refetch) or 400 (any other refusal); a thrown
   * state error is a 500 with its user-facing message only.
   */
  chart?: (action: ChartAction) => Promise<ChartResult>;
  /** #80: the drone view, from the same snapshot/layout pair as the fog. Without it, `GET /api/drones` answers 501. */
  drones?: () => Promise<DroneView>;
  /** #148: one agent session's files and timeline, from the same pair. Without it, `GET /api/drone-detail` answers 501. */
  droneDetail?: (q: DroneDetailQuery) => Promise<DroneDetailResult>;
  /** #79 (R10): the beacon view. Without it, `GET /api/beacons` answers 501. */
  beacons?: () => Promise<BeaconView>;
  /**
   * #79 (R10): one note left on a file. Without it, `POST /api/beacon` answers 501. Its result maps to
   * 200, 409 (an `at` the snapshot doesn't know: refetch) or 400, as a chart write's does.
   */
  beacon?: (action: BeaconAction) => Promise<BeaconResult>;
  /** #211 (R9): the co-change view, from the same pair as the fog. Without it, `GET /api/cochange` answers 501. */
  cochange?: () => Promise<CoChangeView>;
  /** #207: the crew, from the same pair as the fog. Without it, `GET /api/crew` answers 501. */
  crew?: () => Promise<CrewView>;
  /** #207: one crew member's panel, from the same pair. Without it, `GET /api/crew-detail` answers 501. */
  crewDetail?: (q: CrewDetailQuery) => Promise<CrewDetailResult>;
  /** #212 (U14): the import view, from the same pair as the fog. Without it, `GET /api/imports` answers 501. */
  imports?: () => Promise<ImportView>;
  /**
   * #208: one teammate's AI summary, written by the user's own agent (agent bridge §7). Without it,
   * `POST /api/summary` answers 501. Its result maps to 200 (a summary, or a refusal the view explains:
   * the agent unavailable, nothing sendable), 409 (another head) or 404 (not a teammate). `signal` aborts
   * when the client goes away or SUMMARY_TIMEOUT_MS passes, and must stop git and stop waiting on the agent.
   */
  summary?: (body: SummaryBody, signal: AbortSignal) => Promise<SummaryResult>;
  /** Test seam: how long one summary may take (default SUMMARY_TIMEOUT_MS). */
  summaryTimeoutMs?: number;
  /** R13: the debris, from the same pair as the fog. Without it, `GET /api/debris` answers 501. */
  debris?: () => Promise<DebrisView>;
  /** R13: one piece's panel, from the same pair. Without it, `GET /api/debris-detail` answers 501. */
  debrisDetail?: (q: DebrisDetailQuery) => Promise<DebrisDetailResult>;
  /** #75: a planet's or the star's fogged files. Without it, `GET /api/unseen` answers 501. */
  unseen?: (q: UnseenQuery) => Promise<UnseenResult>;
  /**
   * #75: one file's unseen diff. Without it, `GET /api/diff` answers 501. `signal` aborts when the
   * client goes away or DIFF_TIMEOUT_MS passes, and must stop git.
   */
  diff?: (q: DiffQuery, signal: AbortSignal) => Promise<DiffResult>;
  /**
   * #202 (U11): the agent bridge's status and the one-time opt-in, through src/agent/bridge.ts. Without
   * it, `GET /api/agent` and `POST /api/agent/consent` answer 501. The status carries no path.
   */
  agent?: { status: () => Promise<AgentStatus>; consent: (consent: AgentConsent) => Promise<AgentStatus> };
  /** Onboarding O5: whether this repo's first-run tour was seen. Without it, `GET /api/tour` answers 501. */
  tour?: () => Promise<TourView>;
  /** Onboarding O5: records the tour as seen. Without it, `POST /api/tour-seen` answers 501 (after its body is checked). */
  tourSeen?: () => Promise<TourView>;
  /**
   * #203: the quiz (src/server/quiz.ts). Without it, the /api/quiz/* routes answer 501. Bodies and queries are
   * checked here before it sees them; its answers map to 200, 409 (unknown head), 404 (`not-found`: no such file, session,
   * quiz or pending question) or 400 (any other refusal).
   */
  quiz?: QuizRoutes;
  /** #206: incident drills (src/server/drill.ts). Without it, the /api/drill/* routes answer 501; statuses as the quiz's. */
  drill?: DrillRoutes;
  /** #205: today's mission (src/state/daily.ts). Without it, `GET /api/daily` answers 501. */
  daily?: () => Promise<DailyView>;
  /** Test seam: how long one diff may take (default DIFF_TIMEOUT_MS). */
  diffTimeoutMs?: number;
  /** Fallback poll for state changes, in ms (fs.watch is the fast path). */
  pollMs?: number;
  /**
   * Sees every request that failed with a 500, with the route it hit: a contract path such as
   * `/api/snapshot`, or `api` / `static`. Never the URL, headers or body, so never the token.
   */
  onError?: (e: unknown, route: string) => void;
}

export interface CommetServer {
  port: number;
  /** `http://127.0.0.1:<port>/#t=<token>`. Print it once; never log it. */
  url: string;
  /** True when the web bundle wasn't there at startup. */
  webMissing: boolean;
  /** Sends a live event to every open view (#95: how `commet open`'s own rescan went; a failure is also sent to views that connect until one works again). */
  announce(ev: LiveEvent): void;
  close(): Promise<void>;
}

const NO_LAYOUT = 'layout not available yet: run `commet scan` to write it';
const MAX_BODY = 4096;
const MAX_STREAMS = 32;
/** At most this many diffs run at once (#75); past it, 503. */
const MAX_DIFFS = 4;
/** At most this many summaries are read and written at once (#208); past it, 503. The bridge runs one agent call at a time anyway. */
const MAX_SUMMARIES = 2;
/**
 * One summary gets this long (its git reads, and the bridge's call and one retry) before it's dropped with a
 * 503, so stalled ones can't hold every slot (Qodo PR #286 67cb7dcb).
 */
export const SUMMARY_TIMEOUT_MS = 2 * AGENT_TIMEOUT_MS.summary + 30_000;
/** One diff gets this long before git is stopped and the answer is 503. */
export const DIFF_TIMEOUT_MS = 10_000;

/**
 * System design §9's policy plus three hardening directives: only the bundle's own scripts, and
 * `connect-src 'self'` keeps an injected script from sending the token anywhere else. No framing.
 */
const CSP = "default-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; " +
  "object-src 'none'; base-uri 'none'; form-action 'none'";

/** On every response. Deliberately no `Access-Control-*` header of any kind (R14 AC 4). */
const BASE_HEADERS: OutgoingHttpHeaders = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
  'cross-origin-opener-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'content-security-policy': CSP,
};

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

export async function startServer(o: ServerOptions): Promise<CommetServer> {
  const streams = new Set<ServerResponse>();
  let diffs = 0;
  let summaries = 0;
  let port = 0;
  let bundle = await loadBundle(o.webRoot);
  const webMissing = bundle === null;

  const frame = (ev: LiveEvent) => `data: ${JSON.stringify(ev)}\n\n`;
  const broadcast = (ev: LiveEvent) => {
    const line = frame(ev);
    for (const res of streams) res.write(line);
  };
  /** #95: the last rescan failure, until a rescan works again, so a view that connects meanwhile hears it too. */
  let failedRescan: LiveEvent | null = null;

  const routes = new Map<string, { method: 'GET' | 'POST'; handle: Handler }>([
    [API.snapshot, { method: 'GET', handle: async (_req, res) => sendState(res, STATE_FILES.snapshot, NO_SNAPSHOT) }],
    [API.layout, { method: 'GET', handle: async (_req, res) => sendState(res, STATE_FILES.layout, NO_LAYOUT) }],
    [API.fog, {
      method: 'GET',
      handle: async (_req, res) => o.fog
        ? sendJson(res, 200, await o.fog())
        : sendJson(res, 501, { error: 'fog view not available yet: fog lands with R5' }),
    }],
    [API.drones, {
      method: 'GET',
      handle: async (_req, res) => o.drones
        ? sendJson(res, 200, await o.drones())
        : sendJson(res, 501, { error: 'drone view not available' }),
    }],
    [API.droneDetail, { method: 'GET', handle: (req, res) => droneDetail(req, res) }],
    [API.chart, { method: 'POST', handle: (req, res) => chart(req, res) }],
    [API.beacon, { method: 'POST', handle: (req, res) => beacon(req, res) }],
    [API.beacons, {
      method: 'GET',
      handle: async (_req, res) => o.beacons
        ? sendJson(res, 200, await o.beacons())
        : sendJson(res, 501, { error: 'beacon view not available' }),
    }],
    [API.cochange, {
      method: 'GET',
      handle: async (_req, res) => o.cochange
        ? sendJson(res, 200, await o.cochange())
        : sendJson(res, 501, { error: 'co-change view not available' }),
    }],
    [API.imports, {
      method: 'GET',
      handle: async (_req, res) => o.imports
        ? sendJson(res, 200, await o.imports())
        : sendJson(res, 501, { error: 'import view not available' }),
    }],
    [API.crew, {
      method: 'GET',
      handle: async (_req, res) => o.crew
        ? sendJson(res, 200, await o.crew())
        : sendJson(res, 501, { error: 'crew view not available' }),
    }],
    [API.crewDetail, { method: 'GET', handle: (req, res) => crewDetail(req, res) }],
    [AGENT_API.summary, { method: 'POST', handle: (req, res) => summary(req, res) }],
    [API.debris, {
      method: 'GET',
      handle: async (_req, res) => o.debris
        ? sendJson(res, 200, await o.debris())
        : sendJson(res, 501, { error: 'debris view not available' }),
    }],
    [API.debrisDetail, { method: 'GET', handle: (req, res) => debrisDetail(req, res) }],
    [API.events, { method: 'GET', handle: async (req, res) => events(req, res) }],
    [API.unseen, { method: 'GET', handle: (req, res) => unseen(req, res) }],
    [API.diff, { method: 'GET', handle: (req, res) => diff(req, res) }],
    // ---- #202: the agent bridge (docs/contracts/agent-bridge.md §7) ----
    [AGENT_API.agent, {
      method: 'GET',
      handle: async (req, res) => {
        if (!exactPath(req)) return sendJson(res, 400, { ok: false, error: 'takes no query' });
        return o.agent ? sendJson(res, 200, await o.agent.status()) : sendJson(res, 501, { ok: false, error: 'agent bridge not available' });
      },
    }],
    [AGENT_API.agentConsent, { method: 'POST', handle: (req, res) => agentConsent(req, res) }],
    [API.tour, {
      method: 'GET',
      handle: async (req, res) => {
        if (!exactPath(req)) return sendJson(res, 400, { ok: false, error: 'takes no query' }); // as the agent routes
        return o.tour ? sendJson(res, 200, await o.tour()) : sendJson(res, 501, { error: 'tour state not available' });
      },
    }],
    [API.tourSeen, { method: 'POST', handle: (req, res) => tourSeen(req, res) }],
    [AGENT_API.quizStart, { method: 'POST', handle: (req, res) => quizPost(req, res, parseQuizStart, (q, b) => q.start(b)) }],
    [AGENT_API.quizAnswer, { method: 'POST', handle: (req, res) => quizPost(req, res, parseQuizAnswer, (q, b) => q.answer(b)) }],
    [AGENT_API.quizFlag, { method: 'POST', handle: (req, res) => quizPost(req, res, parseQuizFlag, (q, b) => q.flag(b)) }],
    [AGENT_API.quizFile, { method: 'GET', handle: (req, res) => quizFile(req, res) }],
    [AGENT_API.chainStart, { method: 'POST', handle: (req, res) => quizPost(req, res, parseChainStart, (q, b) => q.chainStart(b)) }], // #204
    [AGENT_API.chainAnswer, { method: 'POST', handle: (req, res) => quizPost(req, res, parseChainAnswer, (q, b) => q.chainAnswer(b)) }],
    [DRILL_API.start, { method: 'POST', handle: (req, res) => drillPost(req, res, parseDrillStart, (d, b) => d.start(b)) }],
    [DRILL_API.answer, { method: 'POST', handle: (req, res) => drillPost(req, res, parseDrillAnswer, (d, b) => d.answer(b)) }],
    [DRILL_API.hint, { method: 'POST', handle: (req, res) => drillPost(req, res, parseDrillHint, (d, b) => d.hint(b)) }],
    [DRILL_API.file, { method: 'GET', handle: (req, res) => drillFile(req, res) }],
    [DAILY_API, {
      method: 'GET',
      handle: async (req, res) => {
        if (!exactPath(req)) return sendJson(res, 400, { ok: false, error: 'takes no query' });
        return o.daily ? sendJson(res, 200, await o.daily()) : sendJson(res, 501, { error: 'daily mission not available' });
      },
    }],
  ]);

  /** 200, 409 for a head that isn't the current one (refetch the fog), 404 for an id it doesn't have. */
  const readStatus = (r: UnseenResult | DiffResult | DroneDetailResult | CrewDetailResult | DebrisDetailResult) => (r.ok ? 200 : r.head !== undefined ? 409 : 404);

  /** #148: one session's detail. The query is checked before anything is read; refusals are fixed text. */
  async function droneDetail(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const q = parseDroneDetailQuery(req.url ?? '');
    if (!q) return sendJson(res, 400, { ok: false, error: 'expected exactly key=<session key> and at=<full commit id>' });
    if (!o.droneDetail) return sendJson(res, 501, { ok: false, error: 'not available' });
    const r = await o.droneDetail(q);
    sendJson(res, readStatus(r), r);
  }

  /** #207: one crew member's panel. The query is checked before anything is read; refusals are fixed text. */
  async function crewDetail(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const q = parseCrewDetailQuery(req.url ?? '');
    if (!q) return sendJson(res, 400, { ok: false, error: 'expected exactly person=<person id> and at=<full commit id>' });
    if (!o.crewDetail) return sendJson(res, 501, { ok: false, error: 'not available' });
    const r = await o.crewDetail(q);
    sendJson(res, readStatus(r), r);
  }

  /**
   * #208: one teammate's summary. POST only: it costs the user's agent calls and writes the bridge's cache,
   * so nothing generates it on a GET or a prefetch. The body is checked before anything is read.
   */
  async function summary(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!exactPath(req)) return sendJson(res, 400, { ok: false, error: 'takes no query' }); // as the agent consent route (Qodo PR #286 e8740aea)
    const parsed = await jsonBody(req, res, 'summary requests');
    if (parsed === undefined) return;
    const body = parseSummaryBody(parsed);
    if (!body) return sendJson(res, 400, { ok: false, error: 'expected exactly person=<person id> and at=<full commit id>' });
    if (!o.summary) return sendJson(res, 501, { ok: false, error: 'not available' });
    if (summaries >= MAX_SUMMARIES) return sendJson(res, 503, { ok: false, error: 'a summary is already being written; try again' });
    summaries++;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(new Error('summary timed out')), o.summaryTimeoutMs ?? SUMMARY_TIMEOUT_MS);
    // The client went away before the answer: stop git, stop waiting, and free the slot.
    const gone = () => abort.abort(new Error('client went away'));
    res.on('close', gone);
    try {
      const r = await o.summary(body, abort.signal);
      sendJson(res, r.ok ? 200 : r.error === 'unknown-head' ? 409 : r.error === 'not-found' ? 404 : 200, r);
    } catch (e) {
      if (!abort.signal.aborted) throw e;
      if (!res.destroyed) sendJson(res, 503, { ok: false, error: 'the summary took too long; try again' });
    } finally {
      summaries--;
      clearTimeout(timer);
      res.off('close', gone);
    }
  }

  /** R13: one piece's panel. The query is checked before anything is read; refusals are fixed text. */
  async function debrisDetail(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const q = parseDebrisDetailQuery(req.url ?? '');
    if (!q) return sendJson(res, 400, { ok: false, error: 'expected exactly id=<debris id> and at=<full commit id>' });
    if (!o.debrisDetail) return sendJson(res, 501, { ok: false, error: 'not available' });
    const r = await o.debrisDetail(q);
    sendJson(res, readStatus(r), r);
  }

  async function unseen(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const q = parseUnseenQuery(req.url ?? '');
    if (!q) return sendJson(res, 400, { ok: false, error: 'expected exactly home=<planet id>|star and at=<full commit id>' });
    if (!o.unseen) return sendJson(res, 501, { ok: false, error: 'not available' });
    const r = await o.unseen(q);
    sendJson(res, readStatus(r), r);
  }

  async function diff(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const q = parseDiffQuery(req.url ?? '');
    if (!q) return sendJson(res, 400, { ok: false, error: 'expected exactly fileId=<file id> and at=<full commit id>' });
    if (!o.diff) return sendJson(res, 501, { ok: false, error: 'not available' });
    if (diffs >= MAX_DIFFS) return sendJson(res, 503, { ok: false, error: 'too many diffs at once; try again' });
    diffs++;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(new Error('diff timed out')), o.diffTimeoutMs ?? DIFF_TIMEOUT_MS);
    // The client went away before the answer: stop git.
    const gone = () => abort.abort(new Error('client went away'));
    res.on('close', gone);
    try {
      const r = await o.diff(q, abort.signal);
      sendJson(res, readStatus(r), r);
    } catch (e) {
      if (!abort.signal.aborted) throw e;
      if (!res.destroyed) sendJson(res, 503, { ok: false, error: 'the diff took too long' });
    } finally {
      diffs--;
      clearTimeout(timer);
      res.off('close', gone);
    }
  }

  /** #203: a quiz answer's status (see ServerOptions.quiz). */
  const quizStatus = (r: { ok: boolean; error?: string; head?: string | undefined }) => (r.ok ? 200 : r.head !== undefined ? 409 : r.error === 'not-found' ? 404 : 400);

  /** #203: one quiz write. The body is checked exactly before the quiz module sees it; refusals are fixed text. */
  async function quizPost<B>(req: IncomingMessage, res: ServerResponse, parse: (v: unknown) => B | null,
    run: (q: QuizRoutes, body: B) => Promise<{ ok: boolean; error?: string; head?: string | undefined }>): Promise<void> {
    const parsed = await jsonBody(req, res, 'quiz requests');
    if (parsed === undefined) return;
    const body = parse(parsed);
    if (!body) return sendJson(res, 400, { ok: false, error: 'not a quiz request' });
    if (!o.quiz) return sendJson(res, 501, { ok: false, error: 'the quiz is not available' });
    const r = await run(o.quiz, body);
    sendJson(res, quizStatus(r), r);
  }

  /** #206: one drill write. The body is checked exactly first; the answers map as the quiz's do. */
  async function drillPost<B>(req: IncomingMessage, res: ServerResponse, parse: (v: unknown) => B | null,
    run: (d: DrillRoutes, body: B) => Promise<{ ok: boolean; error?: string; head?: string | undefined }>): Promise<void> {
    const parsed = await jsonBody(req, res, 'drill requests');
    if (parsed === undefined) return;
    const body = parse(parsed);
    if (!body) return sendJson(res, 400, { ok: false, error: 'not a drill request' });
    if (!o.drill) return sendJson(res, 501, { ok: false, error: 'drills are not available' });
    const r = await run(o.drill, body);
    sendJson(res, quizStatus(r), r);
  }

  /** #206: the bugged copy, read-only, from server memory. */
  async function drillFile(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const id = parseDrillFileQuery(req.url ?? '');
    if (!id) return sendJson(res, 400, { ok: false, error: 'expected exactly drillId=<drill id>' });
    if (!o.drill) return sendJson(res, 501, { ok: false, error: 'drills are not available' });
    const r = await o.drill.file(id);
    sendJson(res, quizStatus(r), r);
  }

  /** #203: a file's lines at HEAD for pointing at a line, under what may be sent to the agent. */
  async function quizFile(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const q = parseDiffQuery(req.url ?? '');
    if (!q) return sendJson(res, 400, { ok: false, error: 'expected exactly fileId=<file id> and at=<full commit id>' });
    if (!o.quiz) return sendJson(res, 501, { ok: false, error: 'the quiz is not available' });
    const r = await o.quiz.file(q);
    sendJson(res, quizStatus(r), r);
  }

  async function sendState(res: ServerResponse, name: string, missing: string): Promise<void> {
    const body = await readStateBytes(o.stateDir, name);
    if (body === null) return sendJson(res, 404, { error: missing });
    send(res, 200, body, 'application/json; charset=utf-8');
  }

  /**
   * A write's JSON body (`what` names it in the refusals), or undefined once a refusal was sent: 415, 413 or 400.
   * Bytes that aren't UTF-8 are refused (#184): decoding them would turn each into U+FFFD, so a note
   * would be stored rewritten, not as sent.
   */
  async function jsonBody(req: IncomingMessage, res: ServerResponse, what: string, limit = MAX_BODY): Promise<unknown> {
    const type = (req.headers['content-type'] ?? '').split(';', 1)[0]!.trim().toLowerCase();
    if (type !== 'application/json') return void sendJson(res, 415, { ok: false, error: `${what} are application/json` });
    const raw = await readBody(req, limit);
    if (raw === null) return void sendJson(res, 413, { ok: false, error: `${what} are at most ${limit} bytes` }, { connection: 'close' });
    if (!isUtf8(raw)) return void sendJson(res, 400, { ok: false, error: 'body is not UTF-8' });
    try {
      return JSON.parse(raw.toString('utf8'));
    } catch {
      return void sendJson(res, 400, { ok: false, error: 'body is not JSON' });
    }
  }

  async function chart(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const parsed = await jsonBody(req, res, 'chart actions');
    if (parsed === undefined) return;
    const action = parseChartAction(parsed);
    if (!action) return sendJson(res, 400, { ok: false, error: 'not a chart action' });
    if (!o.chart) return sendJson(res, 501, { ok: false, error: 'chart writes are not implemented yet (R5)' } satisfies ChartResult);
    const result = await o.chart(action);
    // No event here: the write changes chart.json, which the watcher announces to every view, the
    // same as a `commet chart` run while the view is open.
    // 409 Conflict: the action names a head this snapshot doesn't know (#58); the view refetches and asks again.
    sendJson(res, result.ok ? 200 : result.head !== undefined ? 409 : 400, result);
  }

  /**
   * #79: one note. The text is user input: checked here, and again where it's stored, against one
   * rule (beaconTextProblem), refused rather than rewritten, and only ever echoed back as JSON data.
   */
  async function beacon(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const parsed = await jsonBody(req, res, 'beacons');
    if (parsed === undefined) return;
    const action = parseBeaconAction(parsed);
    if (!action) return sendJson(res, 400, { ok: false, error: 'not a beacon' });
    const problem = beaconTextProblem(action.text);
    if (problem) return sendJson(res, 400, { ok: false, error: problem });
    if (!o.beacon) return sendJson(res, 501, { ok: false, error: 'beacon writes are not available' } satisfies BeaconResult);
    const result = await o.beacon(action);
    // No event here either: the watcher announces the beacons.json change to every view.
    sendJson(res, result.ok ? 200 : result.head !== undefined ? 409 : 400, result);
  }

  /**
   * #202: the one-time opt-in, from the view's consent card. A write: same gates as every route, plus
   * an exact `{ consent }` JSON body (a form post can't send application/json without a preflight,
   * which no CORS header ever answers).
   */
  async function agentConsent(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!exactPath(req)) return sendJson(res, 400, { ok: false, error: 'takes no query' });
    const parsed = await jsonBody(req, res, 'consent answers');
    if (parsed === undefined) return;
    const consent = parseAgentConsent(parsed);
    if (!consent) return sendJson(res, 400, { ok: false, error: 'expected exactly {"consent": "granted"|"declined"}' });
    if (!o.agent) return sendJson(res, 501, { ok: false, error: 'agent bridge not available' });
    sendJson(res, 200, await o.agent.consent(consent));
  }

  /**
   * Onboarding O5: the tour ended, so it isn't started on its own again. No query string, and the body is
   * exactly `{"seen":true}` (at most TOUR_BODY_MAX bytes), refused otherwise; nothing it sent is echoed back.
   */
  async function tourSeen(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!exactPath(req)) return sendJson(res, 400, { ok: false, error: 'takes no query' });
    const parsed = await jsonBody(req, res, 'tour actions', TOUR_BODY_MAX);
    if (parsed === undefined) return;
    if (!parseTourSeenAction(parsed)) return sendJson(res, 400, { ok: false, error: 'not a tour action' } satisfies TourResult);
    if (!o.tourSeen) return sendJson(res, 501, { ok: false, error: 'tour state not available' } satisfies TourResult);
    sendJson(res, 200, { ok: true, tour: await o.tourSeen() } satisfies TourResult);
  }

  async function events(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (streams.size >= MAX_STREAMS) return sendJson(res, 503, { error: 'too many open event streams' });
    res.writeHead(200, { ...BASE_HEADERS, 'content-type': 'text/event-stream; charset=utf-8' });
    res.write(': commet live updates\n\n');
    if (failedRescan) res.write(frame(failedRescan));
    streams.add(res);
    req.socket.setTimeout(0);
    res.on('close', () => streams.delete(res));
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // 421 Misdirected Request: this server doesn't answer for that authority (system design §9).
    if (!hostAllowed(req.headers.host, port)) return sendText(res, 421, 'host not allowed');
    const target = req.url ?? '';
    // Origin-form only: absolute-form (`GET http://…`) and `*` targets are proxy and OPTIONS forms.
    if (!target.startsWith('/')) return sendText(res, 400, 'bad request target');
    const pathname = target.split(/[?#]/, 1)[0]!;
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      if (!sameOrigin(header(req, 'origin'), header(req, 'sec-fetch-site'), port)) {
        return sendJson(res, 403, { error: 'cross-origin request refused' });
      }
      if (!tokenMatches(req.headers[TOKEN_HEADER], o.token)) return sendJson(res, 401, { error: `missing or wrong ${TOKEN_HEADER}` });
      const route = routes.get(pathname);
      if (!route) return sendJson(res, 404, { error: 'no such route' });
      if (req.method !== route.method) return sendJson(res, 405, { error: 'method not allowed' }, { allow: route.method });
      return route.handle(req, res);
    }
    if (req.method !== 'GET') return sendText(res, 405, 'method not allowed', { allow: 'GET' });
    const key = bundleKey(pathname);
    if (key === null) return sendText(res, 400, 'bad path encoding');
    bundle ??= await loadBundle(o.webRoot);
    if (bundle === null) {
      return sendText(res, 503, "Commet's web view isn't built yet (dist/web is missing). The data API is running; build the view, then reload.");
    }
    const file = bundle.get(key);
    const body = file === undefined ? null : await readBundleFile(file);
    if (file === undefined || body === null) return sendText(res, 404, 'not found');
    send(res, 200, body, contentType(file));
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e: unknown) => {
      const pathname = (req.url ?? '').split(/[?#]/, 1)[0]!;
      o.onError?.(e, routes.has(pathname) ? pathname : pathname.startsWith('/api') ? 'api' : 'static');
      if (res.headersSent) return void res.destroy();
      // CommetError messages are written for users and carry no paths; anything else stays generic.
      sendJson(res, 500, { error: e instanceof CommetError ? e.message : 'internal error' });
    });
  });
  // Nothing upgrades or tunnels through this server.
  server.on('upgrade', (_req, socket) => socket.destroy());
  server.on('connect', (_req, socket) => socket.destroy());

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen({ host: BIND_HOST, port: o.port, exclusive: true }, () => {
      server.off('error', reject);
      resolve();
    });
  });
  const addr = server.address();
  if (addr === null || typeof addr === 'string' || addr.address !== BIND_HOST) {
    server.close();
    throw new Error('refusing to serve: the listener is not on 127.0.0.1');
  }
  port = addr.port;

  // The head fog events name when the fog itself can't be computed.
  const initial = await readStateBytes(o.stateDir, STATE_FILES.snapshot).catch(() => null);
  let lastHead = (initial && liveEvent(STATE_FILES.snapshot, initial)?.head) || null;

  let watcher: StateWatcher;
  try {
    watcher = await watchState(o.stateDir, [...Object.values(STATE_FILES), CHART_FILE, BEACONS_FILE], (name, body, change) => {
      // Chart state changed, went away, or turned unreadable or readable again, from this server, a
      // `commet chart` run or by hand: the fog changed, or now fails. Either way the view refetches;
      // a failed fog read still announces, at the last head, so the view can show the state error.
      if (name === CHART_FILE) {
        if (o.fog) o.fog().then((f) => broadcast({ type: 'fog', head: f.head }), () => lastHead && broadcast({ type: 'fog', head: lastHead }));
        return;
      }
      // Beacons changed (#79), from this server or `commet beacon`: the same, for the beacon view.
      if (name === BEACONS_FILE) {
        if (o.beacons) o.beacons().then((b) => broadcast({ type: 'beacons', head: b.head }), () => lastHead && broadcast({ type: 'beacons', head: lastHead }));
        return;
      }
      // A snapshot or layout that vanished or can't be read has nothing to announce: its GET route reports it.
      const ev = change === 'changed' && body && liveEvent(name, body);
      if (!ev) return;
      if (ev.type === 'snapshot') lastHead = ev.head;
      broadcast(ev);
      // The fog view is derived from the snapshot, so it changed too.
      if (ev.type === 'snapshot' && o.fog) broadcast({ type: 'fog', head: ev.head });
    }, o.pollMs);
  } catch (e) {
    server.close();
    throw e;
  }

  return {
    port,
    url: `http://${BIND_HOST}:${port}/#t=${o.token}`,
    webMissing,
    announce: (ev) => {
      if (ev.type === 'rescan') failedRescan = ev.ok ? null : ev;
      broadcast(ev);
    },
    close: () => new Promise<void>((resolve) => {
      watcher.close();
      for (const res of streams) res.end();
      streams.clear();
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}

/** The LiveEvent for a changed state file, or null when its head can't be read (nothing to announce). */
function liveEvent(name: string, body: Buffer): ResourceEvent | null {
  let doc: unknown;
  try {
    doc = JSON.parse(body.toString('utf8'));
  } catch {
    return null;
  }
  const d = doc as { repo?: { head?: unknown }; source?: { head?: unknown } } | null;
  const [type, head] = name === STATE_FILES.snapshot ? ['snapshot', d?.repo?.head] as const : ['layout', d?.source?.head] as const;
  return isSha(head) ? { type, head } : null;
}

/** Whether the request target is the bare route: no query string or fragment. */
const exactPath = (req: IncomingMessage) => !/[?#]/.test(req.url ?? '');

function header(req: IncomingMessage, name: string): string | undefined {
  const v = req.headers[name];
  return Array.isArray(v) ? v.join(',') : v;
}

/** The body, or null once it passes `limit` bytes (declared or actual). */
function readBody(req: IncomingMessage, limit: number): Promise<Buffer | null> {
  if (Number(req.headers['content-length'] ?? 0) > limit) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        req.removeAllListeners('data');
        req.pause();
        resolve(null);
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function send(res: ServerResponse, status: number, body: Buffer | string, type: string, extra: OutgoingHttpHeaders = {}): void {
  const buf = typeof body === 'string' ? Buffer.from(body) : body;
  res.writeHead(status, { ...BASE_HEADERS, ...extra, 'content-type': type, 'content-length': buf.length });
  res.end(buf);
}

function sendJson(res: ServerResponse, status: number, value: unknown, extra: OutgoingHttpHeaders = {}): void {
  send(res, status, JSON.stringify(value), 'application/json; charset=utf-8', extra);
}

function sendText(res: ServerResponse, status: number, text: string, extra: OutgoingHttpHeaders = {}): void {
  send(res, status, `${text}\n`, 'text/plain; charset=utf-8', extra);
}
