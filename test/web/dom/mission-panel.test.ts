// #203: the mission panel's DOM states against a small fake document (Vitest has no DOM), with a fake
// quiz client answering from a recorded-shape pool: loading, a choice question, a point question's file
// view and its keyboard, the feedback, the flag, the win, every refusal said plainly with the next step,
// text only through textContent, and focus handed back on close. test/render/mission.spec.ts drives the
// same panel in a real browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QuestionView, QuizAnswerResult, QuizFileResult, QuizFlagResult, QuizStartResult } from '../../../src/core/contract/quiz.js';
import { answer, current, flag, flagAnswered, questionView, startQuiz, type QuizState } from '../../../src/core/quiz.js';
import type { QuizClient } from '../../../web/src/data/client.js';
import { checkQuizFile } from '../../../web/src/mission/check.js';
import { MissionPanel, SHOWN_LINE, type MissionHost } from '../../../web/src/mission/panel.js';
import { poolFor, RIGHT_CHOICE } from '../../fixtures/quiz.js';

type Listener = (e: { key: string; shiftKey: boolean; preventDefault(): void }) => void;

/** Just enough of an element. */
class FakeEl {
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  textContent = '';
  className = '';
  id = '';
  hidden = false;
  type = '';
  tabIndex = -1;
  disabled = false;
  focused = 0;
  readonly dataset: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, Listener[]>();
  readonly classList = { add: (c: string) => { if (!this.className.split(' ').includes(c)) this.className = `${this.className} ${c}`.trim(); },
    remove: (c: string) => { this.className = this.className.split(' ').filter((x) => x !== c).join(' '); } };
  constructor(readonly tag: string) {}
  get isConnected(): boolean { return true; }
  append(...c: FakeEl[]) { for (const x of c) { x.parent = this; this.children.push(x); } }
  replaceChildren(...c: FakeEl[]) { this.children = []; this.append(...c); }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  addEventListener(type: string, fn: Listener) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  /** Runs the listeners; true when one called preventDefault. */
  fire(type: string, key = '', shiftKey = false): boolean {
    let prevented = false;
    for (const fn of this.on.get(type) ?? []) fn({ key, shiftKey, preventDefault() { prevented = true; } });
    return prevented;
  }
  contains(x: unknown): boolean { return x === this || this.children.some((c) => c.contains(x)); }
  focus() { this.focused++; doc.activeElement = this; }
  scrollIntoView() {}
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelector(sel: string): FakeEl | null {
    const m = /^\[data-key="(.+)"\]$/.exec(sel);
    return m ? this.all().find((e) => e.dataset['key'] === m[1]) ?? null : null;
  }
  /** Only the selector the panel's focus trap asks for: enabled buttons and tab stops, in document order. */
  querySelectorAll(sel: string): FakeEl[] {
    if (sel !== 'button:not(:disabled), [tabindex="0"]') throw new Error(`the fake has no selector ${sel}`);
    return this.all().filter((e) => (e.tag === 'button' && !e.disabled) || e.tabIndex === 0);
  }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
  byClass(c: string) { return this.all().filter((e) => e.className.split(' ').includes(c)); }
}

const doc = { activeElement: null as FakeEl | null, body: new FakeEl('body'), getElementById: (): FakeEl | null => null, createElement: (tag: string) => new FakeEl(tag) };
let root: FakeEl;
beforeEach(() => {
  root = new FakeEl('aside');
  root.hidden = true;
  doc.activeElement = null;
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', FakeEl);
});
afterEach(() => { vi.unstubAllGlobals(); });

const PATH = 'aa/one.ts';
const FILE = 'f_00000000000a';
const LINES = ['export function one() {', '  const a = 1;', '  return a;', '}', '', 'export const two = 2;', 'export const three = 3;', 'export const four = 4;'];
const HEAD = 'a'.repeat(40);
const flush = () => new Promise((r) => setTimeout(r, 0));

