// The agent opt-in card (#202) against a small fake document, as the panels' tests do: what it says (what is
// sent, never sent, where, the model and the cap, that the rest works without it), that "Not now" has the
// focus first, Tab stays inside, Escape records nothing, each answer is posted once, and text only goes in
// through textContent. Vitest has no DOM, so the fake records what is built.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGENT_REASONS, type AgentConsent, type AgentStatus } from '../../../src/core/contract/agent.js';
import { checkAgentStatus } from '../../../web/src/agent/check.js';
import type { AgentClient } from '../../../web/src/agent/client.js';
import { recordedAgentClient } from '../../../web/src/agent/client.js';
import { consentCopy, ensureAgentConsent, openAgentSettings, setAgentClient } from '../../../web/src/agent/consent.js';
import { reasonText } from '../../../web/src/agent/reasons.js';

type Handler = (e: { key: string; shiftKey?: boolean; preventDefault(): void }) => void;

let active: FakeEl | null = null;
const setActive = (e: FakeEl) => { active = e; };
class FakeEl {
  children: FakeEl[] = [];
  textContent = '';
  className = '';
  id = '';
  type = '';
  disabled = false;
  parent: FakeEl | null = null;
  innerHTML = '';
  readonly attrs = new Map<string, string>();
  readonly on = new Map<string, Handler[]>();
  constructor(readonly tag: string) {}
  append(...c: FakeEl[]) { for (const x of c) { x.parent = this; this.children.push(x); } }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  addEventListener(type: string, fn: Handler) { this.on.set(type, [...(this.on.get(type) ?? []), fn]); }
  focus() { setActive(this); }
  click() { for (const f of this.on.get('click') ?? []) f({ key: '', preventDefault() {} }); }
  key(key: string, shiftKey = false) {
    let prevented = false;
    for (const f of this.on.get('keydown') ?? []) f({ key, shiftKey, preventDefault() { prevented = true; } });
    return prevented;
  }
  all(): FakeEl[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  text(): string { return [this.textContent, ...this.children.map((c) => c.text())].filter(Boolean).join(' '); }
}

let body: FakeEl;
let opener: FakeEl;
beforeEach(() => {
  body = new FakeEl('body');
  opener = new FakeEl('button');
  active = opener;
  vi.stubGlobal('document', { get activeElement() { return active; }, body, createElement: (tag: string) => new FakeEl(tag) });
});
afterEach(() => {
  vi.unstubAllGlobals();
  setAgentClient(null);
});

const status = (o: Partial<AgentStatus> = {}): AgentStatus => ({ ok: true, consent: 'unasked', available: false, reason: 'unasked', capLeft: 40, dailyCap: 40, model: 'haiku', recorded: false, ...o });

function fakeClient(start: AgentStatus, fail = false) {
  const posted: AgentConsent[] = [];
  let s = start;
  const c: AgentClient = {
    status: async () => s,
    consent: async (consent) => {
      posted.push(consent);
      if (fail) throw new Error('POST /api/agent/consent answered 500.\nstate error');
      const rest = { ...s };
      delete rest.reason;
      s = consent === 'granted' ? { ...rest, consent, available: true } : { ...rest, consent, available: false, reason: 'declined' };
      return s;
    },
  };
  return { c, posted };
}

const card = () => body.children[0]!;
const buttons = () => card().all().filter((e) => e.tag === 'button');
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('the consent card', () => {
  it('says what is sent, what never is, where it goes, the model and the cap, and that the rest works without it', async () => {
    const { c } = fakeClient(status({ model: 'haiku', dailyCap: 25, capLeft: 25 }));
    setAgentClient(c);
    void ensureAgentConsent();
    await tick();
    const text = card().text();
    expect(card().attrs.get('role')).toBe('dialog');
    expect(card().attrs.get('aria-modal')).toBe('true');
    expect(text).toContain("the chosen file's committed text, or a teammate's diffs");
    expect(text).toContain("Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats, files the scan leaves out, and commit authors' names, emails and commit messages.");
    expect(text).toContain("Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data.");
    expect(text).not.toMatch(/Never sent: secrets\b/);
    // A chosen file's own text can hold names and emails: only commit metadata is never sent (Qodo 5dcdb80c).
    expect(text).not.toContain('names, emails or commit messages');
    expect(text).toContain('your Claude Code, run with no tools');
    expect(text).toContain('with model haiku and at most 25 calls a day');
    expect(text).toContain('Everything else in Commet works without it');
    expect(buttons().map((b) => b.textContent)).toEqual(['Turn on', 'Not now']);
    // Nothing is ever parsed as HTML.
    expect(card().all().every((e) => e.innerHTML === '')).toBe(true);
    expect(active).toBe(buttons()[1]);
    card().key('Escape');
  });

  it('Turn on posts granted once and resolves true; focus goes back', async () => {
    const { c, posted } = fakeClient(status());
    setAgentClient(c);
    const p = ensureAgentConsent();
    await tick();
    buttons()[0]!.click();
    expect(await p).toBe(true);
    expect(posted).toEqual(['granted']);
    expect(body.children).toHaveLength(0);
    expect(active).toBe(opener);
    // Granted now: no card next time.
    expect(await ensureAgentConsent()).toBe(true);
    expect(body.children).toHaveLength(0);
  });

  it('Not now records declined and resolves false; a later start asks again', async () => {
    const { c, posted } = fakeClient(status());
    setAgentClient(c);
    const p = ensureAgentConsent();
    await tick();
    buttons()[1]!.click();
    expect(await p).toBe(false);
    expect(posted).toEqual(['declined']);
    const again = ensureAgentConsent();
    await tick();
    expect(body.children).toHaveLength(1);
    expect(card().key('Escape')).toBe(true);
    expect(await again).toBe(false);
    expect(posted).toEqual(['declined']);
  });

  it('keyboard: Tab and Shift+Tab stay on its two buttons; Escape closes without answering', async () => {
    const { c, posted } = fakeClient(status());
    setAgentClient(c);
    const p = ensureAgentConsent();
    await tick();
    const [yes, no] = buttons() as [FakeEl, FakeEl];
    expect(active).toBe(no);
    expect(card().key('Tab')).toBe(true);
    expect(active).toBe(yes);
    card().key('Tab');
    expect(active).toBe(no);
    card().key('Tab', true);
    expect(active).toBe(yes);
    card().key('Escape');
    expect(await p).toBe(false);
    expect(posted).toEqual([]);
    expect(body.children).toHaveLength(0);
  });

  it('ab348331: Escape does nothing while the answer is being saved, so the result is what the server recorded', async () => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const { c, posted } = fakeClient(status());
    const slow: AgentClient = { status: c.status, consent: async (x) => (await gate, c.consent(x)) };
    setAgentClient(slow);
    const p = ensureAgentConsent();
    await tick();
    buttons()[0]!.click();
    card().key('Escape');
    expect(body.children).toHaveLength(1);
    release();
    expect(await p).toBe(true);
    expect(posted).toEqual(['granted']);
    expect(body.children).toHaveLength(0);
  });

  it('one card at a time; a failed save keeps it open and says why', async () => {
    const { c } = fakeClient(status(), true);
    setAgentClient(c);
    const a = ensureAgentConsent();
    const b = ensureAgentConsent();
    await tick();
    expect(body.children).toHaveLength(1);
    buttons()[0]!.click();
    await tick();
    expect(body.children).toHaveLength(1);
    expect(card().text()).toContain("Couldn't save that: POST /api/agent/consent answered 500. state error");
    expect(buttons().every((x) => !x.disabled)).toBe(true);
    card().key('Escape');
    expect(await a).toBe(false);
    expect(await b).toBe(false);
  });

  it('from help, when on: Keep on / Turn off, and why it is not ready', async () => {
    const { c, posted } = fakeClient(status({ consent: 'granted', available: false, reason: 'not-logged-in' }));
    setAgentClient(c);
    const p = openAgentSettings();
    await tick();
    expect(buttons().map((b) => b.textContent)).toEqual(['Keep on', 'Turn off']);
    expect(card().text()).toContain("Your agent CLI isn't logged in. Run `claude` in a terminal and log in");
    buttons()[1]!.click();
    expect(await p).toBe(false);
    expect(posted).toEqual(['declined']);
  });

  it('no client, or the recorded demo: no card', async () => {
    expect(await ensureAgentConsent()).toBe(false);
    setAgentClient(recordedAgentClient());
    expect(await ensureAgentConsent()).toBe(true);
    expect(body.children).toHaveLength(0);
  });
});

