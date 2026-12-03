// The review panel (#75, R5): the unseen files of the focused planet (or of the star when none is
// focused), a file's unseen diff, and Chart, plus the first-run baseline. Crisp UI outside the pixel
// pass: titles and buttons in the bitmap font (or the reader's reading font, font-pref.ts) with their names
// in DOM text, diff lines and notes in plain monospace in palette colours (principle 4); the notes follow a
// reading font too, the diff and the command never. Text only ever goes in through textContent. A
// diff lives in memory while it's shown, and nowhere else (Rule 2). Charting can leave a one-line
// captain's log note (#79), which becomes a beacon on the planet. Behind the card's "details" row, the body's
// "start here" order (#210, U12): its heaviest files not yet understood and not listed above, each of which
// focuses it on the map. The panel is one card (ui/card.ts, the panels redesign): kicker, title, one sentence,
// the files or the diff, one primary action (READ THE DIFF, CHART IT), two ghosts, then "details".
import type { DiffView, UnseenFile } from '../../../src/core/contract/api.js';
import { beaconTextProblem, cleanBeaconText } from '../../../src/core/beacon-text.js';
import { BEACON_TEXT_MAX, type BeaconView } from '../../../src/core/contract/beacons.js';
import type { ChartAction, FogReason, FogView, StartFile } from '../../../src/core/contract/fog.js';
import type { DirId, FileId } from '../../../src/core/snapshot/types.js';
import { ViewError, type DataClient } from '../data/client.js';
import { startFiles } from '../model/fog.js';
import { baselineState, diffFreshness, diffNotes, fogKey, gitDiffCommand, lineKind, sectionTitle, seenOnOpen, shortSha } from '../model/review.js';
import { UI_COLOURS } from './colours.js';
import { cardCta, cardGhosts, cardHead, cardMore, cardText, type CardRole } from './card.js';
import { byId } from './dom.js';
import { onFontChange, readingFont } from './font-pref.js';

export interface PanelHost {
  client: Pick<DataClient, 'fog' | 'unseen' | 'diff' | 'chart' | 'beacon'>;
  /** The view's fog entry point (View.fogTicket / applyFog): a ticket before each fog-carrying request. */
  fogTicket(): number;
  applyFog(fog: FogView, ticket: number): boolean;
  /** Polite screen-reader announcement. */
  announce(text: string): void;
  /** Hands keyboard focus back to the 3D view. */
  release(): void;
  /** #79: a ticket taken before a note is sent, and the beacon view its write answered with, to draw under it (Qodo 29b6e331). */
  beaconTicket(): number;
  applyBeacons(view: BeaconView, ticket: number): void;
  /** #211: the file whose diff is open (null: none) changed: the map draws its constellation. */
  focusFile?(fileId: string | null): void;
  /** #210: a "start here" file was opened: the map focuses it on its body (`home`, null: the star). */
  openStart?(file: StartFile, home: DirId | null): void;
  /** #212: opens the connections panel on a file (what it imports, what imports it, what changes with it). */
  connections?(file: { fileId: FileId; path: string }): void;
  /** #203: start a mission on this body's top file (`file` null), or on the file whose diff is open. */
  startMission?(home: DirId | null, file: { fileId: FileId; path: string } | null): void;
  /** #206: start an incident drill (the bug may be anywhere: finding its planet is the first step). */
  startDrill?(): void;
  /** #204: a call-chain mission from the open diff's file. */
  startChain?(file: { fileId: FileId; path: string }): void;
  /**
   * A mission, drill or chain card stands in the review card's place (card.css hides the panel while one is open): no
   * diff opens, and so nothing is marked read, while it does (Rule 1: only a diff on screen counts as read).
   */
  covered?(): boolean;
}

const STAR_NAME = 'the star: root files and unmatched tests';
/** Files listed at once; more on request, so a first run's thousands of fogged files stay cheap. The count is always shown (Rule 1). */
const LIST_PAGE = 200;
const say = (e: unknown) => (e instanceof ViewError ? e.title : 'something went wrong');

/**
 * An open diff: what it was opened from, the answer, its lines and its captain's log field, each built
 * once (they never depend on the text scale, and a rebuild must keep what the user typed). `seen`
 * (#201): opening it charted the file at the diff's head, so it is haze now.
 */
interface OpenDiff { file: UnseenFile; view: DiffView; pre: HTMLPreElement; log: HTMLInputElement; seen: boolean; anchor: LineAnchor | null }

/**
 * #196: where an open diff is scrolled, as a line rather than a pixel offset: the first line in view (each is
 * one span of the diff), how far into it the view starts (0–1), and the diff's scrollHeight when read.
 */
interface LineAnchor { line: number; frac: number; height: number }

/** The first line in view of a scrolled diff, read from its layout; null at the top. */
function anchorOf(pre: HTMLElement): LineAnchor | null {
  if (pre.scrollTop <= 0) return null;
  const lines = pre.children, top = pre.getBoundingClientRect().top + pre.clientTop;
  let lo = 0, hi = lines.length - 1, at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid]!.getBoundingClientRect().bottom > top) { at = mid; hi = mid - 1; } else lo = mid + 1;
  }
  if (at < 0) return null;
  const r = lines[at]!.getBoundingClientRect();
  return { line: at, frac: r.height > 0 ? Math.min(1, Math.max(0, (top - r.top) / r.height)) : 0, height: pre.scrollHeight };
}

