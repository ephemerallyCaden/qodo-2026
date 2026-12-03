// The view's data source. Live: the hardened local server (#32), every request carrying the
// per-launch token in TOKEN_HEADER (contract). Nothing here talks to any other origin.
import { API, STAR_HOME, TOKEN_HEADER, type ChartResult, type DiffResult, type LiveEvent, type UnseenResult } from '../../../src/core/contract/api.js';
import { AGENT_API, type SummaryResult } from '../../../src/core/contract/agent.js';
import type { BeaconAction, BeaconResult, BeaconView } from '../../../src/core/contract/beacons.js';
import type { CoChangeView } from '../../../src/core/contract/cochange.js';
import { DAILY_API, type DailyView } from '../../../src/core/contract/daily.js';
import { DRILL_API, type DrillAnswerBody, type DrillAnswerResult, type DrillFileResult, type DrillHintBody, type DrillHintResult, type DrillStartBody, type DrillStartResult } from '../../../src/core/contract/drill.js';
import { checkDrillAnswer, checkDrillFile, checkDrillHint, checkDrillStart } from '../drill/check.js';
import type { ImportView } from '../../../src/core/contract/imports.js';
import type { ChartAction, FogView } from '../../../src/core/contract/fog.js';
import type { CrewDetailResult, CrewView } from '../../../src/core/contract/crew.js';
import type { DebrisDetailResult, DebrisId, DebrisView } from '../../../src/core/contract/debris.js';
import type { DroneDetailResult, DroneView } from '../../../src/core/contract/drones.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import type { NoticesView } from '../../../src/core/contract/notices.js';
import type { TourView } from '../../../src/core/contract/tour.js';
import type { ChainAnswerBody, ChainAnswerResult, ChainStartBody, ChainStartResult } from '../../../src/core/contract/chain.js';
import type { QuizAnswerBody, QuizAnswerResult, QuizFileResult, QuizFlagBody, QuizFlagResult, QuizStartBody, QuizStartResult } from '../../../src/core/contract/quiz.js';
import type { DirId, FileId, PersonId, SessionKey, Sha } from '../../../src/core/snapshot/types.js';
import { checkChainAnswer, checkChainStart } from '../chain/check.js';
import { checkCoChange } from '../cochange/check.js';
import { checkImports } from '../connections/check.js';
import { checkCrew, checkCrewDetail, checkSummaryResult } from '../crew/check.js';
import { checkDebris, checkDebrisDetail } from '../debris/check.js';
import { checkDroneDetail, checkDrones, checkNotices, checkNoticesResult } from '../drones/check.js';
import { checkDaily, checkQuizAnswer, checkQuizFile, checkQuizFlag, checkQuizStart } from '../mission/check.js';
import { checkBeaconResult, checkBeacons } from '../model/beacons.js';
import { checkChartResult, checkDiff, checkFog, checkLayout, checkTreeSource, checkUnseen, type Checked } from '../model/validate.js';
import { checkTour, checkTourResult } from '../tour/check.js';
import type { TreeSource } from '../tree/model.js';
import { EventStreamParser } from './sse.js';

/** A failure the view shows as text: a title and the reasons (AC9: a readable error, never a blank canvas). */
export class ViewError extends Error {
  constructor(readonly title: string, readonly detail: readonly string[] = []) {
    super([title, ...detail].join('\n'));
  }
}

/**
 * #203: the quiz routes (docs/contracts/agent-bridge.md §7). Refusals come back as answers, never thrown;
 * a generation takes about 30 s, and nothing here is ever prefetched (it costs an agent call).
 */
export interface QuizClient {
  start(body: QuizStartBody): Promise<QuizStartResult>;
  answer(body: QuizAnswerBody): Promise<QuizAnswerResult>;
  flag(body: QuizFlagBody): Promise<QuizFlagResult>;
  /** A file's lines at the head the view shows, for pointing at a line. */
  file(fileId: FileId, at: Sha): Promise<QuizFileResult>;
}

/** #206: the drill routes. Refusals come back as answers, never thrown. */
export interface DrillClient {
  start(body: DrillStartBody): Promise<DrillStartResult>;
  answer(body: DrillAnswerBody): Promise<DrillAnswerResult>;
  hint(body: DrillHintBody): Promise<DrillHintResult>;
  /** The bugged copy, read-only, once the file step is answered. */
  file(drillId: string): Promise<DrillFileResult>;
}