/** A quiz client running the real engine over poolFor, as the demo does. */
function fakeQuiz(start?: QuizStartResult) {
  const pool = poolFor(PATH, LINES);
  let s: QuizState | null = null;
  const view = () => questionView(s!, () => FILE)!;
  const calls: string[] = [];
  const quiz: QuizClient = {
    async start() { calls.push('start'); if (start) return start; s = startQuiz(pool); return { ok: true, quizId: 'q1', mode: 'file', at: HEAD, files: [{ fileId: FILE, path: PATH }], question: view() }; },
    async answer(b): Promise<QuizAnswerResult> {
      calls.push('answer');
      const q = s!.pool[s!.asked.at(-1)!.q]!;
      const r = answer(s!, 'choice' in b ? { choice: b.choice } : { line: b.line })!;
      s = r.state;
      const out = { ok: true as const, correct: r.correct, explanation: q.explanation, cite: { ...q.cite, lines: LINES.slice(q.cite.startLine - 1, q.cite.endLine) }, ...(q.answer !== undefined ? { answer: q.answer } : {}) };
      return s.done ? { ...out, done: { passed: s.done.passed, cleared: s.done.passed ? [FILE] : [] } } : { ...out, next: view() };
    },
    async flag(b): Promise<QuizFlagResult> {
      calls.push(`flag:${b.questionId}`);
      const c = current(s!)!;
      if (b.questionId === String(c.questionId - 1)) { s = flagAnswered(s!, c.questionId - 1)!.state; return { ok: true, next: view() }; }
      s = flag(s!)!.state;
      return s.done ? { ok: true, done: { passed: false, cleared: [] } } : { ok: true, next: view() };
    },
    async file(): Promise<QuizFileResult> { calls.push('file'); return { ok: true, fileId: FILE, path: PATH, lines: LINES }; },
  };
  return { quiz, pool, calls, current: (): QuestionView => view() };
}

function hostWith(quiz: QuizClient | undefined, consent = true) {
  const said: string[] = [];
  const host: MissionHost & { said: string[]; refreshed: number; released: number; passes: unknown[][]; closes: number } = {
    quiz, said, refreshed: 0, released: 0, passes: [], closes: 0,
    head: () => HEAD, ensureConsent: async () => consent,
    refreshFog: async () => { host.refreshed++; }, announce: (t) => { said.push(t); }, release: () => { host.released++; },
    passed: (t, cleared) => { host.passes.push([t, cleared]); }, closed: () => { host.closes++; },
  };
  return host;
}

const prompt = () => root.byClass('prompt')[0]?.textContent;
const button = (key: string) => root.querySelector(`[data-key="${key}"]`);
/** The panels redesign: a choice is picked first, then sent with the card's ANSWER, never on the pick itself. */
const pickAndAnswer = (choice: number) => {
  button(`choice:${choice}`)!.fire('click');
  button('answer')!.fire('click');
};
/** Progress dots marked right, wrong, or ('') still open. */
const dots = (k: 'right' | 'wrong' | '') => root.all().filter((e) => e.className === (k ? `dot ${k}` : 'dot')).length;