/** Scrolls `pre` so the anchor's line is first in view again, as far into it as before. */
function scrollToLine(pre: HTMLElement, a: LineAnchor): void {
  const line = pre.children[a.line];
  if (!line) return;
  const r = line.getBoundingClientRect();
  pre.scrollTop += r.top + a.frac * r.height - (pre.getBoundingClientRect().top + pre.clientTop);
}

export class Panel {
  private readonly root = byId<HTMLElement>('panel');
  private px = 2;
  private dpr = 1;
  private fog: FogView | null = null;
  /** fogKey of `fog`: the fog event that follows the panel's own write repeats it, and changes nothing. */
  private fogSeen = '';
  private home: { id: DirId | null; name: string } = { id: null, name: STAR_NAME };
  private files: UnseenFile[] = [];
  private shown = LIST_PAGE;
  /** The list is behind an open diff and the fog changed: reload it on the way back. */
  private listStale = false;
  private open: OpenDiff | null = null;
  private note = '';
  /** #384: the note the list's last failed request left, so the next one that works takes it down. */
  private listNote = '';
  private busy = false;
  /** The baseline offer was turned down: not offered again this launch (Rule 6: no nagging). */
  private dismissed = false;
  /**
   * Closed until the next selection, or until shown (map chrome C): it starts closed, so the map opens with nothing
   * over the star, and free flight on the star doesn't reopen it (a click on a planet, `]` or show() does).
   */
  private closed = true;
  /** show()'s file: its diff opens once the list it's on has loaded (the corner HUD's "review next file", a drone card's REVIEW ITS FILES). */
  private pending: { fileId: string; path: string | null } | null = null;
  /** The view was given no usable fog (null): said so, never drawn as clear. */
  private unavailable = false;
  /** Request generations: an answer for a selection or fog that has since changed is dropped. */
  private listGen = 0;
  private diffGen = 0;
  /** The open diff's file last told to the host (#211). */
  private told: string | null = null;
  /** #201: the write that charts a diff as it opens, while it's out; Chart waits for it, so the two never race. */
  private seenWrite: Promise<void> | null = null;
  /**
   * #166: captain's log notes typed and not yet left, by file. A rebuild of that file's diff (Reload diff, a
   * 409, a fog outage) gets its draft back; another file never does. Dropped once left, or with another planet.
   */
  private readonly drafts = new Map<string, string>();
  /** The card's "details" row was left open: it stays open across a rebuild, until another planet. */
  private moreOpen = false;

