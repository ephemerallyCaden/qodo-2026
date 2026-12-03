// The one-time opt-in (#202, U11): a card the view shows when the user first starts an AI mission or
// summary (`ensureAgentConsent`), or opens from help (`openAgentSettings`). In plain words it says what
// is sent, what never is, where it goes (their own agent CLI, with the model and the daily cap), and that
// everything else works without it. Crisp DOM outside the pixel pass, every string set with textContent;
// a modal dialog the keyboard can work: Tab stays on its buttons, Escape closes it without answering.
// Its styles are consent.css (imported by the entry, web/src/main.ts).
import type { AgentStatus } from '../../../src/core/contract/agent.js';
import type { AgentClient } from './client.js';
import { reasonText } from './reasons.js';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};

/** The card's words for a status: pure, so tests read exactly what the user reads. */
export function consentCopy(s: Pick<AgentStatus, 'consent' | 'model' | 'dailyCap'>): { title: string; paragraphs: string[]; sent: string; never: string; caution: string; yes: string; no: string } {
  const on = s.consent === 'granted';
  return {
    title: on ? 'Your own agent writes your quiz questions' : 'Let your own agent write quiz questions?',
    paragraphs: [
      'Commet can ask the coding agent you already use (your Claude Code, run with no tools) to write quiz questions and teammate summaries for this repo.',
      `It runs on your computer under your own login, with model ${s.model} and at most ${s.dailyCap} calls a day. Commet itself uploads nothing.`,
      'Everything else in Commet works without it. You can change this any time, here or with `commet agent on` / `commet agent off`.',
    ],
    sent: "Sent, only when you start a quiz or a summary: the chosen file's committed text, or a teammate's diffs.",
    // Exactly what the send filter refuses (src/agent/send.ts): secret-looking files and known key formats, not every secret.
    never: "Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats, files the scan leaves out, and commit authors' names, emails and commit messages.",
    caution: "Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data.",
    yes: on ? 'Keep on' : 'Turn on',
    no: on ? 'Turn off' : 'Not now',
  };
}

let client: AgentClient | null = null;
/** Set once at startup (live: the server's routes; demo: recorded). Without it, no AI feature is offered. */
export function setAgentClient(c: AgentClient | null): void {
  client = c;
}

let open: Promise<boolean> | null = null;

/**
 * Resolves true once AI features may run in this repo: already on (or recorded, in the demo), or the
 * user turned them on in the card just now. False when they chose "Not now" or "Turn off" (recorded),
 * closed the card (nothing recorded), or there is no agent client.
 */
export async function ensureAgentConsent(): Promise<boolean> {
  if (!client) return false;
  const status = await client.status();
  if (status.recorded || status.consent === 'granted') return true;
  return showCard(client, status);
}

/** The card in any state, from help: turn AI features on, or off again. */
export async function openAgentSettings(): Promise<boolean> {
  if (!client) return false;
  return showCard(client, await client.status());
}

function showCard(c: AgentClient, status: AgentStatus): Promise<boolean> {
  open ??= new ConsentCard(c, status).result.finally(() => { open = null; });
  return open;
}

/** One card on the page at a time. Exported for tests. */
export class ConsentCard {
  readonly result: Promise<boolean>;
  private readonly root = el('div', undefined, 'agent-consent');
  private readonly note = el('p', '', 'note');
  private readonly buttons: HTMLButtonElement[];
  private readonly returnTo: Element | null;
  /** While the answer is being saved: Escape waits, so what the caller hears is what the server recorded. */
  private saving = false;
  private done!: (v: boolean) => void;

  constructor(private readonly c: AgentClient, status: AgentStatus) {
    this.result = new Promise((resolve) => (this.done = resolve));
    const copy = consentCopy(status);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'agent-consent-title');
    this.root.setAttribute('aria-describedby', 'agent-consent-body');
    const title = el('h2', copy.title);
    title.id = 'agent-consent-title';
    const body = el('div', undefined, 'body');
    body.id = 'agent-consent-body';
    const list = el('ul');
    list.append(el('li', copy.sent), el('li', copy.never), el('li', copy.caution));
    body.append(el('p', copy.paragraphs[0]), list, el('p', copy.paragraphs[1]), el('p', copy.paragraphs[2]));
    if (status.consent === 'granted' && !status.available && status.reason) {
      const r = reasonText(status.reason, status);
      body.append(el('p', `${r.text} ${r.next}`, 'note'));
    }
    const yes = el('button', copy.yes, 'yes');
    const no = el('button', copy.no);
    yes.type = no.type = 'button';
    yes.addEventListener('click', () => void this.answer('granted'));
    no.addEventListener('click', () => void this.answer('declined'));
    this.buttons = [yes, no];
    const actions = el('div', undefined, 'actions');
    actions.append(yes, no);
    this.note.setAttribute('aria-live', 'polite');
    this.root.append(title, body, actions, this.note);
    this.root.addEventListener('keydown', (e) => this.key(e));
    this.returnTo = document.activeElement;
    document.body.append(this.root);
    // The private choice has the focus first: Enter alone never turns sending on.
    no.focus();
  }

  private key(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!this.saving) this.close(false);
      return;
    }
    if (e.key !== 'Tab') return;
    // Tab and Shift+Tab move between the two buttons only (a modal dialog).
    e.preventDefault();
    const i = this.buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = this.buttons[(i + (e.shiftKey ? this.buttons.length - 1 : 1) + this.buttons.length) % this.buttons.length]!;
    next.focus();
  }

  private async answer(consent: 'granted' | 'declined'): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    for (const b of this.buttons) b.disabled = true;
    this.note.textContent = consent === 'granted' ? 'turning on…' : 'saving…';
    try {
      const s = await this.c.consent(consent);
      this.close(s.consent === 'granted');
    } catch (e) {
      this.saving = false;
      this.note.textContent = `Couldn't save that: ${e instanceof Error ? e.message.split('\n').join(' ') : 'the server did not answer'}`;
      for (const b of this.buttons) b.disabled = false;
      this.buttons[1]!.focus();
    }
  }

  private close(granted: boolean): void {
    this.root.remove();
    if (this.returnTo && 'focus' in this.returnTo) (this.returnTo as HTMLElement).focus();
    this.done(granted);
  }
}