describe('the entries', () => {
  it('the demo uses the recorded client, never the server routes; the live view uses the server', () => {
    const read = (f: string) => readFileSync(join(import.meta.dirname, '../../../web/src', f), 'utf8');
    const demo = read('demo/main.ts');
    expect(demo).toContain('setAgentClient(recordedAgentClient());');
    expect(demo).not.toMatch(/\bagentClient\(/);
    expect(read('main.ts')).toContain('setAgentClient(agentClient(token));');
  });
});

describe('copy and checks', () => {
  it('every reason has plain words and a next step; the cap names its number', () => {
    for (const r of AGENT_REASONS) {
      const t = reasonText(r, { dailyCap: 40 });
      expect(t.text.length, r).toBeGreaterThan(10);
      expect(t.next.length, r).toBeGreaterThan(5);
    }
    expect(reasonText('cap-reached', { dailyCap: 40 }).text).toBe("Today's cap of 40 agent calls is used.");
    expect(reasonText('cap-reached', { dailyCap: 40 }).next).toMatch(/resets tomorrow/);
    expect(reasonText('not-installed').next).toBe('Install Claude Code, then try again.');
    expect(reasonText('too-old').next).toBe('Update Claude Code, then try again.');
    expect(consentCopy(status()).yes).toBe('Turn on');
  });

  it('checkAgentStatus refuses anything off the contract', () => {
    expect(checkAgentStatus(status())).toMatchObject({ ok: true });
    const on = status({ consent: 'granted', available: true, modelWarning: 'asked for haiku, but x ran' });
    delete on.reason;
    expect(checkAgentStatus(on)).toMatchObject({ ok: true });
    for (const bad of [null, [], { ...status(), cli: '/usr/bin/claude' }, status({ model: '/usr/bin/claude' }), status({ capLeft: 41 }), status({ reason: 'nope' as 'unasked' }),
      { ...status(), reason: undefined }, status({ modelWarning: 'a\nb' }), { ...status(), ok: false }, { ...status(), recorded: 'no' }]) {
      expect(checkAgentStatus(bad), JSON.stringify(bad)).toMatchObject({ ok: false });
    }
  });
});