describe('the mission panel (#203)', () => {
  it('loads, asks, takes a right choice, shows the explanation and cited lines, and wins', async () => {
    const f = fakeQuiz();
    const host = hostWith(f.quiz);
    const opener = new FakeEl('button');
    opener.focus();
    const p = new MissionPanel(host, root as unknown as HTMLElement);
    const started = p.start({ mode: 'file', fileId: FILE, path: PATH });
    expect(root.hidden).toBe(false);
    expect(root.text()).toContain('Your agent is writing questions about aa/one.ts');
    await started;
    // the card (the panels redesign): the kicker says where in the mission, the question is the title, the mission's name under it
    expect(root.children[0]!.text()).toContain('question 1 · up to 5');
    expect(root.children[1]!.className).toContain('prompt');
    expect(root.children[2]!.text()).toContain('Mission: chart aa/one.ts');
    // Easy first; no answer or cite anywhere yet.
    for (let n = 0; n < 5 && !root.byClass('win').length; n++) {
      const q = f.pool.find((x) => x.prompt === prompt())!;
      expect(root.byClass('cite')).toHaveLength(0);
      if (q.kind === 'choice') {
        expect(root.byClass('choices')[0]!.children).toHaveLength(4);
        pickAndAnswer(RIGHT_CHOICE);
      } else {
        await flush();
        const list = button('file')!;
        expect(list.getAttribute('role')).toBe('listbox');
        expect(root.byClass('line')).toHaveLength(LINES.length);
        for (let i = 1; i < q.cite.startLine; i++) list.fire('keydown', 'ArrowDown');
        expect(list.getAttribute('aria-activedescendant')).toBe(`mission-line-${q.cite.startLine}`);
        list.fire('keydown', 'Enter');
      }
      await flush();
      expect(root.byClass('verdict')[0]!.textContent).toBe('Right.');
      expect(root.byClass('cite')[0]!.text()).toContain(LINES[q.cite.startLine - 1]!);
      expect(doc.activeElement).toBe(button('continue'));
      button('continue')!.fire('click');
    }
    expect(root.byClass('win')[0]!.textContent).toBe('Fog cleared over aa/one.ts');
    expect(host.refreshed).toBe(1); // the fog is refetched once, on the pass
    // #213: told once of the pass, with what it started on and what it cleared (a debrief's drone takes its mark)
    expect(host.passes).toEqual([[{ mode: 'file', fileId: FILE, path: PATH }, [FILE]]]);
    expect(dots('right')).toBeGreaterThanOrEqual(3);
    // Close hands focus back to what started it.
    button('done')!.fire('click');
    expect(root.hidden).toBe(true);
    expect(host.closes).toBe(1); // #213: a held debrief notice may show now
    expect(doc.activeElement).toBe(opener);
    expect(f.calls.filter((c) => c === 'file')).toHaveLength(1); // the file is fetched once per mission
  });

  it('says what was missed on a wrong choice, counts a flag as nothing, and offers a retry when not passed', async () => {
    const f = fakeQuiz();
    const host = hostWith(f.quiz);
    const p = new MissionPanel(host, root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    const first = prompt();
    button('flag')!.fire('click');
    await flush();
    expect(prompt()).not.toBe(first);
    expect(dots('right') + dots('wrong')).toBe(0);
    expect(dots('')).toBe(5);
    for (let n = 0; n < 6 && !button('retry'); n++) {
      const q = f.pool.find((x) => x.prompt === prompt())!;
      if (q.kind === 'choice') pickAndAnswer((RIGHT_CHOICE + 1) % 4);
      else { await flush(); root.byClass('line').find((l) => l.dataset['line'] === String(q.cite.endLine + 1 > LINES.length ? 1 : q.cite.endLine + 1))!.fire('click'); }
      await flush();
      expect(root.byClass('verdict')[0]!.textContent).toBe('Not quite.');
      if (q.kind === 'choice') expect(root.text()).toContain(`The answer: ${q.choices![RIGHT_CHOICE]}`);
      button('continue')!.fire('click');
    }
    expect(root.text()).toContain('Not cleared yet');
    expect(host.refreshed).toBe(0);
    button('retry')!.fire('click');
    await flush();
    expect(f.calls.filter((c) => c === 'start')).toHaveLength(2);
  });

  it('says each refusal plainly, with the next step', async () => {
    const cases: [QuizStartResult, RegExp][] = [
      [{ ok: false, error: 'unavailable', reason: 'not-logged-in' }, /isn't logged in.*log in/],
      [{ ok: false, error: 'unavailable', reason: 'cap-reached' }, /cap of agent calls is used.*resets tomorrow/],
      [{ ok: false, error: 'not-sendable', why: 'secret' }, /holds a secret.*never sent/],
      [{ ok: false, error: 'unknown-head', head: 'b'.repeat(40) }, /changed before the mission started/],
      [{ ok: false, error: 'no-questions' }, /flagged as wrong.*fresh ones/],
    ];
    for (const [r, said] of cases) {
      const host = hostWith(fakeQuiz(r).quiz);
      const p = new MissionPanel(host, root as unknown as HTMLElement);
      await p.start({ mode: 'file', fileId: FILE, path: PATH });
      expect(root.text(), r.ok ? '' : r.error).toMatch(said);
      expect(button('done')).not.toBeNull();
      if (!r.ok && r.error === 'unknown-head') expect(host.refreshed).toBe(1);
      p.close();
    }
  });

  it('sends a choice only with ANSWER: picking one never answers (the panels redesign)', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    // to a choice question: "this question is wrong" asks another without counting
    for (let n = 0; n < 5 && f.pool.find((x) => x.prompt === prompt())!.kind !== 'choice'; n++) { button('flag')!.fire('click'); await flush(); }
    expect(f.pool.find((x) => x.prompt === prompt())!.kind).toBe('choice');
    expect(button('answer')!.disabled).toBe(true);
    button('choice:2')!.fire('click');
    await flush();
    expect(f.calls.filter((c) => c === 'answer')).toHaveLength(0);
    expect(button('choice:2')!.getAttribute('aria-pressed')).toBe('true');
    expect(button('answer')!.disabled).toBe(false);
    button('answer')!.fire('click');
    await flush();
    expect(f.calls.filter((c) => c === 'answer')).toHaveLength(1);
    p.close();
  });

  it('starts every quiz with nothing picked: question ids repeat from quiz to quiz (PR #440 bar-raiser)', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    const toChoice = async () => {
      for (let n = 0; n < 5 && f.pool.find((x) => x.prompt === prompt())!.kind !== 'choice'; n++) { button('flag')!.fire('click'); await flush(); }
    };
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    await toChoice();
    const first = prompt();
    button('choice:2')!.fire('click'); // picked, never sent
    expect(button('answer')!.disabled).toBe(false);
    p.close();
    await p.start({ mode: 'file', fileId: FILE, path: PATH }); // a new quiz: the same ids again
    await toChoice();
    expect(prompt()).toBe(first);
    expect([0, 1, 2, 3].map((i) => button(`choice:${i}`)!.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'false']);
    expect(button('answer')!.disabled, 'nothing to send until a choice is picked in this quiz').toBe(true);
    p.close();
  });

  it('turns the demo\'s dead end into one line and the next file with questions as the one action', async () => {
    const other = 'f_cccccccccccc';
    const f = fakeQuiz({ ok: false, error: 'not-recorded', files: ['aa/zz.ts'], fileIds: [other] });
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    expect(root.text()).toContain('This demo has questions for a few files only.');
    expect(root.text()).not.toContain('aa/zz.ts,');
    const next = button('next-file')!;
    expect(next.textContent).toBe('quiz me on zz.ts');
    next.fire('click');
    await flush();
    expect(f.calls.filter((c) => c === 'start')).toHaveLength(2); // a mission on that file
    p.close();
  });

  it('asks for consent first, and starts nothing without it', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz, false), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    expect(f.calls).toEqual([]);
    expect(root.text()).toContain('AI missions are off for this repo.');
  });

  it('says missions need commet open where there is no quiz, and Escape closes', async () => {
    const host = hostWith(undefined);
    const p = new MissionPanel(host, root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    expect(root.text()).toContain('Missions need `commet open`');
    root.fire('keydown', 'Escape');
    expect(root.hidden).toBe(true);
    expect(host.released).toBe(1); // nothing started it: focus goes back to the view
  });

  it('puts agent text in through textContent only', async () => {
    const hostile = '<img src=x onerror=alert(1)>';
    const f = fakeQuiz();
    const start = f.quiz.start.bind(f.quiz);
    f.quiz.start = async (b) => { const r = await start(b); return r.ok ? { ...r, question: { ...r.question, prompt: hostile } } : r; };
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    expect(prompt()).toBe(hostile);
    expect(root.all().some((e) => 'innerHTML' in e)).toBe(false);
  });
});

