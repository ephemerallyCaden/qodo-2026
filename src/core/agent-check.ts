// The agent's output schemas (docs/contracts/agent-bridge.md §5), sent as `--json-schema`, and the pure
// re-checks every answer goes through before anything uses it. The agent's output is untrusted: a
// question that fails a check is dropped and counted, never repaired. Pure and isomorphic: the bridge,
// the quiz engine and the demo (client-side) share it.
import { canonicalJson } from './canonical-json.js';
import type { AgentChain, AgentCite, AgentDrill, AgentHop, AgentQuestion, LineRange } from './contract/agent.js';
import { CHAIN } from './contract/chain.js';
import { renderedPaths } from './r1x.js';
import { sha256Hex } from './hash.js';

export const MIN_QUESTIONS = 6;
export const MAX_QUESTIONS = 8;
export const MAX_PROMPT = 300;
export const MAX_CHOICE = 120;
export const MAX_EXPLANATION = 400;
export const MAX_CITE_SPAN = 40;
// The summary's limits live in a package-free module the view can import (#208, test/web/source.test.ts).
import { MAX_BULLET, MAX_BULLETS, MIN_BULLETS } from './summary-limits.js';
export { MAX_BULLET, MAX_BULLETS, MIN_BULLETS };
/** Fewer usable questions than this, or none hard, or none point, triggers the one retry. */
export const MIN_USABLE = 3;

/** Quiz and debrief output (§5). The re-check below is stricter (e.g. choice-only fields). */
export const QUESTIONS_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      minItems: MIN_QUESTIONS,
      maxItems: MAX_QUESTIONS,
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['choice', 'point'] },
          difficulty: { type: 'integer', enum: [1, 2, 3] },
          prompt: { type: 'string', maxLength: MAX_PROMPT },
          choices: { type: 'array', items: { type: 'string', maxLength: MAX_CHOICE }, minItems: 4, maxItems: 4, description: "choice only: 4 distinct options" },
          answer: { type: 'integer', minimum: 0, maximum: 3, description: "choice only: the index of the right option" },
          cite: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'the file path exactly as given' },
              startLine: { type: 'integer', minimum: 1 },
              endLine: { type: 'integer', minimum: 1 },
            },
            required: ['path', 'startLine', 'endLine'],
            additionalProperties: false,
          },
          explanation: { type: 'string', maxLength: MAX_EXPLANATION },
        },
        required: ['kind', 'difficulty', 'prompt', 'cite', 'explanation'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
} as const;

/** Teammate summary output (§5). */
export const SUMMARY_SCHEMA = {
  type: 'object',
  properties: {
    bullets: { type: 'array', items: { type: 'string', maxLength: MAX_BULLET }, minItems: MIN_BULLETS, maxItems: MAX_BULLETS },
  },
  required: ['bullets'],
  additionalProperties: false,
} as const;

/** #206: an incident drill's limits. A planted bug is small: it replaces at most MAX_DRILL_SPAN lines with at most as many. */
export const MAX_DRILL_SPAN = 8;
export const MAX_DRILL_TEXT = 300;
export const MAX_DRILL_HINT = 160;
export const MAX_DRILL_LINE = 400;