/** #204: the call-chain routes. */
export interface ChainClient {
  start(body: ChainStartBody): Promise<ChainStartResult>;
  answer(body: ChainAnswerBody): Promise<ChainAnswerResult>;
}

export interface DataClient {
  layout(): Promise<LayoutV1>;
  /** The fog view. The view accepts it but doesn't draw fog yet (#30 scope); a failure is shown, not fatal. */
  fog(): Promise<FogView>;
  /** Follows live updates until the returned stop() is called. */
  follow(onEvent: (ev: LiveEvent) => void, onStatus: (status: string) => void): () => void;
  /** #80: every agent session, placed on a body where it can be. A failure is announced, not fatal. */
  drones(): Promise<DroneView>;
  /** #148: one agent session's files and timeline at the head the view shows; a refusal comes back, not thrown. */
  droneDetail(key: SessionKey, at: Sha): Promise<DroneDetailResult>;
  /** #207: the crew, one entry per human author in the window, by person id. A failure is announced, not fatal. */
  crew(): Promise<CrewView>;
  /** #207: one crew member's planets and files at the head the view shows; a refusal comes back, not thrown. */
  crewDetail(person: PersonId, at: Sha): Promise<CrewDetailResult>;
  /**
   * #208: one teammate's AI summary at the head the view shows, written by the user's own agent. Asked only
   * when the user presses the panel's button (it costs an agent call); a refusal comes back, not thrown.
   */
  summary(person: PersonId, at: Sha): Promise<SummaryResult>;
  /** R13: the repo's stale work, one piece per item, by id. A failure is announced, not fatal. */
  debris(): Promise<DebrisView>;
  /** R13: one piece's panel at the head the view shows; a refusal comes back, not thrown. */
  debrisDetail(id: DebrisId, at: Sha): Promise<DebrisDetailResult>;
  /** #75: the fogged files of a planet (null: the star) at the head the view shows; a refusal comes back, not thrown. */
  unseen(home: DirId | null, at: Sha): Promise<UnseenResult>;
  /** #75: a file's unseen diff at the head the view shows. Held in memory only, never stored. */
  diff(fileId: FileId, at: Sha): Promise<DiffResult>;
  /** #75: one chart write; the answer carries the new fog, or a refusal. */
  chart(action: ChartAction): Promise<ChartResult>;
  /** #79: the captain's log beacons at the server's head. A failure is announced, not fatal. */
  beacons(): Promise<BeaconView>;
  /** #79: leaves one note on a file; the answer carries the new beacon view, or a refusal. */
  beacon(action: BeaconAction): Promise<BeaconResult>;
  /** #211: co-change links and the missing-pair flags at the server's head. A failure is announced, not fatal. */
  cochange(): Promise<CoChangeView>;
  /** #212: the import edges behind the connections panel, at the server's head. A failure is said in the panel, not fatal. */
  imports(): Promise<ImportView>;
  /**
   * #209: the snapshot's folder and file paths at the server's head, for the directory view (from the
   * snapshot route; nothing else of the snapshot is kept). A failure is said in the tree, not fatal.
   */
  files(): Promise<TreeSource>;
  /**
   * Onboarding O5: whether this repo's first-run tour was seen; null from a server that keeps no such flag
   * (501). Without it, or on null, the tour is never started on its own.
   */
  tour?(): Promise<TourView | null>;
  /** Onboarding O5: records that the tour was seen (it ended, finished or skipped); null as for `tour`, a refusal thrown. */
  tourSeen?(): Promise<TourView | null>;
  /** #213 AC 2: whether new agent sessions are offered for a debrief; null from a server that keeps no such switch (501). */
  notices?(): Promise<NoticesView | null>;
  /** #213 AC 2: switches that offer on or off (kept in notices.json); null as for `notices`, a refusal thrown. */
  setNotices?(debrief: boolean): Promise<NoticesView | null>;
  /** #203: missions. Absent where there is no quiz (the dev fixtures): the view says missions need `commet open`. */
  quiz?: QuizClient;
  /** #206: incident drills. Absent where there are none (the dev fixtures). */
  drill?: DrillClient;
  /** #204: call-chain missions; absent where there are none (the dev fixtures). */
  chain?: ChainClient;
  /** #205: today's mission at the server's head, for its local date. Absent: no chip. */
  daily?(): Promise<DailyView>;
}

