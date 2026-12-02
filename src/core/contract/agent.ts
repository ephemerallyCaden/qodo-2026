// Agent bridge contract (#202, U11; docs/contracts/agent-bridge.md, LOCKED 2026-12-02): the user's own
// coding-agent CLI writes quiz questions and summaries, after a one-time per-repo opt-in (CONSTITUTION
// principle 1's opt-in exception). These are the shapes the bridge (`src/agent/`), its state
// (`src/state/agent*.ts`), the quiz and summary routes and the view share. Nothing here reaches
// snapshot.json or layout.json (R1, R8).
import type { FileId, PersonId, SessionKey, Sha } from '../snapshot/types.js';
import type { ChartUnknownHead } from './fog.js';

// ---- Routes (§7). Behind the R14 gates, like every /api route. ----

/**
 * The bridge's and the quiz's routes, kept out of `API` so each owner adds its own. `agent` (GET) is the
 * AgentStatus; `agentConsent` (POST AgentConsentBody) records the opt-in. The quiz routes (#203) and
 * `summary` (#208) are POST, except `quizFile` (GET, QuizFileQuery): generating costs money and writes
 * state, so nothing generates on a GET or a prefetch.
 */
export const AGENT_API = {
  agent: '/api/agent',
  agentConsent: '/api/agent/consent',
  quizStart: '/api/quiz/start',
  quizAnswer: '/api/quiz/answer',
  quizFlag: '/api/quiz/flag',
  quizFile: '/api/quiz/file',
  summary: '/api/summary',
  /** #204: a call-chain mission (src/core/contract/chain.ts). */
  chainStart: '/api/chain/start',
  chainAnswer: '/api/chain/answer',
} as const;

// ---- Where a call works (§4) ----

/** A bridge call's repo: the worktree root HEAD blobs are read from, and `<git-common-dir>/commet`. */
export interface AgentContext { repoDir: string; stateDir: string }
/** What every bridge function takes: the context, or just the state dir (all the bridge itself reads). */
export type AgentDir = AgentContext | string;

// ---- Status and consent (§4) ----

/** Why an AI feature can't run (the view explains each one with its next step). */
export type AgentReason =
  | 'unasked' | 'declined' | 'not-installed' | 'not-logged-in' | 'too-old'
  | 'cap-reached' | 'timeout' | 'invalid-output' | 'agent-error' | 'not-sendable';

export const AGENT_REASONS: readonly AgentReason[] = [
  'unasked', 'declined', 'not-installed', 'not-logged-in', 'too-old', 'cap-reached', 'timeout', 'invalid-output', 'agent-error', 'not-sendable',
];

/** A refusal. `detail` is fixed text for the user (never a path, prompt or file content). */
export interface AgentFailure { ok: false; reason: AgentReason; detail?: string }

export type AgentConsent = 'granted' | 'declined';

/** `GET /api/agent`. No paths: `agent.json.cli` is never served. */
export interface AgentStatus {
  ok: true;
  consent: 'unasked' | AgentConsent;
  /** Whether an AI call could run now: consent granted, a usable CLI found, and calls left today. */
  available: boolean;
  /** Why not, when `available` is false. */
  reason?: AgentReason;
  /** Calls left today (dailyCap − today's calls, never below 0). */
  capLeft: number;
  dailyCap: number;
  /** The model asked for (agent.json, default 'haiku'). */
  model: string;
  /** Set when the last call ran another model family than `model` (§2's model check): which one ran. */
  modelWarning?: string;
  /** True only in the demo: the answers are recorded responses, labelled "recorded". */
  recorded: boolean;
}

/** `POST /api/agent/consent`: exactly this key. Answers AgentStatus. */
export interface AgentConsentBody { consent: AgentConsent }

// ---- State (§3): `.git/commet/`, 0600, canonical JSON, atomic ----

export const AGENT_FILE = 'agent.json';
export const AGENT_USAGE_FILE = 'agent-usage.json';
export const AGENT_LOCK = 'agent.lock';
export const AGENT_CACHE_DIR = 'agent-cache';
export const QUIZ_FLAGS_FILE = 'quiz-flags.json';

export const DEFAULT_DAILY_CAP = 40;
export const MAX_DAILY_CAP = 500;
export const DEFAULT_MODEL = 'haiku';
/** A model alias or id as `--model` takes it ('haiku', 'claude-haiku-4-5', 'sonnet[1m]'). */
export const MODEL_PATTERN = /^[A-Za-z0-9.\-[\]]{1,64}$/;

/** `agent.json`. A missing file means unasked. `cli` is set by the CLI only (absolute) and never served. */
export interface AgentConfig {
  schemaVersion: 'agent.1';
  consent: AgentConsent;
  /** 1..MAX_DAILY_CAP. */
  dailyCap: number;
  model: string;
  cli?: string;
}

/**
 * `agent-usage.json`, under `agent.lock`. `day` is the server's local date (YYYY-MM-DD). Cache hits and
 * infra failures don't count; billed failures and the one retry do.
 */
export interface AgentUsage { schemaVersion: 'agent-usage.1'; day: string; calls: number }