/** Incident drill output (§5, #206). The re-check below (`checkDrill`) holds it to the file it was planted in. */
export const DRILL_SCHEMA = {
  type: 'object',
  properties: {
    symptom: { type: 'string', maxLength: MAX_DRILL_TEXT, description: 'what a user of the program sees go wrong, without naming the file or line' },
    error: { type: 'string', maxLength: MAX_DRILL_TEXT, description: 'the error message or log line it produces' },
    patch: {
      type: 'object',
      properties: {
        startLine: { type: 'integer', minimum: 1 },
        endLine: { type: 'integer', minimum: 1 },
        lines: { type: 'array', items: { type: 'string', maxLength: MAX_DRILL_LINE }, minItems: 1, maxItems: MAX_DRILL_SPAN },
      },
      required: ['startLine', 'endLine', 'lines'],
      additionalProperties: false,
      description: 'replaces the original lines startLine..endLine (1-based, inclusive, at most 8) with lines',
    },
    bug: {
      type: 'object',
      properties: { startLine: { type: 'integer', minimum: 1 }, endLine: { type: 'integer', minimum: 1 } },
      required: ['startLine', 'endLine'],
      additionalProperties: false,
      description: 'the buggy lines in the patched file, inside what the patch put there, holding a line it changed',
    },
    explanation: { type: 'string', maxLength: MAX_EXPLANATION, description: 'why the change causes the symptom, for after the drill' },
    hints: { type: 'array', items: { type: 'string', maxLength: MAX_DRILL_HINT }, minItems: 3, maxItems: 3, description: 'one hint each for finding the planet (folder), the file, the line; never the answer itself' },
  },
  required: ['symptom', 'error', 'patch', 'bug', 'explanation', 'hints'],
  additionalProperties: false,
} as const;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);

/**
 * Control characters (other than a newline or tab where `multiline`) and bidi overrides are refused: the
 * text is shown as-is, and an override could make a choice read as something else.
 */
const BIDI = /[\u202A-\u202E\u2066-\u2069]/u;
function plainText(v: unknown, max: number, multiline: boolean): v is string {
  if (typeof v !== 'string' || v.trim() === '' || v.length > max || BIDI.test(v)) return false;
  for (const ch of v) {
    const c = ch.codePointAt(0)!;
    if ((c < 0x20 || (c >= 0x7f && c <= 0x9f)) && !(multiline && (ch === '\n' || ch === '\t'))) return false;
  }
  return true;
}

/** A file the agent was sent: its path, its blob's lines, and (change quiz, debrief) its new-side hunks. */
export interface CheckFile { path: string; lines: readonly string[]; ranges?: readonly LineRange[] }

export interface CheckOptions {
  /** Change quizzes and debriefs: every cite must intersect one of its file's `ranges`. */
  change: boolean;
  /** Prompts already asked this quiz (a retry gets fresh questions): a repeat is dropped. */
  avoid?: readonly string[];
}

const QUESTION_KEYS = new Set(['kind', 'difficulty', 'prompt', 'choices', 'answer', 'cite', 'explanation']);

/** Whether `cite` is a real range of a file that was sent (§5). Null when it's fine, else why not. */
export function citeProblem(cite: unknown, files: readonly CheckFile[], change: boolean): string | null {
  if (!isObject(cite) || Object.keys(cite).sort().join(',') !== 'endLine,path,startLine') return 'cite shape';
  const { path, startLine, endLine } = cite;
  const file = files.find((f) => f.path === path);
  if (!file) return 'cite names a file that was not sent';
  if (!isInt(startLine) || !isInt(endLine) || startLine < 1 || endLine < startLine || endLine > file.lines.length) return 'cite outside the file';
  if (endLine - startLine + 1 > MAX_CITE_SPAN) return 'cite too long';
  if (!file.lines.slice(startLine - 1, endLine).some((l) => l.trim() !== '')) return 'cite has only blank lines';
  if (change && !(file.ranges ?? []).some(([a, b]) => startLine <= b && a <= endLine)) return 'cite outside the change';
  return null;
}