describe('the mission panel, PR #288 round 1', () => {
  it('a refusal\'s fog refetch never lands over a mission restarted meanwhile (Qodo 63e2cfd1)', async () => {
    let open = () => {};
    const f = fakeQuiz();
    const ok = f.quiz.start.bind(f.quiz);
    let first = true;
    f.quiz.start = async (b) => { if (first) { first = false; return { ok: false, error: 'unknown-head', head: 'b'.repeat(40) }; } return ok(b); };
    const host = hostWith(f.quiz);
    host.refreshFog = () => new Promise<void>((resolve) => { open = resolve; });
    const p = new MissionPanel(host, root as unknown as HTMLElement);
    const stale = p.start({ mode: 'file', fileId: FILE, path: PATH });
    await flush();
    await p.start({ mode: 'file', fileId: FILE, path: PATH }); // restarted while the fog is refetched
    expect(prompt()).toBeDefined();
    open();
    await stale;
    expect(prompt()).toBeDefined(); // still the new mission's question, not the old refusal
    expect(root.text()).not.toContain('changed before the mission started');
  });

  it('an old mission\'s pending answer never blocks a restarted one (Qodo fe7fd4bf)', async () => {
    const f = fakeQuiz();
    let hold = true;
    const real = f.quiz.answer.bind(f.quiz);
    f.quiz.answer = async (b) => { if (hold) { hold = false; return new Promise(() => {}); } return real(b); };
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    const q = f.pool.find((x) => x.prompt === prompt())!;
    if (q.kind === 'choice') pickAndAnswer(RIGHT_CHOICE);
    else { await flush(); button('file')!.fire('keydown', 'Enter'); }
    await flush();
    await p.start({ mode: 'file', fileId: FILE, path: PATH }); // a restart while that answer hangs
    const q2 = f.pool.find((x) => x.prompt === prompt())!;
    const before = f.calls.filter((c) => c === 'answer').length;
    if (q2.kind === 'choice') pickAndAnswer(RIGHT_CHOICE);
    else { await flush(); button('file')!.fire('keydown', 'Enter'); }
    await flush();
    expect(f.calls.filter((c) => c === 'answer').length).toBe(before + 1);
    expect(root.byClass('verdict')).toHaveLength(1);
  });

  it('offers "this question is wrong" once the answer shows, and un-counts it (Qodo de48a994)', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    const q = f.pool.find((x) => x.prompt === prompt())!;
    if (q.kind === 'choice') pickAndAnswer((RIGHT_CHOICE + 1) % 4);
    else { await flush(); button('file')!.fire('keydown', 'End'); button('file')!.fire('keydown', 'Enter'); }
    await flush();
    expect(root.byClass('verdict')[0]!.textContent).toBe('Not quite.');
    expect(root.all().filter((e) => e.className === 'dot wrong')).toHaveLength(1);
    button('flag')!.fire('click');
    await flush();
    expect(f.calls.at(-1)).toBe('flag:0');
    expect(root.byClass('verdict')).toHaveLength(0); // straight to the next question
    expect(root.all().filter((e) => e.className === 'dot wrong')).toHaveLength(0);
  });

  it('loads a file with a line longer than the old 4 KiB cap and shortens it on screen only (Qodo fec4184b)', async () => {
    const long = `const x = '${'y'.repeat(5000)}';`;
    expect(checkQuizFile({ ok: true, fileId: FILE, path: PATH, lines: [long] }).ok).toBe(true);
    const f = fakeQuiz();
    f.quiz.file = async () => ({ ok: true, fileId: FILE, path: PATH, lines: LINES.map((l, i) => (i === 0 ? long : l)) });
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    // Answer until a point question shows its file.
    for (let n = 0; n < 5 && !button('file'); n++) {
      pickAndAnswer(RIGHT_CHOICE);
      await flush();
      button('continue')?.fire('click');
      await flush();
    }
    await flush();
    const first = root.byClass('line')[0]!;
    const text = first.children[1]!.textContent;
    expect(text.length).toBe(SHOWN_LINE + 1);
    expect(text.endsWith('…')).toBe(true);
  });
});