/** `quiz-flags.json`: the question hashes flagged "this question is wrong", by blob. */
export type QuizFlags = Record<Sha, string[]>;

export type AgentKind = 'quiz' | 'debrief' | 'summary' | 'drill' | 'chain';

/** Part of every cache key: a prompt change is a new key. */
export const PROMPT_VERSIONS = { quiz: 'quiz.1', debrief: 'debrief.1', summary: 'summary.1', drill: 'drill.1', chain: 'chain.1' } as const satisfies Record<AgentKind, string>;

/** How long one call may run before its process group is killed (§2). */
export const AGENT_TIMEOUT_MS = { quiz: 90_000, debrief: 90_000, summary: 60_000, drill: 90_000, chain: 90_000 } as const satisfies Record<AgentKind, number>;

// ---- Agent output (§5), after src/core/agent-check.ts re-checked it ----

/** A repo-relative path and a 1-based inclusive line range, span ≤ 40, with at least one non-blank line. */
export interface AgentCite { path: string; startLine: number; endLine: number }

/**
 * One checked question. `choice` has 4 distinct `choices` and an `answer` (0..3); `point` has neither and
 * is answered by clicking a line inside `cite`. Untrusted text: rendered with textContent only.
 */
export interface AgentQuestion {
  kind: 'choice' | 'point';
  difficulty: 1 | 2 | 3;
  prompt: string;
  choices?: [string, string, string, string];
  answer?: 0 | 1 | 2 | 3;
  cite: AgentCite;
  explanation: string;
}

// ---- Module API (§4) ----

/** A new-side line range of a change, 1-based inclusive. */
export type LineRange = [number, number];

export interface QuizInput {
  fileId: FileId;
  /** Repo-relative. */
  path: string;
  /** The HEAD blob the lines were read from. */
  blobSha: Sha;
  /** The blob's lines (no trailing newline per line). */
  lines: string[];
  /** A change quiz: the base it changed from and its new-side hunks. Every cite must intersect one. */
  change?: { base: Sha; ranges: LineRange[] };
  /** 0 first; a retry is round + 1. */
  round: number;
  /** Prompts already asked (a retry gets fresh questions). */
  avoid: string[];
}

export interface DebriefInput {
  sessionKey: SessionKey;
  files: { fileId: FileId; path: string; blobSha: Sha; lines: string[]; ranges: LineRange[] }[];
}

export interface SummaryInput {
  person: PersonId;
  /** The newest window commit's SHA: a new commit is a new key. */
  newestSha: Sha;
  /** The r1x-rendered diffs: no commit authors' names or emails, and no commit messages (the diffs' own text is sent as is). */
  rendered: string;
  range: { from: Sha; to: Sha; commits: number };
}

/**
 * #204: a call chain's input. `files[0]` is the mission's file, where the chain starts; the rest are its
 * import neighbourhood (#212's edges, followed outward), so every hop the agent names is a real file it was
 * shown. `edges` are those import edges, by index into `files`: the agent's map, never a constraint.
 */
export interface ChainInput {
  files: { fileId: FileId; path: string; blobSha: Sha; lines: string[] }[];
  edges: [number, number][];
}

/** One step of a chain as the agent wrote it, re-checked: a file that was sent, a symbol in it, and the lines that hand on. Untrusted text. */
export interface AgentHop { path: string; symbol: string; why: string; startLine: number; endLine: number }

/** A checked chain: where it starts (in `files[0]`), then each next file, all different files. */
export interface AgentChain { start: AgentHop; hops: AgentHop[] }

export type ChainResult = { ok: true; chain: AgentChain; cached: boolean; model: string } | AgentFailure;

export type QuestionsResult = { ok: true; questions: AgentQuestion[]; cached: boolean; model: string } | AgentFailure;

/**
 * #206 (U6): an incident drill's planted bug, as checked (src/core/agent-check.ts `checkDrill`). `patch`
 * replaces the HEAD lines `startLine..endLine` with `lines`: the bugged copy, kept in server memory only and
 * never written anywhere. `bug` is the range of the bugged copy the user must find, inside what the patch
 * put there. `hints` are one per step: the planet, the file, the line. Untrusted text: textContent only.
 */
export interface AgentDrill {
  symptom: string;
  error: string;
  patch: { startLine: number; endLine: number; lines: string[] };
  bug: { startLine: number; endLine: number };
  explanation: string;
  hints: [string, string, string];
}

/** What the bridge plants a bug in: one file at HEAD, as sent (§9). A new round asks for a different bug. */
export interface DrillInput { fileId: FileId; path: string; blobSha: Sha; lines: string[]; round: number }

/** Never cached (bridge §5): a drill's planted lines never reach a file, so `cached` is always false. */
export type DrillResult = { ok: true; drill: AgentDrill; cached: false; model: string } | AgentFailure;
export type SummaryOutcome = { ok: true; bullets: string[]; range: SummaryInput['range']; cached: boolean; model: string } | AgentFailure;

/**
 * How the bridge runs the agent: factory/exec.ts's `Exec` shape. The real one (`src/agent/exec.ts`)
 * spawns argv-only in a detached process group; tests pass a fake that records argv, env and stdin.
 */