/** One question's problem, or null when it's usable. */
export function questionProblem(q: unknown, files: readonly CheckFile[], opts: CheckOptions): string | null {
  if (!isObject(q) || Object.keys(q).some((k) => !QUESTION_KEYS.has(k))) return 'question shape';
  const { kind, difficulty, prompt, choices, answer, cite, explanation } = q;
  if (kind !== 'choice' && kind !== 'point') return 'kind';
  if (difficulty !== 1 && difficulty !== 2 && difficulty !== 3) return 'difficulty';
  if (!plainText(prompt, MAX_PROMPT, true)) return 'prompt';
  if (!plainText(explanation, MAX_EXPLANATION, true)) return 'explanation';
  if (kind === 'choice') {
    if (!Array.isArray(choices) || choices.length !== 4 || !choices.every((c) => plainText(c, MAX_CHOICE, false))) return 'choices';
    if (new Set((choices as string[]).map((c) => c.trim())).size !== 4) return 'choices not distinct';
    if (!isInt(answer) || answer < 0 || answer > 3) return 'answer';
  } else if (choices !== undefined || answer !== undefined) {
    return 'point question with choices';
  }
  if (opts.avoid?.includes(prompt)) return 'already asked';
  return citeProblem(cite, files, opts.change);
}

export interface QuestionsCheck {
  /** The usable questions, in the agent's order, copied to exactly the contract's fields. */
  questions: AgentQuestion[];
  /** Questions dropped by a check (an unusable answer as a whole counts as none dropped). */
  dropped: number;
  /** Fewer than MIN_USABLE usable, or none at difficulty 3, or none of kind 'point': ask once more. */
  retry: boolean;
}

/** §5's re-check of a quiz or debrief answer. Repeated prompts keep their first. */
export function checkQuestions(answer: unknown, files: readonly CheckFile[], opts: CheckOptions): QuestionsCheck {
  const list = isObject(answer) && Object.keys(answer).join() === 'questions' && Array.isArray(answer['questions']) ? answer['questions'] as unknown[] : null;
  if (list === null) return { questions: [], dropped: 0, retry: true };
  const questions: AgentQuestion[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const q of list.slice(0, MAX_QUESTIONS)) {
    if (questionProblem(q, files, opts) !== null || seen.has((q as { prompt: string }).prompt)) {
      dropped++;
      continue;
    }
    const v = q as unknown as AgentQuestion;
    seen.add(v.prompt);
    const cite: AgentCite = { path: v.cite.path, startLine: v.cite.startLine, endLine: v.cite.endLine };
    questions.push(v.kind === 'choice'
      ? { kind: 'choice', difficulty: v.difficulty, prompt: v.prompt, choices: [...v.choices!] as [string, string, string, string], answer: v.answer!, cite, explanation: v.explanation }
      : { kind: 'point', difficulty: v.difficulty, prompt: v.prompt, cite, explanation: v.explanation });
  }
  dropped += Math.max(0, list.length - MAX_QUESTIONS);
  const retry = questions.length < MIN_USABLE || !questions.some((q) => q.difficulty === 3) || !questions.some((q) => q.kind === 'point');
  return { questions, dropped, retry };
}

/**
 * #206: §5's re-check of a planted bug in `file` (its lines at HEAD). The patch must replace a real range of
 * the file (1 to MAX_DRILL_SPAN lines, with 1 to MAX_DRILL_SPAN lines, plain text, no secret) and change it;
 * the bugged copy then differs from HEAD only there, by construction. `bug` must lie inside what the patch put
 * there, hold a non-blank line, and hold a line the patch changed (`changedLines`), not only lines it kept.
 * The texts are plain and bounded; the hints are three. Null: unusable.
 */