const HINTS: Record<number, string> = {
  401: 'The server refused the token. Open the exact URL that `commet open` printed.',
  403: 'The server refused this page. Open the exact URL that `commet open` printed.',
  404: 'Nothing there yet. Run `commet scan` in the repository, then reload.',
};

/** The longest server message shown; the server's own are one short line. */
const MAX_MESSAGE = 300;

/**
 * The error for a non-OK answer: the hint for its status when there is one, else the server's own
 * message for users (a state error says what to run, #64). Only a short single-line string
 * `error` field is shown.
 */
export const httpError = (path: string, status: number, body = ''): ViewError => {
  const hint = HINTS[status];
  if (hint) return new ViewError(`${path} answered ${status}.`, [hint]);
  let message: unknown = null;
  try { message = (JSON.parse(body) as { error?: unknown } | null)?.error; } catch { /* not JSON: the status alone */ }
  const ok = typeof message === 'string' && message.length > 0 && message.length <= MAX_MESSAGE && !/\p{Cc}/u.test(message);
  return new ViewError(`${path} answered ${status}.`, ok ? [message as string] : []);
};

/** Parses and checks a document; throws a ViewError that lists what is wrong. Shared with the demo client (web/src/demo). */
export function parseChecked<T>(text: string, what: string, source: string, check: (v: unknown) => Checked<T>): T {
  let v: unknown;
  try { v = JSON.parse(text); } catch { throw new ViewError(`The ${what} from ${source} is not JSON.`); }
  const c = check(v);
  if (!c.ok) throw new ViewError(`The ${what} from ${source} is invalid.`, c.errors);
  return c.value;
}
export const parseLayout = (text: string, source: string): LayoutV1 => parseChecked(text, 'layout', source, checkLayout);
export const parseFog = (text: string, source: string): FogView => parseChecked(text, 'fog view', source, checkFog);
export const parseDrones = (text: string, source: string): DroneView => parseChecked(text, 'drone view', source, checkDrones);
export const parseCrew = (text: string, source: string): CrewView => parseChecked(text, 'crew view', source, checkCrew);
export const parseBeacons = (text: string, source: string): BeaconView => parseChecked(text, 'beacon view', source, checkBeacons);
export const parseDebris = (text: string, source: string): DebrisView => parseChecked(text, 'debris view', source, checkDebris);
export const parseCoChange = (text: string, source: string): CoChangeView => parseChecked(text, 'co-change view', source, checkCoChange);
export const parseImports = (text: string, source: string): ImportView => parseChecked(text, 'import view', source, checkImports);
export const parseTreeSource = (text: string, source: string): TreeSource => parseChecked(text, 'file list', source, checkTreeSource);
export const parseTour = (text: string, source: string): TourView => parseChecked(text, 'tour state', source, checkTour);

/** Statuses whose JSON body is an answer the view acts on (a refusal it can explain), not an error. */
const ANSWERS = [200, 400, 404, 409];

const RETRY_MS = [1000, 2000, 5000, 10_000, 30_000];
/** How long a tour request (O5) may take before it's given up as no answer. */
export const TOUR_TIMEOUT_MS = 5000;