  constructor(private readonly host: PanelHost) {
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (this.open) this.back();
      else this.close();
    });
    onFontChange(() => this.render());
    // Follow-up D: the card's width changes (its handle, a diff opening wider): the bitmap words wrap to it again.
    if (typeof ResizeObserver === 'function') {
      let was = 0;
      new ResizeObserver(() => {
        const w = this.root.clientWidth;
        if (w > 0 && Math.abs(w - was) >= 8) { const first = was === 0; was = w; if (!first) this.render(); }
      }).observe(this.root);
    }
  }

  /** The bitmap text scale (device px per font px), as the HUD's. */
  scale(px: number, dpr: number): void {
    if (px === this.px && dpr === this.dpr) return;
    this.px = px;
    this.dpr = dpr;
    this.render();
  }

  /** Every fog the view takes. The list follows it; an open diff is checked against it. */
  setFog(fog: FogView | null): void {
    const key = fog === null ? '' : fogKey(fog);
    if (fog !== null && this.fog !== null && key === this.fogSeen) return;
    this.fog = fog;
    this.fogSeen = key;
    if (fog !== null && this.drafts.size > 0) {
      // #166: a file gone at this head takes its draft with it, so it never comes back with a file of the same path.
      const there = new Set<string>(fog.files.map((f) => f.fileId));
      for (const id of this.drafts.keys()) if (!there.has(id)) this.drafts.delete(id);
    }
    // No usable fog view: nothing can be listed or charted, and nothing is shown as clear (Rule 1).
    this.unavailable = fog === null;
    if (fog === null) {
      this.open = null;
      this.diffGen++; // a diff still loading must not reopen when a usable fog returns (PR #108 r1 #6)
    }
    if (this.open && fog && diffFreshness(this.open.view, fog, this.open.seen) === 'stale') this.note = 'This file\'s unseen range changed, so this diff is out of date. Reload it to chart.';
    if (this.open) this.listStale = true;
    else void this.loadList();
    this.render();
  }

  /** The focused planet changed (null: free flight, the star's files). */
  select(id: DirId | null, name: string | null): void {
    const title = id === null ? STAR_NAME : name ?? id;
    if (id === null && this.home.id === null && this.closed) return; // free flight on the star again (Esc, Home): it stays closed
    if (id === this.home.id && !this.closed) {
      // The same planet after a reload: its path may have changed under its id (PR #108 r1 #9).
      if (title !== this.home.name) { this.home = { id, name: title }; this.render(); }
      return;
    }
    // #166: drafts go with another planet only, never on a reselect of this one after a close (Qodo bd3c4661).
    if (id !== this.home.id) { this.drafts.clear(); this.moreOpen = false; }
    this.home = { id, name: title };
    this.open = null;
    this.pending = null;
    // A diff still loading for the old selection must not open under the new one (Qodo local r1 #2).
    this.diffGen++;
    this.closed = false;
    this.note = this.listNote = '';
    this.files = [];
    this.shown = LIST_PAGE;
    void this.loadList();
    this.render();
  }

  /**
   * Opens the panel on the body in view (select() chose it), and with `fileId` that file's diff once its list has
   * loaded, when it's one of the unseen files there; otherwise the list, with keyboard focus on its first file. The
   * corner HUD's "review next file" and a drone card's REVIEW ITS FILES both come here, after focusing the file's
   * body; `path`, when given, is said if the file has nothing unseen there.
   */
  show(fileId: string | null = null, path: string | null = null): void {
    if (!this.closed && (fileId === null || this.open?.file.fileId === fileId)) return; // already showing it
    this.closed = false;
    this.pending = fileId === null ? null : { fileId, path };
    if (this.open) { this.open = null; this.diffGen++; }
    this.note = '';
    void this.loadList();
    this.render('list');
  }

  get isOpen(): boolean { return !this.root.hidden; }

  /** Closes the card as its × does, but leaves keyboard focus where it is (the tour's steps: its card keeps it). */
  hide(): void {
    if (this.closed) return;
    this.closed = true;
    this.pending = null;
    this.render();
  }

  private close(): void {
    this.closed = true;
    this.pending = null;
    this.render();
    this.host.release();
  }

  private back(): void {
    this.open = null;
    this.note = '';
    this.diffGen++;
    if (this.listStale) void this.loadList();
    this.render();
  }

  /** A fresh fog after a 409: the server's head moved past the one this view showed. */
  private async refetchFog(): Promise<FogView | null> {
    try {
      const ticket = this.host.fogTicket();
      const fog = await this.host.client.fog();
      this.host.applyFog(fog, ticket);
      return fog;
    } catch (e) {
      this.note = say(e);
      this.render();
      return null;
    }
  }

  private async loadList(retry = true): Promise<void> {
    const fog = this.fog;
    if (!fog || this.closed) return;
    this.listStale = false;
    const gen = ++this.listGen;
    try {
      const r = await this.host.client.unseen(this.home.id, fog.head);
      if (gen !== this.listGen) return;
      if (r.ok) {
        this.files = r.files;
        // #384 (Qodo 5172a149): an earlier failure's note is out of date now; a note something else left stays.
        if (this.listNote !== '' && this.note === this.listNote) this.note = '';
        this.listNote = '';
      } else if (r.head !== undefined) {
        // #428 (Qodo abc4a242): a failed refetch's error is this list's too, so the next list that loads clears it
        if (retry && (await this.refetchFog()) === null) this.listNote = this.note;
        return;
      } else {
        this.files = [];
        this.note = this.listNote = 'This planet is no longer in the layout.';
      }
    } catch (e) {
      if (gen === this.listGen) this.note = this.listNote = say(e);
    }
    const want = gen === this.listGen ? this.pending : null;
    if (want !== null) {
      this.pending = null;
      const f = this.files.find((x) => x.fileId === want.fileId);
      if (f && !this.open) { void this.openDiff(f); return; }
      if (!f && want.path !== null) this.note = `${want.path} has nothing unseen to read here.`;
    }
    if (!this.open) this.render();
  }

  private async openDiff(file: UnseenFile, retry = true): Promise<void> {
    const fog = this.fog;
    if (!fog || this.host.covered?.()) return;
    const gen = ++this.diffGen;
    this.note = `loading the diff of ${file.path}…`;
    this.render();
    try {
      const r = await this.host.client.diff(file.fileId, fog.head);
      if (gen !== this.diffGen) return;
      // A card opened over the panel while the diff loaded: it isn't shown, so it isn't opened or marked read.
      if (r.ok && this.host.covered?.()) { this.note = ''; this.render(); return; }
      if (r.ok) {
        const o: OpenDiff = { file, view: r, pre: this.lines(r, file.path), log: this.logField(file.fileId), seen: false, anchor: null };
        o.pre.addEventListener('scroll', () => { o.anchor = anchorOf(o.pre); }, { passive: true }); // read before any reflow (#196)
        this.open = o;
        this.note = '';
        this.render('chart');
        this.host.announce(`showing the unseen diff of ${file.path}`);
        if (seenOnOpen(r)) this.markSeen(o);
        return;
      }
      if (r.head !== undefined) {
        this.note = 'The repository moved on; reloading.';
        const next = await this.refetchFog();
        if (next && retry && gen === this.diffGen) return this.openDiff(file, false);
        return;
      }
      // #383 (Qodo 54137ee5): the diff shown before (a reload's) goes with the file, and the list comes back.
      // #415: a partial clone lacks a version of the file the diff needs, and Commet never fetches it.
      this.open = null;
      this.note = r.error === 'unreadable'
        ? `${file.path}'s unseen diff needs file versions this partial clone doesn't store; Commet never fetches them. Fetch them with git, then open it again.`
        : `${file.path} is no longer in the repository at this head.`;
      if (this.listStale) void this.loadList();
    } catch (e) {
      if (gen === this.diffGen) this.note = say(e);
    }
    this.render();
  }

  /**
   * One chart write, recorded at the head the user saw (#58). `ok` runs before the new fog is taken.
   * Buttons stay enabled meanwhile (a second press is ignored), so keyboard focus stays put.
   */
  private async write(action: ChartAction, done: string, ok: () => void = () => {}): Promise<'ok' | 'unknown-head' | 'failed'> {
    if (this.busy) return 'failed';
    this.busy = true;
    this.root.setAttribute('aria-busy', 'true');
    try {
      const ticket = this.host.fogTicket();
      const r = await this.host.client.chart(action);
      if (r.ok) {
        this.note = '';
        ok();
        // A newer fog won the ticket race but may predate this write: read the current one (PR #108 r1 #2).
        if (!this.host.applyFog(r.fog, ticket)) await this.refetchFog();
        this.host.announce(done);
        return 'ok';
      }
      if (r.head !== undefined) {
        this.note = 'Nothing was charted: the repository moved past the head you were looking at. The view reloaded; look again.';
        await this.refetchFog();
        return 'unknown-head';
      }
      this.note = `Nothing was charted: ${r.error}.`;
    } catch (e) {
      this.note = `Nothing was charted: ${say(e)}`;
    } finally {
      this.busy = false;
      this.root.setAttribute('aria-busy', 'false');
    }
    return 'failed';
  }

  /**
   * #201 (AC2): a diff shown whole is a review, so opening it charts its file at the diff's own head
   * (#58), moving it from fogged to haze (seen), never to clear. The diff stays open; Chart still
   * leaves a captain's log note. A refusal leaves the file fogged and is said.
   */
  private markSeen(o: OpenDiff): void {
    // Set before the write, so the fog event it causes (which can land before its own answer) reads as
    // this chart, not as a moved range. Charting a file that isn't fogged can't cover anything unseen.
    o.seen = true;
    const failed = (why: string) => {
      o.seen = false;
      if (this.open !== o) return;
      this.note = `Opening it didn't mark ${o.file.path} seen: ${why}. Chart still can.`;
      this.render();
    };
    const write = (async () => {
      try {
        const ticket = this.host.fogTicket();
        const r = await this.host.client.chart({ kind: 'chart', fileId: o.view.fileId, at: o.view.at });
        if (r.ok) {
          // A newer fog won the ticket race but may predate this write: read the current one (PR #108 r1 #2).
          if (!this.host.applyFog(r.fog, ticket)) await this.refetchFog();
          return;
        }
        if (r.head !== undefined) {
          o.seen = false;
          await this.refetchFog();
        } else failed(r.error);
      } catch (e) {
        failed(say(e));
      }
    })();
    this.seenWrite = write;
    void write.finally(() => { if (this.seenWrite === write) this.seenWrite = null; });
  }

  private async chart(): Promise<void> {
    const o = this.open;
    if (!o || !this.fog) return;
    if (this.seenWrite) await this.seenWrite;
    if (!this.fog || diffFreshness(o.view, this.fog, o.seen) === 'stale') return;
    // #79: an invalid note stops the chart before anything is written, so the user can fix it.
    const typed = o.log.value;
    const note = cleanBeaconText(typed);
    const problem = note === '' ? null : beaconTextProblem(note);
    if (problem) {
      this.note = `Nothing was charted: ${problem}.`;
      this.render('note');
      return;
    }
    // Only this diff closes: the user may have opened another while the write was out (PR #108 r1 #5).
    let closed = false;
    const close = () => { if (this.open === o) { this.open = null; closed = true; } };
    const r = await this.write({ kind: 'chart', fileId: o.view.fileId, at: o.view.at }, `charted ${o.file.path}`, () => {
      close();
      this.files = this.files.filter((f) => f.fileId !== o.view.fileId);
    });
    if (r === 'unknown-head') close();
    // The local filter is only for the moment between: the list is reloaded from the server, so a file
    // still unseen (a newer fog won the ticket race, or newer work arrived) comes back (Qodo local r1 #1).
    if (r === 'ok') void this.loadList();
    // Focus follows only when this diff closed; otherwise it stays where the user moved it. Done before
    // the note is sent, so its round trip never moves focus after the user has moved on (Qodo 9a76b01a).
    this.render(closed ? 'list' : undefined);
    // The note is left on the file just charted, at the head the chart was recorded at. Its draft goes once
    // that is done, unless it was typed on meanwhile (Qodo 09654b78); a note that wasn't left stays a draft for this file (#166).
    const id = o.file.fileId;
    if (r === 'ok' && (note === '' || (await this.leaveBeacon(o, note))) && (this.drafts.get(id) ?? '') === typed) this.drafts.delete(id);
  }

  /**
   * #79: one note, after its chart was written. A refusal or failure is always said in the status line;
   * it's written in the panel only while the panel still shows what the chart left (no diff opened or
   * closed, no other planet chosen since), so it never lands on another review (Qodo 9a76b01a). The
   * chart stands either way. True when the beacon was left.
   */
  private async leaveBeacon(o: OpenDiff, text: string): Promise<boolean> {
    const gen = this.diffGen;
    const ticket = this.host.beaconTicket();
    let failed: string;
    try {
      const r = await this.host.client.beacon({ fileId: o.view.fileId, at: o.view.at, text });
      if (r.ok) {
        this.host.applyBeacons(r.beacons, ticket);
        this.host.announce(`charted ${o.file.path} and left a beacon: ${text}`);
        return true;
      }
      failed = `Charted, but the beacon was not left: ${r.head !== undefined ? 'the repository moved on' : r.error}.`;
    } catch (e) {
      failed = `Charted, but the beacon was not left: ${say(e)}`;
    }
    this.host.announce(failed);
    if (gen !== this.diffGen) return false;
    this.note = failed;
    this.render();
    return false;
  }

  // ---- DOM ----

  /**
   * The captain's log field of an open diff: plain text, one line; Enter charts. No `maxLength`: it
   * counts UTF-16 units and would cut a note of emoji at half the limit, so the shared rule alone
   * decides and says why when it refuses (Qodo 68bd470a). It starts with the file's draft and keeps it (#166).
   */
  private logField(fileId: string): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = this.drafts.get(fileId) ?? '';
    input.addEventListener('input', () => {
      if (input.value === '') this.drafts.delete(fileId);
      else this.drafts.set(fileId, input.value);
    });
    input.dataset['key'] = 'note';
    input.autocomplete = 'off';
    input.placeholder = 'what did you learn? (optional)';
    input.setAttribute('aria-label', `Captain's log: an optional one-line note on what you learned, at most ${BEACON_TEXT_MAX} characters, shown as a beacon on the planet when you chart`);
    input.addEventListener('keydown', (e) => {
      // An Enter that confirms an IME composition (isComposing, or Safari's keyCode 229 just after it)
      // is part of typing, never a chart, which the view can't undo (Qodo 5d3773a4).
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      void this.chart();
    });
    return input;
  }

  /** The card's inner width, CSS px, for wrapping its bitmap words (the card's own width before it is laid out). */
  private width(): number {
    const w = this.root.clientWidth;
    return (typeof w === 'number' && w > 0 ? w : 440) - 40;
  }

  private bitmap(text: string, colour: string = UI_COLOURS.ink, spoken = false, role: CardRole = 'body', backing?: string): HTMLElement {
    return cardText(text, role, this.px, this.dpr, colour, this.width(), spoken, backing);
  }

  /**
   * `el` with `text` drawn in the bitmap font, and `name` as its DOM text for assistive tech. In a reading font,
   * text that is its own name (a heading) is shown once as that name, with no second copy.
   */
  private labelled<T extends HTMLElement>(el: T, text: string, name: string, colour: string = UI_COLOURS.ink, role: CardRole = 'body', backing?: string): T {
    if (text === name && readingFont()) {
      el.append(this.bitmap(text, colour, true, role, backing));
      return el;
    }
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = name;
    el.append(this.bitmap(text, colour, false, role, backing), sr);
    return el;
  }

  /**
   * A native button whose visible text is the bitmap font and whose accessible name is `name`. `role` 'cta': the card's
   * one primary action, full width, its words dark on the teal.
   */
  private button(key: string, label: string, name: string, onClick: () => void, disabled = false, role: CardRole = 'body'): HTMLButtonElement {
    const cta = role === 'cta';
    const colour = disabled ? UI_COLOURS.dim : cta ? UI_COLOURS.space : UI_COLOURS.ink;
    // The primary action's words are capitals, as the mockup draws them (the bitmap font has its own capitals).
    const b = this.labelled(document.createElement('button'), cta ? label.toUpperCase() : label, name, colour, role, cta && !disabled ? UI_COLOURS.accent : undefined);
    b.type = 'button';
    b.dataset['key'] = key;
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return cta ? cardCta(b) : b;
  }

  private heading(text: string, level: 'h2' | 'h3', name = text, role: CardRole = 'body'): HTMLElement {
    return this.labelled(document.createElement(level), text, name, UI_COLOURS.ink, role);
  }

  private text(text: string, cls = 'note'): HTMLParagraphElement {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    return p;
  }

  /** The card's kicker (`tag` h2 in a diff: the planet it's on), in the bitmap font, its words its name unless `name`. */
  private kicker(text: string, name = text, tag_: 'span' | 'h2' = 'span'): HTMLElement {
    return this.labelled(document.createElement(tag_), text, name, UI_COLOURS.dim, 'kicker');
  }

  /** The card's one sentence. */
  private sentence(text: string): HTMLElement {
    return this.labelled(document.createElement('p'), text, text, UI_COLOURS.dim, 'body');
  }

  private closeButton(): HTMLButtonElement {
    return this.button('close', '×', 'Close the review panel', () => this.close());
  }

  /** The body's short name: the planet's path, or "root files" for the star. */
  private place(): string {
    return this.home.id === null ? 'root files' : this.home.name;
  }

  /** A path as the card lists it: under the focused planet's folder, without it. */
  private rel(path: string): string {
    const pre = `${this.home.name}/`;
    return this.home.id !== null && path.startsWith(pre) ? path.slice(pre.length) : path;
  }

  private baselineBox(fog: FogView): HTMLElement | null {
    const state = baselineState(fog, this.dismissed);
    if (state === null) return null;
    const box = document.createElement('div');
    box.className = 'baseline';
    const head = shortSha(fog.head);
    if (state === 'offer') {
      box.append(this.text(`Nothing is charted yet, so everything agents, teammates or unknown authors changed is fogged. You can chart everything up to ${head} as your baseline, and undo it later.`),
        this.button('baseline', `chart everything up to ${head} as my baseline`, `Chart everything up to ${head} as my baseline`,
          () => void this.write({ kind: 'baseline', at: fog.head }, `baseline set at ${head}`).then(() => this.render('undo'))),
        this.button('dismiss', 'not now', 'Not now: keep everything fogged', () => { this.dismissed = true; this.render(); }));
    } else {
      const at = shortSha(fog.baseline!);
      box.append(this.bitmap(`baseline at ${at}`, UI_COLOURS.dim),
        this.button('undo', 'undo baseline', `Undo the baseline at ${at}`,
          () => void this.write({ kind: 'baseline-undo', at: fog.head }, 'baseline undone').then(() => this.render('baseline'))));
    }
    return box;
  }

  /**
   * #210 (U12): the body's "start here" order, the fog view's own list (learningOrder: its heaviest files
   * not yet clear, trivial ones left out), each a button that focuses the file on the map. The files the card
   * lists already (its unseen files) aren't listed twice. None left: no box.
   */
  private startBox(fog: FogView): HTMLElement | null {
    const listed = new Set(this.files.map((f) => f.fileId));
    const all = startFiles(fog, this.home.id);
    const start = all.filter((f) => !listed.has(f.fileId));
    if (start.length === 0 || !this.host.openStart) return null;
    const box = document.createElement('div');
    box.className = 'start';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Start here: the heaviest files not yet understood, in order');
    box.append(this.bitmap('start here', UI_COLOURS.dim));
    // Rows, not list items: the unseen list's `li button`s stay the panel's first file to fall back to (render).
    start.forEach((f, k) => {
      const row = document.createElement('div');
      const level = f.state === 'haze' ? 'misted' : 'fogged';
      const n = all.indexOf(f) + 1;
      row.append(this.button(`start:${f.fileId}`, `${k + 1}. ${this.rel(f.path)}`, `Start here, ${n} of ${all.length}: ${f.path}, ${level}, weight ${f.weight}. Focus it on the map.`,
        () => this.host.openStart?.(f, this.home.id)), this.text(level, 'note dim'));
      box.append(row);
    });
    return box;
  }

  /** The unseen files, one row each: its name under the planet and who changed it, in plain words. */
  private listBox(): HTMLElement {
    const box = document.createElement('div');
    box.className = 'list';
    const ul = document.createElement('ul');
    ul.className = 'card-files';
    for (const f of this.files.slice(0, this.shown)) {
      const li = document.createElement('li');
      li.append(this.button(`file:${f.fileId}`, this.rel(f.path), `${f.path}, unseen since ${shortSha(f.since)}: ${f.reasons.join(', ')}. Show its diff.`,
        () => void this.openDiff(f)), this.text(whoShort(f.reasons), 'note dim'));
      ul.append(li);
    }
    box.append(ul);
    const more = this.files.length - this.shown;
    if (more > 0) {
      box.append(this.button('more', `show ${Math.min(more, LIST_PAGE)} more (${more} not listed)`, `Show more unseen files: ${more} not listed yet`,
        () => { this.shown += LIST_PAGE; this.render('more'); }));
    }
    return box;
  }

  /** The diff's lines, monospace in palette colours, as text nodes only. */
  private lines(v: DiffView, path: string): HTMLPreElement {
    const pre = document.createElement('pre');
    pre.className = 'diff';
    pre.tabIndex = 0;
    pre.setAttribute('aria-label', `unseen diff of ${path}`);
    const span = (text: string, cls: string) => {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = `${text}\n`;
      pre.append(s);
    };
    for (const s of v.sections) {
      span(sectionTitle(s), 'sec');
      for (const h of s.hunks) {
        span(h.header, 'meta');
        for (const l of h.lines) span(l, lineKind(l));
      }
    }
    return pre;
  }

  /** "details >": what the card holds behind its one row, kept open or closed across a rebuild. */
  private more(parts: readonly string[], body: HTMLElement[]): HTMLDetailsElement | null {
    if (body.length === 0) return null;
    const words = parts.join(' · ');
    return cardMore(this.labelled(document.createElement('span'), words, `More: ${words}`, UI_COLOURS.dim), body, this.moreOpen, (open) => { this.moreOpen = open; });
  }

  /** The card for the planet's (or the star's) list of unseen files. */
  private listCard(fog: FogView): HTMLElement[] {
    const n = this.files.length;
    const first = this.files[0];
    const star = this.home.id === null;
    // #203: no "quiz me" where the start list is empty: nothing there is left to understand (Qodo e7e4a5a3).
    const quiz = this.host.startMission && startFiles(fog, this.home.id).length > 0 ? this.missionButton(null) : null;
    const line = n > 0 ? `${n === 1 ? 'One file' : `${n} files`} changed since you last looked. Read ${n === 1 ? 'it' : 'one'}, then chart it.`
      : quiz ? 'Nothing new to read here. Quiz yourself on what you read.' : 'Nothing new to read here.';
    const parts: HTMLElement[] = cardHead({
      kicker: this.kicker(`${star ? 'the star' : 'planet'} · ${n === 0 ? 'nothing unseen' : `${n} fogged`}`),
      title: this.heading(this.place(), 'h2', this.home.name, 'title'),
      line: this.sentence(line),
      close: this.closeButton(),
    });
    parts.push(this.listBox()); // empty when nothing is unseen: the sentence says so
    if (first) parts.push(this.button('read', 'read the diff', `Read the unseen diff of ${first.path}`, () => void this.openDiff(first), false, 'cta'));
    else if (quiz) parts.push(cardCta(quiz));
    if (first && quiz) parts.push(cardGhosts(quiz));
    if (this.note) parts.push(this.text(this.note));
    const names: string[] = [];
    const body: HTMLElement[] = [];
    const start = this.startBox(fog);
    if (start) { names.push('start here'); body.push(start); }
    if (this.host.startDrill) {
      names.push('drill');
      body.push(this.button('drill', 'incident drill', 'Start an incident drill: find a planted bug from its symptom', () => this.host.startDrill?.()));
    }
    const b = this.baselineBox(fog);
    if (b) { names.push(baselineState(fog, this.dismissed) === 'offer' ? 'set a baseline' : 'baseline'); body.push(b); }
    const more = this.more(names, body);
    if (more) {
      // The first-run tour's last step points here (onboarding O4): the start-here list is behind this row.
      if (startFiles(fog, this.home.id).length > 0 && this.host.openStart) more.dataset['tour'] = 'start-here';
      parts.push(more);
    }
    return parts;
  }

  /** The card for an open diff: the file's planet and fog, the file, who changed how much, the diff, then Chart. */
  private diffCard(o: OpenDiff, fog: FogView): HTMLElement[] {
    const v = o.view;
    const fresh = diffFreshness(v, fog, o.seen);
    const stale = fresh === 'stale';
    const now = fog.files.find((f) => f.fileId === v.fileId)?.state;
    const level = now === 'haze' ? 'misted file' : now === 'clear' ? 'clear file' : 'fogged file';
    const name = o.file.path.slice(o.file.path.lastIndexOf('/') + 1);
    const parts: HTMLElement[] = cardHead({
      back: this.button('back', `< ${this.place()}`, 'Back to the list of unseen files', () => this.back()),
      kicker: this.kicker(level, this.home.name, 'h2'), // the back tab names the planet
      title: this.heading(name, 'h3', o.file.path, 'title'),
      line: this.sentence(changeLine(o.file.reasons, v, stale)),
      close: this.closeButton(),
    });
    const box = document.createElement('div');
    box.className = 'review';
    for (const n of diffNotes(v)) box.append(this.text(n));
    if (fresh === 'newer') box.append(this.text(`Newer commits arrived. Chart covers what this diff shows, up to ${shortSha(v.at)}; anything newer stays fogged.`));
    box.append(o.pre);
    if (v.since !== null) {
      const log = document.createElement('div');
      log.className = 'log';
      log.append(this.bitmap("captain's log", UI_COLOURS.dim), o.log);
      box.append(log);
    }
    parts.push(box);
    if (v.since !== null) {
      parts.push(this.button('chart', stale ? 'reload first' : 'chart it', stale ? 'Chart: reload the diff first'
        : `Chart ${o.file.path}: mark this change reviewed, up to ${shortSha(v.at)}`, () => void this.chart(), stale, 'cta'));
    }
    const ghosts: HTMLButtonElement[] = [];
    if (stale) ghosts.push(this.button('reload', 'reload diff', 'Reload the diff', () => void this.openDiff(o.file)));
    if (this.host.startMission) ghosts.push(this.missionButton({ fileId: o.file.fileId, path: o.file.path }));
    const at = this.files.findIndex((f) => f.fileId === o.file.fileId);
    const next = this.files.find((f, i) => i > at && f.fileId !== o.file.fileId);
    if (next) ghosts.push(this.button('next', 'next file', `Next file: show the unseen diff of ${next.path}`, () => void this.openDiff(next)));
    if (ghosts.length > 0) parts.push(cardGhosts(...ghosts.slice(0, 2)));
    if (this.note) parts.push(this.text(this.note));
    const names: string[] = [];
    const body: HTMLElement[] = [];
    body.push(this.text(v.since === null ? 'Nothing here is unseen any more.' : `Unseen since ${shortSha(v.since)}, shown up to ${shortSha(v.at)}.`, 'note dim'));
    if (o.seen && now === 'haze') body.push(this.text('Read: opening this diff charted it, so it is misted now (read, not yet understood).', 'note dim'));
    const connections = this.host.connections;
    if (connections) {
      names.push('connections');
      body.push(this.button('connections', 'connections', `Connections of ${o.file.path}: what it imports, what imports it and what changes with it`,
        () => connections({ fileId: o.file.fileId, path: o.file.path })));
    }
    const startChain = this.host.startChain;
    if (startChain) {
      names.push('chain');
      body.push(this.button('chain', 'trace a chain from here', `Trace a call chain from ${o.file.path}: find where its flow goes next, hop by hop`,
        () => startChain({ fileId: o.file.fileId, path: o.file.path })));
    }
    const cmd = v.truncated ? gitDiffCommand(v) : null;
    if (cmd) {
      names.push('git command');
      const code = document.createElement('code');
      code.className = 'cmd';
      code.textContent = cmd;
      body.push(code, this.button('copy', 'copy command', 'Copy the git diff command', () => {
        navigator.clipboard?.writeText(cmd).then(() => this.host.announce('command copied'), () => this.host.announce('copy failed: select the command instead'));
      }));
    }
    const b = this.baselineBox(fog);
    if (b) { names.push('baseline'); body.push(b); }
    const more = this.more(names.length > 0 ? names : ['details'], body);
    if (more) parts.push(more);
    return parts;
  }

  /** #203: "quiz me", on the body's top file (`file` null) or on the open diff's file. */
  private missionButton(file: { fileId: FileId; path: string } | null): HTMLButtonElement {
    const home = this.home.id;
    return file
      ? this.button('mission-file', 'quiz me', `Start a mission: a quiz on ${file.path}`, () => this.host.startMission?.(home, file))
      : this.button('mission', 'quiz me', `Start a mission on ${this.home.name}: a quiz on its foggiest file`, () => this.host.startMission?.(home, null));
  }

  /**
   * Rebuilds the panel (an open diff's lines are reattached, not rebuilt, and keep their scroll
   * position). Keyboard focus stays on the same control, by key, or moves to the control `focus`
   * names; when that control is gone (a charted file leaves the list, or `focus` is 'list'), to the
   * list's first file, else to close.
   */
  private render(focus?: string): void {
    // #211: every change to the open diff passes through here, so the map follows it from one place.
    const open = this.closed ? null : this.open?.file.fileId ?? null;
    if (open !== this.told) { this.told = open; this.host.focusFile?.(open); }
    const fog = this.fog;
    this.root.hidden = this.closed || (fog === null && !this.unavailable);
    if (this.root.hidden) return;
    if (!fog) {
      this.root.replaceChildren(...cardHead({ kicker: this.kicker('review'), title: this.heading(this.place(), 'h2', this.home.name, 'title'), close: this.closeButton() }),
        this.text("The fog view isn't available, so nothing can be reviewed or charted right now. Everything counts as fogged until it loads."));
      return;
    }
    this.root.setAttribute('aria-busy', String(this.busy));
    const focused = document.activeElement instanceof HTMLElement && document.activeElement.closest('#panel') ? document.activeElement : null;
    // Moving the diff's lines into the new box resets their scroll offsets, so a redraw (a refused
    // note, a newer fog, a new text scale) would put the reader back at the top (#170). Read them
    // first, while the lines are still shown; a reflow goes back by line instead (#196).
    const pre = this.open?.pre;
    const kept = pre?.isConnected ? { pre, top: pre.scrollTop, left: pre.scrollLeft } : null;
    this.root.replaceChildren(...(this.open ? this.diffCard(this.open, fog) : this.listCard(fog)));
    if (kept) {
      // #196: a new text size reflows the lines, so the same pixel offset would show others: the same line then.
      const a = this.open?.pre === kept.pre ? this.open.anchor : null;
      if (a && kept.pre.scrollHeight !== a.height) scrollToLine(kept.pre, a);
      else kept.pre.scrollTop = kept.top;
      kept.pre.scrollLeft = kept.left;
    }
    // Focus inside the panel never drops to the page: a control without a key (the diff text, after
    // Escape closed it) falls back like a removed one (Qodo local r1 #5).
    const key = focus ?? (focused === null ? undefined : focused === this.open?.pre ? 'pre' : focused.dataset['key'] ?? '');
    if (key === undefined) return;
    const find = (k: string) => this.root.querySelector<HTMLElement>(`[data-key="${CSS.escape(k)}"]:not(:disabled)`);
    const target = key === 'pre' && this.open ? this.open.pre : (key ? find(key) : null) ?? this.root.querySelector<HTMLElement>('li button') ?? find('close');
    target?.focus({ preventScroll: true });
  }
}

