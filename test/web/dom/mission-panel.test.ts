// #203: the mission panel's DOM states against a small fake document (Vitest has no DOM), with a fake
// quiz client answering from a recorded-shape pool: loading, a choice question, a point question's file
// view and its keyboard, the feedback, the flag, the win, every refusal said plainly with the next step,
// text only through textContent, and focus handed back on close. test/render/mission.spec.ts drives the
// same panel in a real browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QuestionView, QuizAnswerResult, QuizFileResult, QuizFlagResult, QuizStartResult } from '../../../src/core/contract/quiz.js';
import { answer, flag, questionView, startQuiz, type QuizState } from '../../../src/core/quiz.js';
import type { QuizClient } from '../../../web/src/data/client.js';
import { MissionPanel, type MissionHost } from '../../../web/src/mission/panel.js';
import { poolFor, RIGHT_CHOICE } from '../../fixtures/quiz.js';

type Listener = (e: { key: string; preventDefault(): void }) => void;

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
  fire(type: string, key = '') { for (const fn of this.on.get(type) ?? []) fn({ key, preventDefault() {} }); }
  contains(x: unknown): boolean { return x === this || this.children.some((c) => c.contains(x)); }
  focus() { this.focused++; doc.activeElement = this; }
  scrollIntoView() {}
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelector(sel: string): FakeEl | null {
    const m = /^\[data-key="(.+)"\]$/.exec(sel);
    return m ? this.all().find((e) => e.dataset['key'] === m[1]) ?? null : null;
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
    async start() { calls.push('start'); if (start) return start; s = startQuiz(pool); return { ok: true, quizId: 'q1', mode: 'file', files: [{ fileId: FILE, path: PATH }], question: view() }; },
    async answer(b): Promise<QuizAnswerResult> {
      calls.push('answer');
      const q = s!.pool[s!.asked.at(-1)!.q]!;
      const r = answer(s!, 'choice' in b ? { choice: b.choice } : { line: b.line })!;
      s = r.state;
      const out = { ok: true as const, correct: r.correct, explanation: q.explanation, cite: { ...q.cite, lines: LINES.slice(q.cite.startLine - 1, q.cite.endLine) }, ...(q.answer !== undefined ? { answer: q.answer } : {}) };
      return s.done ? { ...out, done: { passed: s.done.passed, cleared: s.done.passed ? [FILE] : [] } } : { ...out, next: view() };
    },
    async flag(): Promise<QuizFlagResult> { calls.push('flag'); s = flag(s!)!.state; return s.done ? { ok: true, done: { passed: false, cleared: [] } } : { ok: true, next: view() }; },
    async file(): Promise<QuizFileResult> { calls.push('file'); return { ok: true, fileId: FILE, path: PATH, lines: LINES }; },
  };
  return { quiz, pool, calls, current: (): QuestionView => view() };
}

function hostWith(quiz: QuizClient | undefined, consent = true) {
  const said: string[] = [];
  const host: MissionHost & { said: string[]; refreshed: number; released: number } = {
    quiz, said, refreshed: 0, released: 0,
    head: () => HEAD, ensureConsent: async () => consent,
    refreshFog: async () => { host.refreshed++; }, announce: (t) => { said.push(t); }, release: () => { host.released++; },
  };
  return host;
}

const prompt = () => root.byClass('prompt')[0]?.textContent;
const button = (key: string) => root.querySelector(`[data-key="${key}"]`);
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
    expect(root.children[0]!.text()).toContain('Mission: chart aa/one.ts');
    // Easy first; no answer or cite anywhere yet.
    for (let n = 0; n < 5 && !root.byClass('win').length; n++) {
      const q = f.pool.find((x) => x.prompt === prompt())!;
      expect(root.byClass('cite')).toHaveLength(0);
      if (q.kind === 'choice') {
        expect(root.byClass('choices')[0]!.children).toHaveLength(4);
        button(`choice:${RIGHT_CHOICE}`)!.fire('click');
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
    expect(dots('right')).toBeGreaterThanOrEqual(3);
    // Close hands focus back to what started it.
    button('done')!.fire('click');
    expect(root.hidden).toBe(true);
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
      if (q.kind === 'choice') button(`choice:${(RIGHT_CHOICE + 1) % 4}`)!.fire('click');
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