describe('the mission panel, #288 follow-up', () => {
  /** Answers the shown question (right) and leaves that answer hanging. */
  async function hangAnswer(f: ReturnType<typeof fakeQuiz>) {
    f.quiz.answer = () => new Promise(() => {});
    const q = f.pool.find((x) => x.prompt === prompt())!;
    if (q.kind === 'choice') pickAndAnswer(RIGHT_CHOICE);
    else { await flush(); button('file')!.fire('keydown', 'Enter'); }
    await flush();
    expect(root.getAttribute('aria-busy')).toBe('true');
  }

  it('a request still out when the mission closes leaves it not busy (Qodo 23a3f731)', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    await hangAnswer(f);
    p.close();
    expect(root.getAttribute('aria-busy')).toBe('false');
  });

  it('a request still out when the mission restarts leaves the new one not busy (Qodo 23a3f731)', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    await hangAnswer(f);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    expect(prompt()).toBeDefined();
    expect(root.getAttribute('aria-busy')).toBe('false');
  });

  /** Answers the question shown, right or not: a choice by its button, a point question by clicking a line. */
  async function answerShown(f: ReturnType<typeof fakeQuiz>, right: boolean): Promise<void> {
    const q = f.pool.find((x) => x.prompt === prompt())!;
    if (q.kind === 'choice') pickAndAnswer(right ? RIGHT_CHOICE : (RIGHT_CHOICE + 1) % 4); // panel cards: a choice is picked, then sent with ANSWER
    else {
      await flush();
      const n = right ? q.cite.startLine : q.cite.startLine === 1 ? 2 : 1;
      root.all().find((e) => e.dataset['line'] === String(n))!.fire('click');
    }
    await flush();
  }

  it('offers "this question is wrong" after an answer once a quiz: with its one withdrawal used, it is gone (#304, Qodo 0c1535eb)', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    await answerShown(f, false);
    button('flag')!.fire('click'); // the quiz's one withdrawal
    await flush();
    expect(f.calls.at(-1)).toBe('flag:0');
    await answerShown(f, true);
    expect(root.byClass('verdict')[0]!.textContent).toBe('Right.');
    expect(button('continue')!.textContent, 'the quiz goes on').toBe('next question');
    expect(button('flag') !== null, 'no second withdrawal: the engine refuses it, and pressing it said "The flag wasn\'t sent"').toBe(false);
    button('continue')!.fire('click');
    expect(button('flag') !== null, 'a question not yet answered can still be flagged').toBe(true);
  });

  it('is not modal while the consent card, itself modal, is asking; it is once that is answered (#304, Qodo 3db95f4e)', async () => {
    const f = fakeQuiz();
    let decide!: (v: boolean) => void;
    const host = { ...hostWith(f.quiz), ensureConsent: () => new Promise<boolean>((r) => { decide = r; }) };
    const p = new MissionPanel(host, root as unknown as HTMLElement);
    const started = p.start({ mode: 'file', fileId: FILE, path: PATH });
    await flush();
    expect(root.getAttribute('aria-modal'), 'the consent card is the one modal dialog while it asks').not.toBe('true');
    decide(true);
    await started;
    expect(prompt()).toBeTruthy();
    expect(root.getAttribute('aria-modal')).toBe('true');
  });

  it('is modal again after the consent is declined or can\'t be read (#304, Qodo 3db95f4e)', async () => {
    for (const ensureConsent of [async () => false, async () => { throw new Error('no status'); }]) {
      const p = new MissionPanel({ ...hostWith(fakeQuiz().quiz), ensureConsent }, root as unknown as HTMLElement);
      await p.start({ mode: 'file', fileId: FILE, path: PATH });
      expect(button('retry') !== null).toBe(true);
      expect(root.getAttribute('aria-modal')).toBe('true');
      p.close();
    }
  });

  it('is a modal dialog named by its title, and Tab and Shift+Tab stay inside it (Qodo 62c1dd80)', async () => {
    const f = fakeQuiz();
    const p = new MissionPanel(hostWith(f.quiz), root as unknown as HTMLElement);
    await p.start({ mode: 'file', fileId: FILE, path: PATH });
    expect(root.getAttribute('role')).toBe('dialog');
    expect(root.getAttribute('aria-modal')).toBe('true');
    const title = root.all().find((e) => e.tag === 'h2')!;
    expect(root.getAttribute('aria-labelledby')).toBe(title.id);
    expect(title.id).toBe('mission-title');
    const stops = root.querySelectorAll('button:not(:disabled), [tabindex="0"]');
    expect(stops.length).toBeGreaterThan(1);
    const [first, last] = [stops[0]!, stops.at(-1)!];
    last.focus();
    expect(root.fire('keydown', 'Tab')).toBe(true);
    expect(doc.activeElement).toBe(first); // round from the last to the first
    expect(root.fire('keydown', 'Tab', true)).toBe(true);
    expect(doc.activeElement).toBe(last); // and back
    root.fire('keydown', 'Tab', true);
    expect(doc.activeElement).toBe(stops.at(-2)); // Shift+Tab steps back through the rest
  });
});