/** Who changed a file, in plain words, from its fog reasons (the precise ones stay in its accessible name). */
const WHO: Readonly<Record<FogReason, string>> = {
  agent: 'an agent', mixed: 'an agent and a person', 'self-committed-agent-written': 'an agent, committed by you', teammate: 'a teammate',
  unknown: 'someone unknown', 'lineage-unknown': 'an untraced change',
};
const SHORT: Readonly<Record<FogReason, string>> = {
  agent: 'agent', mixed: 'agent + person', 'self-committed-agent-written': 'agent', teammate: 'teammate', unknown: 'unknown', 'lineage-unknown': 'untraced',
};

/** The list row's one word for who changed it: the first reason's. */
export const whoShort = (reasons: readonly FogReason[]): string => (reasons[0] ? SHORT[reasons[0]] : 'unknown');

/** The diff card's one sentence: who changed how many lines, then what to do ("An agent changed 1 line. Read it, then chart it."). */
export function changeLine(reasons: readonly FogReason[], v: Pick<DiffView, 'since' | 'sections'>, stale: boolean): string {
  if (v.since === null) return 'Nothing here is unseen any more.';
  const who = reasons[0] ? WHO[reasons[0]] : 'someone unknown';
  const n = v.sections.reduce((a, s) => a + s.hunks.reduce((b, h) => b + h.lines.filter((l) => l.startsWith('+') || l.startsWith('-')).length, 0), 0);
  const did = n === 0 ? `${who[0]!.toUpperCase()}${who.slice(1)} changed this file.` : `${who[0]!.toUpperCase()}${who.slice(1)} changed ${n === 1 ? '1 line' : `${n} lines`}.`;
  return `${did} ${stale ? 'Reload it to chart it.' : 'Read it, then chart it.'}`;
}