export interface AgentExecOptions {
  timeoutMs: number;
  cwd?: string;
  env?: Readonly<Record<string, string | undefined>>;
  /** Written to stdin, which is then closed. */
  input?: string;
}

export interface AgentExecResult {
  /** Exit code, or null when killed or never started. */
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  /** Set when the process couldn't start (ENOENT, EACCES). */
  error?: string;
}

export type AgentExec = (cmd: string, args: readonly string[], opts: AgentExecOptions) => Promise<AgentExecResult>;

// ---- Recorded responses (§10): test/fixtures/agent/*.json and the demo ----

export interface AgentRecording {
  schemaVersion: 'agent-recording.1';
  kind: AgentKind;
  promptVersion: string;
  /** sha256 of the stdin the call was given. */
  inputSha256: string;
  exitCode: number | null;
  stderr: string;
  /** The CLI's JSON result, trimmed to the fields §2 reads; null when it printed none. */
  result: unknown;
  timedOut?: true;
}

// ---- Quiz routes (§7, #203) ----

/** `empty`: nothing but blank lines, so nothing to ask about (no call is spent on it). */
export type NotSendableWhy = 'secret' | 'excluded' | 'too-large' | 'empty';
export const NOT_SENDABLE_WHYS: readonly NotSendableWhy[] = ['secret', 'excluded', 'too-large', 'empty'];

/** Why `readSendable` (src/agent/send.ts, §9) gives no file: a send refusal, no such file at HEAD, or a symlink there. */
export type SendableWhy = NotSendableWhy | 'not-found' | 'symlink';

/**
 * `readSendable(ctx, path)`: the HEAD blob as the agent may see it, for the quiz routes and
 * `GET /api/quiz/file`. `lines` have no line endings; `fileId` is the path's id.
 */
export type ReadSendableResult =
  | { ok: true; fileId: FileId; path: string; blobSha: Sha; lines: string[] }
  | { ok: false; why: SendableWhy };

/** The bridge's or the send filter's refusal, as a route answers it. */
export type AgentUnavailable = { ok: false; error: 'unavailable'; reason: AgentReason; detail?: string };
export type NotSendable = { ok: false; error: 'not-sendable'; why: NotSendableWhy };
/** An id the server doesn't have (a file not at HEAD, a session, a quiz or question that ended). 404. */
export type AgentNotFound = { ok: false; error: 'not-found' };

/**
 * A question as the view sees it before it's answered: no answer, no cite. `fileId` is the file whose
 * lines a point question is answered in (a debrief has several), never the line range.
 */
export interface QuestionView {
  questionId: string;
  kind: 'choice' | 'point';
  difficulty: 1 | 2 | 3;
  prompt: string;
  choices?: [string, string, string, string];
  fileId?: FileId;
  /** 1-based position in this quiz, and the most it can run (5). */
  index: number;
  max: number;
}

export type QuizMode = 'file' | 'change' | 'debrief';

/** `POST /api/quiz/start`: `fileId` for file and change quizzes, `session` for a debrief; exactly these keys. */
export type QuizStartBody =
  | { mode: 'file' | 'change'; at: Sha; fileId: FileId }
  | { mode: 'debrief'; at: Sha; session: SessionKey };

export type QuizStartResult =
  | { ok: true; quizId: string; files: { fileId: FileId; path: string }[]; question: QuestionView; recorded?: true }
  | ChartUnknownHead | AgentUnavailable | NotSendable | AgentNotFound;

/** `POST /api/quiz/answer`: `choice` for a choice question, `line` (1-based) for a point one. */
export type QuizAnswerBody =
  | { quizId: string; questionId: string; choice: number }
  | { quizId: string; questionId: string; line: number };

export interface QuizDone { passed: boolean; cleared: FileId[] }

export type QuizAnswerResult =
  | {
    ok: true;
    correct: boolean;
    explanation: string;
    cite: AgentCite & { lines: string[] };
    next?: QuestionView;
    done?: QuizDone;
  }
  | ChartUnknownHead | AgentNotFound;

/** `POST /api/quiz/flag`: "this question is wrong". It's replaced and never counts against the user. */
export interface QuizFlagBody { quizId: string; questionId: string }
export type QuizFlagResult = { ok: true; next?: QuestionView; done?: QuizDone } | AgentNotFound;

/** `GET /api/quiz/file?fileId=&at=`: the HEAD blob's lines for the point-at-a-line view, under the send rules. */
export interface QuizFileQuery { fileId: FileId; at: Sha }
export type QuizFileResult = { ok: true; fileId: FileId; path: string; lines: string[] } | ChartUnknownHead | NotSendable | AgentNotFound;

// ---- Summary route (§7, #208) ----

/** `POST /api/summary`: exactly these keys. */
export interface SummaryBody { person: PersonId; at: Sha }
export type SummaryResult =
  | { ok: true; bullets: string[]; range: SummaryInput['range']; cached: boolean; recorded?: true }
  | ChartUnknownHead | AgentUnavailable | NotSendable | AgentNotFound;