export function checkDrill(answer: unknown, file: { lines: readonly string[] }, secret: (text: string) => boolean = () => false): AgentDrill | null {
  if (!isObject(answer) || Object.keys(answer).sort().join() !== 'bug,error,explanation,hints,patch,symptom') return null;
  const { symptom, error, patch, bug, explanation, hints } = answer;
  if (!plainText(symptom, MAX_DRILL_TEXT, false) || !plainText(error, MAX_DRILL_TEXT, true) || !plainText(explanation, MAX_EXPLANATION, true)) return null;
  if (!Array.isArray(hints) || hints.length !== 3 || !hints.every((h) => plainText(h, MAX_DRILL_HINT, false))) return null;
  if (!isObject(patch) || Object.keys(patch).sort().join() !== 'endLine,lines,startLine' || !isObject(bug) || Object.keys(bug).sort().join() !== 'endLine,startLine') return null;
  const { startLine: s, endLine: e, lines } = patch;
  if (!isInt(s) || !isInt(e) || s < 1 || e < s || e > file.lines.length || e - s + 1 > MAX_DRILL_SPAN) return null;
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_DRILL_SPAN) return null;
  // A code line: any text but control characters (a tab is fine), bounded, never a secret.
  if (!lines.every((l) => typeof l === 'string' && l.length <= MAX_DRILL_LINE && !BIDI.test(l) && ![...l].some((ch) => { const c = ch.codePointAt(0)!; return (c < 0x20 && ch !== '\t') || (c >= 0x7f && c <= 0x9f); }))) return null;
  if (secret((lines as string[]).join('\n'))) return null;
  const before = file.lines.slice(s - 1, e);
  if (before.length === lines.length && before.every((l, i) => l === lines[i])) return null; // no change, no bug
  const { startLine: bs, endLine: be } = bug;
  if (!isInt(bs) || !isInt(be) || bs < s || be < bs || be > s + lines.length - 1) return null;
  if (!(lines as string[]).slice(bs - s, be - s + 1).some((l) => l.trim() !== '')) return null;
  // The bug holds a line the patch changed, never only lines it kept as they were (Qodo a6f291b8).
  if (!changedLines(before, lines as string[]).slice(bs - s, be - s + 1).some(Boolean)) return null;
  return { symptom: symptom as string, error: error as string, explanation: explanation as string, hints: [...hints] as [string, string, string],
    patch: { startLine: s, endLine: e, lines: [...lines as string[]] }, bug: { startLine: bs, endLine: be } };
}

/**
 * Per line of a patch's replacement, whether the patch changed it: true unless it is one of the lines it
 * replaced, kept in order (a longest common subsequence of the two; both at most MAX_DRILL_SPAN lines).
 */
export function changedLines(before: readonly string[], after: readonly string[]): boolean[] {
  const n = before.length, m = after.length;
  // lcs[i][j]: the longest common subsequence of before[i..] and after[j..].
  const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) lcs[i]![j] = before[i] === after[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  }
  const changed = new Array<boolean>(m).fill(true);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (before[i] === after[j]) { changed[j] = false; i++; j++; } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) i++; else j++;
  }
  return changed;
}

/** The bugged copy a drill shows: the file's HEAD lines with the patch applied. */
export const bugged = (lines: readonly string[], d: Pick<AgentDrill, 'patch'>): string[] =>
  [...lines.slice(0, d.patch.startLine - 1), ...d.patch.lines, ...lines.slice(d.patch.endLine)];

/** A question's identity for `quiz-flags.json`: sha256 of its canonical JSON, first 16 hex. */
export const questionHash = (q: AgentQuestion): string => sha256Hex(canonicalJson(q)).slice(0, 16);

/** Whether a clicked line (1-based) answers a point question: inside its cite range. */
export const pointHits = (cite: AgentCite, line: number): boolean => isInt(line) && line >= cite.startLine && line <= cite.endLine;

/** The names a bullet puts in backticks. */
const backticked = (s: string): string[] => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);

/**
 * Path-like tokens outside backticks: anything with a `/` (`src/x.ts`, `lib/`), or a file name with an
 * extension of 2–8 characters starting with a letter (`zoom.ts`, `config.yaml`; not `e.g.` or `3.14`).
 */