export function serverClient(token: string): DataClient {
  // Every request: the token header, no caching, same origin only, no redirects.
  const init = { headers: { [TOKEN_HEADER]: token }, cache: 'no-store', credentials: 'same-origin', redirect: 'error' } as const;
  /** One request; an unreachable server is a readable error, named by `label` (the route, never its query). */
  const send = async (path: string, label: string, extra: RequestInit = {}): Promise<Response> => {
    try {
      return await fetch(path, { ...init, ...extra });
    } catch {
      throw new ViewError(`Couldn't reach the Commet server for ${label}.`, ['Is `commet open` still running?']);
    }
  };
  const get = async (path: string): Promise<string> => {
    const res = await send(path, path);
    if (!res.ok) throw httpError(path, res.status, await res.text().catch(() => ''));
    return res.text();
  };
  /** A route whose refusals are answers: their body is parsed and checked like a success. */
  const answer = async <T>(path: string, label: string, what: string, check: (v: unknown) => Checked<T>, post?: string): Promise<T> => {
    const res = await send(path, label, post === undefined ? {}
      : { method: 'POST', headers: { ...init.headers, 'content-type': 'application/json' }, body: post });
    if (!ANSWERS.includes(res.status)) {
      // The server's own fixed text (busy, too slow, a state error) says more than the status.
      const said = await res.json().then((b: unknown) => (b as { error?: unknown } | null)?.error, () => undefined);
      const e = httpError(label, res.status);
      throw typeof said === 'string' && said.length <= 200 ? new ViewError(e.title, [said, ...e.detail]) : e;
    }
    return parseChecked(await res.text(), what, label, check);
  };
  /**
   * O5: one tour request, time-boxed: its status and its whole body, read whatever the status (an unread body
   * keeps the request open, and visual-proof waits for network quiet). Nothing back within TOUR_TIMEOUT_MS aborts
   * it and is a failure, said as one (Qodo 44d7cd16, #313): never the "no flag kept" of a 501 (Rule 8), so a read
   * that timed out is said in the status line and a write isn't taken as done.
   */
  const tourRequest = async (path: string, extra: RequestInit = {}): Promise<{ status: number; text: string }> => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TOUR_TIMEOUT_MS);
    try {
      const res = await send(path, path, { ...extra, signal: abort.signal });
      return { status: res.status, text: await res.text() };
    } catch (e) {
      if (abort.signal.aborted) throw new ViewError(`${path} didn't answer within ${TOUR_TIMEOUT_MS / 1000} s.`, ['the server is busy or stopped; this can be tried again']);
      throw e;
    } finally {
      clearTimeout(timer);
    }
  };
  return {
    layout: async () => parseLayout(await get(API.layout), API.layout),
    fog: async () => parseFog(await get(API.fog), API.fog),
    drones: async () => parseDrones(await get(API.drones), API.drones),
    droneDetail: (key, at) => answer(`${API.droneDetail}?${new URLSearchParams({ key, at })}`, API.droneDetail, 'session detail', checkDroneDetail),
    crew: async () => parseCrew(await get(API.crew), API.crew),
    crewDetail: (person, at) => answer(`${API.crewDetail}?${new URLSearchParams({ person, at })}`, API.crewDetail, 'crew detail', checkCrewDetail),
    summary: (person, at) => answer(AGENT_API.summary, AGENT_API.summary, 'summary', checkSummaryResult, JSON.stringify({ person, at })),
    debris: async () => parseDebris(await get(API.debris), API.debris),
    debrisDetail: (id, at) => answer(`${API.debrisDetail}?${new URLSearchParams({ id, at })}`, API.debrisDetail, 'debris detail', checkDebrisDetail),
    unseen: (home, at) => answer(`${API.unseen}?${new URLSearchParams({ home: home ?? STAR_HOME, at })}`, API.unseen, 'unseen list', checkUnseen),
    diff: (fileId, at) => answer(`${API.diff}?${new URLSearchParams({ fileId, at })}`, API.diff, 'diff', checkDiff),
    chart: (action) => answer(API.chart, API.chart, 'chart answer', checkChartResult, JSON.stringify(action)),
    beacons: async () => parseBeacons(await get(API.beacons), API.beacons),
    beacon: (action) => answer(API.beacon, API.beacon, 'beacon answer', checkBeaconResult, JSON.stringify(action)),
    cochange: async () => parseCoChange(await get(API.cochange), API.cochange),
    imports: async () => parseImports(await get(API.imports), API.imports),
    files: async () => parseTreeSource(await get(API.snapshot), API.snapshot),
    // O5: a server without the flag (501, as the render tests' and visual proofs' own) has nothing to say: null
    tour: async () => {
      const got = await tourRequest(API.tour);
      if (got.status === 501) return null;
      if (got.status !== 200) throw httpError(API.tour, got.status, got.text);
      return parseTour(got.text, API.tour);
    },
    tourSeen: async () => {
      const got = await tourRequest(API.tourSeen, { method: 'POST', headers: { ...init.headers, 'content-type': 'application/json' }, body: JSON.stringify({ seen: true }) });
      if (got.status === 501) return null;
      if (got.status !== 200 && got.status !== 400) throw httpError(API.tourSeen, got.status, got.text);
      const r = parseChecked(got.text, 'tour answer', API.tourSeen, checkTourResult);
      if (!r.ok) throw new ViewError(`${API.tourSeen} refused the write.`, [r.error]);
      return r.tour;
    },
    // #213 AC 2: the debrief notice's switch, time-boxed like the tour's flag; a server without it (501) answers null
    notices: async () => {
      const got = await tourRequest(API.notices);
      if (got.status === 501) return null;
      if (got.status !== 200) throw httpError(API.notices, got.status, got.text);
      return parseChecked(got.text, 'notice settings', API.notices, checkNotices);
    },
    setNotices: async (debrief) => {
      const got = await tourRequest(API.noticesSet, { method: 'POST', headers: { ...init.headers, 'content-type': 'application/json' }, body: JSON.stringify({ debrief }) });
      if (got.status === 501) return null;
      if (got.status !== 200 && got.status !== 400) throw httpError(API.noticesSet, got.status, got.text);
      const r = parseChecked(got.text, 'notice settings answer', API.noticesSet, checkNoticesResult);
      if (!r.ok) throw new ViewError(`${API.noticesSet} refused the write.`, [r.error]);
      return r.notices;
    },
    daily: async () => parseChecked(await get(DAILY_API), 'daily mission', DAILY_API, checkDaily),
    drill: {
      start: (body) => answer(DRILL_API.start, DRILL_API.start, 'drill', checkDrillStart, JSON.stringify(body)),
      answer: (body) => answer(DRILL_API.answer, DRILL_API.answer, 'drill answer', checkDrillAnswer, JSON.stringify(body)),
      hint: (body) => answer(DRILL_API.hint, DRILL_API.hint, 'drill hint', checkDrillHint, JSON.stringify(body)),
      file: (drillId) => answer(`${DRILL_API.file}?${new URLSearchParams({ drillId })}`, DRILL_API.file, 'drill file', checkDrillFile),
    },
    quiz: {
      start: (body) => answer(AGENT_API.quizStart, AGENT_API.quizStart, 'quiz', checkQuizStart, JSON.stringify(body)),
      answer: (body) => answer(AGENT_API.quizAnswer, AGENT_API.quizAnswer, 'quiz answer', checkQuizAnswer, JSON.stringify(body)),
      flag: (body) => answer(AGENT_API.quizFlag, AGENT_API.quizFlag, 'quiz answer', checkQuizFlag, JSON.stringify(body)),
      file: (fileId, at) => answer(`${AGENT_API.quizFile}?${new URLSearchParams({ fileId, at })}`, AGENT_API.quizFile, 'file', checkQuizFile),
    },
    chain: {
      start: (body) => answer(AGENT_API.chainStart, AGENT_API.chainStart, 'chain', checkChainStart, JSON.stringify(body)),
      answer: (body) => answer(AGENT_API.chainAnswer, AGENT_API.chainAnswer, 'chain answer', checkChainAnswer, JSON.stringify(body)),
    },
    follow(onEvent, onStatus) {
      const abort = new AbortController();
      let attempt = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const retry = (why: string) => {
        if (abort.signal.aborted) return;
        const ms = RETRY_MS[Math.min(attempt++, RETRY_MS.length - 1)]!;
        onStatus(`live updates paused (${why}); retrying`);
        timer = setTimeout(run, ms);
      };
      const run = async () => {
        let res: Response;
        try {
          res = await fetch(API.events, { ...init, signal: abort.signal });
        } catch {
          retry('server unreachable');
          return;
        }
        if (res.status === 401 || res.status === 403) { onStatus('live updates refused: open the URL `commet open` printed'); return; }
        if (!res.ok || !res.body) { retry(`events answered ${res.status}`); return; }
        attempt = 0;
        onStatus('live');
        const parser = new EventStreamParser();
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let reported = 0;
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            for (const ev of parser.push(value)) onEvent(ev);
            // a malformed update is ignored, but never silently (Rule 1)
            if (parser.rejected > reported) { reported = parser.rejected; onStatus(`ignored ${reported} malformed live ${reported === 1 ? 'update' : 'updates'}`); }
          }
        } catch {
          // the stream broke (server stopped, network): reconnect below
        }
        retry('stream ended');
      };
      void run();
      return () => { abort.abort(); clearTimeout(timer); };
    },
  };
}