const PATHISH = /(?<![\w./-])((?:[\w.-]+\/)+[\w.-]*|[\w-]+(?:\.[\w-]+)*\.[A-Za-z][A-Za-z0-9]{1,7})(?![\w/-])/g;
const pathish = (s: string): string[] => [...s.replace(/`[^`]*`/g, ' ').matchAll(PATHISH)].map((m) => m[1]!.replace(/\.+$/, '')).filter((p) => p !== '');

/** A character of an identifier (`$` too: `other$foo` is one name, Qodo 3a7692b1). */
const IDENT = /[\w$]/;
/** A character of a token a name sits in: a path (`src/x.ts`, `../core/x.js`) or a member chain (`a.b.c`). */
const TOKEN = /[\w$./-]/;

/**
 * Whether `input` names `name` whole, never as a part of a longer name (#338, Qodo c4ff00c8, 3a7692b1, 8231fe53,
 * 9a3c88ec; the one check for the bridge and the view's bullets). Each place `name` occurs is judged by the
 * token it sits in:
 * - a path (the token has a `/`, or is a file the input lists: a root file has none): `name` covers whole
 *   segments, starting at the token's start or a `/` and ending at its end (a sentence's dots aside) or a
 *   `/`. So `zoom.ts` and `src/core` are in `src/core/zoom.ts`, but `src/foo.ts` isn't in `src/foo.ts.bak` or
 *   `src/foo.ts..bak`, nor `ore/zoom.ts` in `src/core/zoom.ts`.
 * - code (anywhere else): `name` touches no identifier character on either side, while a `.` may (a member
 *   chain): `process.env` is in `process.env.HOME` and `config.timeout` in `app.config.timeout`, but `MAX`
 *   isn't in `MAX_ZOOM`, nor `foo` in `other$foo`.
 */
export function namedIn(name: string, input: string): boolean {
  if (name === '') return false;
  const listed = new Set(renderedPaths(input));
  for (let at = input.indexOf(name); at !== -1; at = input.indexOf(name, at + 1)) {
    const end = at + name.length;
    let s = at;
    while (s > 0 && TOKEN.test(input[s - 1]!)) s--;
    let e = end;
    while (e < input.length && TOKEN.test(input[e]!)) e++;
    while (e > end && input[e - 1] === '.') e--; // a sentence's full stop isn't part of the path before it
    const token = input.slice(s, e);
    if (token.includes('/') || listed.has(token)) {
      const starts = at === s || input[at - 1] === '/' || name.startsWith('/');
      const ends = end === e || input[end] === '/' || name.endsWith('/');
      if (starts && ends) return true;
    } else {
      const starts = !(IDENT.test(name[0]!) && IDENT.test(input[at - 1] ?? ''));
      const ends = !(IDENT.test(name.at(-1)!) && IDENT.test(input[end] ?? ''));
      if (starts && ends) return true;
    }
  }
  return false;
}

/**
 * §5's re-check of a summary: 2..5 plain one-line bullets of at most 160 characters. A bullet naming
 * anything the input never mentions, backticked or a bare path or file name, is dropped and counted (it
 * names what the agent never saw: Qodo 54792e46); fewer than 2 left is an unusable answer.
 */
export function checkSummary(answer: unknown, input: string): { ok: true; bullets: string[]; dropped: number } | { ok: false; why: string } {
  if (!isObject(answer) || Object.keys(answer).join() !== 'bullets' || !Array.isArray(answer['bullets'])) return { ok: false, why: 'summary shape' };
  const bullets = answer['bullets'] as unknown[];
  if (bullets.length < MIN_BULLETS || bullets.length > MAX_BULLETS) return { ok: false, why: 'bullet count' };
  const kept: string[] = [];
  for (const b of bullets) {
    if (!plainText(b, MAX_BULLET, false)) return { ok: false, why: 'bullet text' };
    if (b.split('`').length % 2 === 0) return { ok: false, why: 'unbalanced backticks' };
    if ([...backticked(b), ...pathish(b)].every((name) => namedIn(name, input))) kept.push(b);
  }
  if (kept.length < MIN_BULLETS) return { ok: false, why: 'names something not in the input' };
  return { ok: true, bullets: kept, dropped: bullets.length - kept.length };
}

// ---- #204: call chains ----

export const MAX_SYMBOL = 80;
export const MAX_WHY = 300;
/** A chain's hops after its start: CHAIN's (src/core/contract/chain.ts), the one source the view checks by too. */
export const MIN_HOPS = CHAIN.minHops;
export const MAX_HOPS = CHAIN.maxHops;

const HOP_SCHEMA = {
  type: 'object',
  properties: {
    path: { type: 'string', description: 'one of the files given, exactly as its path attribute names it' },
    symbol: { type: 'string', maxLength: MAX_SYMBOL, description: 'the function, method or value the flow is at in that file' },
    why: { type: 'string', maxLength: MAX_WHY, description: 'one plain sentence: how the flow gets here from the step before' },
    startLine: { type: 'integer', minimum: 1 },
    endLine: { type: 'integer', minimum: 1 },
  },
  required: ['path', 'symbol', 'why', 'startLine', 'endLine'],
  additionalProperties: false,
} as const;

/** Chain output (§5, #204): a start in the first file given, then 2–6 hops, each in another file given. */
export const CHAIN_SCHEMA = {
  type: 'object',
  properties: { start: HOP_SCHEMA, hops: { type: 'array', minItems: MIN_HOPS, maxItems: MAX_HOPS, items: HOP_SCHEMA } },
  required: ['start', 'hops'],
  additionalProperties: false,
} as const;

const HOP_KEYS = 'endLine,path,startLine,symbol,why';

/** One step's problem, or null: a file that was sent, a one-line symbol, a plain why, and a real range in it. */
function hopProblem(h: unknown, files: readonly CheckFile[]): string | null {
  if (!isObject(h) || Object.keys(h).sort().join(',') !== HOP_KEYS) return 'hop shape';
  if (!plainText(h['symbol'], MAX_SYMBOL, false) || (h['symbol'] as string).trim() === '') return 'symbol';
  if (!plainText(h['why'], MAX_WHY, true)) return 'why';
  return citeProblem({ path: h['path'], startLine: h['startLine'], endLine: h['endLine'] }, files, false);
}

/**
 * §5's re-check of a chain (#204): it starts in the first file sent, then 2–6 hops, each a file that was sent
 * (Commet checks the path exists among them; it never parses code), every step a different file. One bad step
 * is a bad chain, never repaired: a chain with a hole in it would teach a wrong path. Null when it's fine.
 */
export function chainProblem(answer: unknown, files: readonly CheckFile[]): string | null {
  if (!isObject(answer) || Object.keys(answer).sort().join(',') !== 'hops,start' || !Array.isArray(answer['hops'])) return 'chain shape';
  const hops = answer['hops'] as unknown[];
  if (hops.length < MIN_HOPS || hops.length > MAX_HOPS) return 'hop count';
  const start = answer['start'];
  const bad = hopProblem(start, files);
  if (bad) return `start: ${bad}`;
  if ((start as AgentHop).path !== files[0]?.path) return 'start is not in the first file';
  const seen = new Set([(start as AgentHop).path]);
  for (const [i, h] of hops.entries()) {
    const p = hopProblem(h, files);
    if (p) return `hop ${i + 1}: ${p}`;
    const path = (h as AgentHop).path;
    if (seen.has(path)) return `hop ${i + 1}: a file the chain already visited`;
    seen.add(path);
  }
  return null;
}

/** The checked chain, copied to its schema's shape (what the cache keeps), or null. */
export function checkChain(answer: unknown, files: readonly CheckFile[]): AgentChain | null {
  if (chainProblem(answer, files) !== null) return null;
  const copy = (h: AgentHop): AgentHop => ({ path: h.path, symbol: h.symbol, why: h.why, startLine: h.startLine, endLine: h.endLine });
  const a = answer as unknown as AgentChain;
  return { start: copy(a.start), hops: a.hops.map(copy) };
}
