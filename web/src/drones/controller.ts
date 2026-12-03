// Drones in live mode (#80): fetch GET /api/drones, pair it with the drawn layout, choose what to draw
// (select.ts), say it in the HUD and open the panel of a clicked drone. A failed fetch is announced and
// never blocks the map, as the fog's is. Everything the view needs from here is a call or two. The open
// panel asks for its session's files and timeline (#148), once per selection, for the drawn head only.
// A real session's panel offers its debrief (#213): a mission on what it changed, and a one-time notice
// offers it when a new session appears after a rescan; a debriefed session's drone and panel say so.
import type { DroneDetailResult, DroneSession, DroneView } from '../../../src/core/contract/drones.js';
import type { FogView } from '../../../src/core/contract/fog.js';
import type { FileId, SessionKey } from '../../../src/core/snapshot/types.js';
import type { MissionTarget } from '../mission/text.js';
import { debriefable, debriefMark, debriefTarget, markText, noticeAllowed, noticeFor, noticeText, type DebriefMark } from './debrief.js';
import { DebriefNotice } from './notice.js';
import type { OrbitPose } from '../camera/pose.js';
import { ViewError, type DataClient } from '../data/client.js';
import type { Rect } from '../labels/place.js';
import { byId } from '../ui/dom.js';
import type { View } from '../view.js';
import { detailAnnouncement, detailState, INFERRED_NOTE, LOADING, type DetailState } from './detail.js';
import { chooseDock, discBoxes, DOCK_INSET, dockBox, dockRoom, droneTrack } from './dock.js';
import { DronePanel } from './panel.js';
import { droneLabels, droneStatus, entryWith, selectDrones } from './select.js';

export interface DronesHost {
  view: View;
  client: Pick<DataClient, 'drones' | 'droneDetail'>;
  /** Polite screen-reader and status-line announcement. */
  announce(text: string): void;
  /** Something changed that needs a redraw. */
  redraw(): void;
  /** Hands keyboard focus back to the 3D view. */
  release(): void;
  /** The other panels laid over the view (the review panel), which the drone panel docks clear of when they're open (#189). */
  others(): readonly HTMLElement[];
  /** The HUD's bottom edge in the window (its controls and count lines; ui/hud.ts bottom()), CSS px, 0 while hidden: the top-right corner docks under it (#250). */
  hudBottom(): number;
  /** #213: starts a debrief mission (the mission panel, web/src/mission/panel.ts). */
  debrief(target: Extract<MissionTarget, { mode: 'debrief' }>): void;
  /** #213: the fog the map draws, the evidence a session's files are clear; null before one loads. */
  fog(): FogView | null;
  /** #213: whether a mission is open (the notice never interrupts one). */
  missionOpen(): boolean;
  /** #213: whether the help legend (`#help-panel`) is open; the notice never covers it. */
  helpOpen(): boolean;
  /** #213: whether a tour card (`#tour`) is open; the notice never covers it. */
  tourOpen(): boolean;
  /**
   * #213 AC 2: keeps "don't offer again" for the next launches (`POST /api/notices-set`): true once it's kept. Absent
   * where nothing can keep it (the demo, the dev fixtures): the notice then has no such button.
   */
  turnOffNotices?(): Promise<boolean>;
  /** The card's REVIEW ITS FILES: opens the review card on this file (the first the session edited). */
  review?(file: { fileId: FileId; path: string }): void;
}

const short = (head: string) => head.slice(0, 7);
/** An element's box in the window, CSS px; null when it's hidden or empty. */
const boxOf = (e: HTMLElement): Rect | null => {
  if (e.hidden) return null;
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};
const describe = (e: unknown): string => (e instanceof ViewError ? e.title : 'something went wrong');

export class Drones {
  private readonly panel = new DronePanel();
  private readonly line = byId<HTMLParagraphElement>('drones-hud');
  /** The drone view the drawing follows: always of the drawn layout's head, or null. */
  private data: DroneView | null = null;
  private shown: DroneSession[] = [];
  private gen = 0;
  /** Why the latest refresh didn't apply, shown beside the counts until a matching one does. */
  private note = '';
  /** The open panel's session detail (#148): whose, of which head, what it shows, and the request (gen) behind it. */
  private detail: { key: string; head: string; state: DetailState; gen: number } | null = null;
  /** Bumped by every detail request and every close, so a late answer is dropped. */
  private detailGen = 0;
  /** #213: every session key this visit has drawn, so only a later one is new; null until the first drone view lands. */
  private seen: Set<string> | null = null;
  /** #213: debriefs passed this visit, by session: the files they cleared (the server's answer), for a partial mark's count. */
  private readonly cleared = new Map<string, Set<FileId>>();
  /** #213: a session's files at HEAD, for its mark: from its panel's detail, or asked for once its debrief passed; with the head they're of. */
  private readonly filesOf = new Map<string, { head: string; files: readonly FileId[] }>();
  /** #213: the sessions whose marks need their files (a panel loaded them, or a debrief passed): each new scan asks again. */
  private readonly wanted = new Set<string>();
  /** #213: bumped by every new scan's drone view: a session's files asked for before it are of an older scan. */
  private scanGen = 0;
  /** #213: the new session a held notice offers once no mission, legend or tour card is open. */
  private pending: DroneSession | null = null;
  /** #213: the session the notice on show offers (stale once it's dismissed: the notice is then not open). */
  private offered: DroneSession | null = null;
  /** #213 AC 2: whether new sessions are offered at all (the stored switch, `setNoticesOn`; "don't offer again"). */
  private noticesOn = true;
  private readonly notice: DebriefNotice;

  constructor(private readonly host: DronesHost, notice?: DebriefNotice) {
    this.panel.onClose = () => { this.deselect(); host.release(); };
    this.panel.onDebrief = () => { const s = this.openAgentSession(); if (s) this.startDebrief(s); };
    this.panel.onReview = (f) => host.review?.(f); // the card's REVIEW ITS FILES
    this.notice = notice ?? new DebriefNotice();
  }

  /** The name the panel and the notice give a session's home. */
  private homeName(s: DroneSession): string {
    return s.home === 'star' || s.home === null ? 'the star' : this.host.view.model?.planets.find((p) => p.dirId === s.home)?.path ?? 'unknown';
  }

  /** #213: a debrief of `s`, as the mission panel runs every mission. Only a real session with files at HEAD has one. */
  private startDebrief(s: DroneSession): void {
    if (!debriefable(s)) return;
    this.notice.hide();
    this.offered = null;
    this.host.debrief(debriefTarget(s, this.homeName(s)));
  }

  /**
   * #213: "debrief it" on the notice: the session as the drones drawn have it now, re-checked when it's pressed
   * (a rescan may have taken it away meanwhile, Qodo da8f0243).
   */
  private debriefOffered(key: string): void {
    const s = this.data?.sessions.find((x) => x.key === key);
    if (!s || !debriefable(s)) { this.offered = null; this.host.announce('that agent session is no longer in this scan: nothing to debrief'); return; }
    this.startDebrief(s);
  }

  /**
   * #213: a mission, the help legend or a tour card opened: a notice on show steps aside and is held, to be offered
   * again once they close (offerHeld), so it never covers them (Qodo 21625277). A dismissed one isn't brought back.
   */
  holdNotice(): void {
    if (!this.offered || !this.notice.open) return;
    this.notice.hide();
    this.pending = this.offered;
    this.offered = null;
  }

  /**
   * A session's mark at `head` (debrief.ts debriefMark): always from the fog the map draws over its files at
   * HEAD, never from a pass remembered alone (Qodo cd19b254, 83c95675), so the panel and the label say the same.
   * Its files unknown (no panel opened, no debrief passed): no mark (Rule 1).
   */
  private mark(s: DroneSession, head = this.data?.head): DebriefMark {
    const f = this.filesOf.get(s.key);
    if (head === undefined || !f || f.head !== head) return null;
    return debriefMark(f.files, this.cleared.get(s.key) ?? null, this.host.fog());
  }

  /** The label marks only a whole debrief: every file it edited clear. */
  private labelled(s: DroneSession, head?: string): boolean { return this.mark(s, head)?.kind === 'debriefed'; }

  /**
   * #213: a mission passed (after the fog was refetched). A debrief's files it cleared are kept for its mark, and
   * its files at HEAD asked for when no panel loaded them, so its drone's label can say it too.
   */
  missionPassed(target: MissionTarget, cleared: readonly FileId[]): void {
    if (target.mode !== 'debrief') return;
    this.cleared.set(target.session, new Set([...(this.cleared.get(target.session) ?? []), ...cleared]));
    const head = this.data?.head;
    if (head !== undefined && this.filesOf.get(target.session)?.head !== head) void this.learnFiles(target.session, head);
    this.marksChanged();
  }

  /** #213: the fog changed (a pass, a chart, a rescan): the marks follow it. */
  fogChanged(): void { this.marksChanged(); }

  /** #213: a mark may have changed: the open panel's line and every drawn label follow. */
  private marksChanged(): void {
    const s = this.openAgentSession();
    if (s) this.panel.showDebrief(markText(this.mark(s)));
    this.relabel();
  }

  /**
   * #213: a session's files at HEAD for its mark, without its panel (a debrief started from the notice). None on a
   * failure: no mark. The answer counts only for the scan it was asked in: a newer one, even at the same head, may
   * list other files, and asks for its own (Qodo 3fdae5d2).
   */
  private async learnFiles(key: string, head: string): Promise<void> {
    this.wanted.add(key);
    const scan = this.scanGen;
    let got: DroneDetailResult;
    try { got = await this.host.client.droneDetail(key as SessionKey, head); } catch { return; }
    if (scan !== this.scanGen) return;
    const state = detailState(got, key, head);
    if (state.kind !== 'ready' || this.data?.head !== head) return;
    this.filesOf.set(key, { head, files: state.detail.files.map((f) => f.fileId as FileId) });
    this.marksChanged();
  }

  /** #213 AC 2: the stored switch (`GET /api/notices`): off, no new session is offered. */
  setNoticesOn(on: boolean): void {
    this.noticesOn = on;
    if (!on) this.pending = null;
  }

  /** #213 AC 2: "don't offer again": off at once for this visit, and kept by the host for the next launches. */
  private async turnOffNotices(): Promise<void> {
    this.setNoticesOn(false);
    this.offered = null;
    let kept = false;
    try { kept = (await this.host.turnOffNotices?.()) === true; } catch { kept = false; }
    this.host.announce(kept ? 'new agent sessions are no longer offered for a debrief; each drone\'s panel still has its debrief'
      : 'new sessions won\'t be offered for a debrief this visit, but the choice couldn\'t be kept for the next launch');
  }

  /** #213: shows a held notice once no mission, help legend or tour card is open (call it when one closes). */
  offerHeld(): void {
    const s = this.pending;
    if (!s) return;
    if (!this.noticesOn) { this.pending = null; return; }
    if (!noticeAllowed({ missionOpen: this.host.missionOpen(), helpOpen: this.host.helpOpen(), tourOpen: this.host.tourOpen() })) return;
    this.pending = null;
    if (!this.data?.sessions.some((x) => x.key === s.key)) return; // gone with a rescan meanwhile
    const text = noticeText(s, this.homeName(s));
    this.notice.onDebrief = () => this.debriefOffered(s.key);
    try {
      this.notice.show(text, this.host.turnOffNotices ? { onOff: () => void this.turnOffNotices() } : {});
    } catch {
      return; // a page that can't show it (no document): the offer is just not made, and never blocks the drones
    }
    this.offered = s;
    this.host.announce(text);
  }

  /**
   * Redraws the drawn drones' labels (a mark changed), and only them: no refresh generation is taken and nothing is
   * compiled, so a refresh on its way is never dropped by it (Qodo 9c85ccbd).
   */
  private relabel(): void {
    const head = this.data?.head;
    if (head === undefined) return;
    const byKey = new Map(this.shown.map((s) => [s.key, s]));
    const relabelled = this.host.view.relabelDrones(head, (e) => {
      const s = byKey.get(e.key as SessionKey);
      return s ? droneLabels(s, this.labelled(s)) : e;
    });
    if (relabelled) this.host.redraw();
  }

  /**
   * Fetches the drone view and draws it over the layout of `head` (null: none drawn yet, nothing to
   * pair with). One of another scan is not applied, like the fog (#64); the previous one stays when it's
   * of this head. The newest request wins.
   */
  async refresh(head: string | null): Promise<void> {
    if (head === null) return;
    const gen = ++this.gen;
    // A refresh means a new scan (a snapshot or layout event), maybe of the same head: the open panel asks
    // for its detail again however the drone view fetch goes, and an answer still out is dropped (Qodo PR #167 09393e2b).
    // The list on show is of the old scan, so it goes at once too, not only from the cache (34ee1e52).
    this.dropDetail();
    if (this.openAgentSession()) this.panel.showDetail(LOADING);
    if (this.data && this.data.head !== head) { // a layout of another scan: its sessions are gone from the scene, so are their details
      this.data = null;
      this.shown = [];
      this.deselect();
    }
    let got: DroneView | Error;
    try { got = await this.host.client.drones(); } catch (e) { got = e instanceof Error ? e : new Error(String(e)); }
    if (gen !== this.gen) return; // a newer refresh is on its way
    const had = this.data?.head === head ? this.data : null;
    if (got instanceof Error) {
      this.note = `update failed: ${describe(got)}`;
      this.host.announce(`drones unavailable: ${describe(got)}`);
      await this.apply(had, head, gen);
    } else if (got.head !== head) {
      this.note = `update of ${short(got.head)} not applied: other scan`;
      this.host.announce(`drones not applied: they are of ${short(got.head)} but the layout of ${short(head)} (different scans); waiting for the next update`);
      await this.apply(had, head, gen);
    } else {
      this.note = '';
      // #213: a new scan can change what a session edited at HEAD, even at the same head (Qodo 32bf0631): the files
      // its mark rests on are asked for again, the open panel's by its own reload, and an answer still out for the
      // old scan is dropped (Qodo 3fdae5d2), so no mark outlives its evidence
      this.filesOf.clear();
      this.scanGen++;
      await this.apply(got, head, gen);
      if (gen !== this.gen) return; // the newer refresh asks for them (`wanted` stays)
      const open = this.openAgentSession()?.key;
      for (const key of [...this.wanted]) if (key !== open && got.sessions.some((s) => s.key === key)) void this.learnFiles(key, head);
    }
  }

  /** Draws `data` (null: no drones) over the layout of `head`. Does nothing if a newer refresh began or the layout changed meanwhile. */
  private async apply(data: DroneView | null, head: string, gen: number): Promise<void> {
    const model = this.host.view.model;
    const sel = model && data ? selectDrones(data, (h) => h === 'star' || model.planets.some((p) => p.dirId === h)) : null;
    let drawn: boolean;
    try {
      // a refresh begun while this one compiles owns the state, so this fleet isn't drawn either (#229)
      drawn = await this.host.view.setDrones(sel ? sel.shown.map((s) => entryWith(s, this.labelled(s, head))) : [], head, () => gen === this.gen);
    } catch (e) {
      if (gen !== this.gen) return;
      this.host.announce(`drones not drawn: ${describe(e)}`);
      // The open panel's files would be of the old scan: say so rather than leave them (34ee1e52).
      if (this.openAgentSession()) this.panel.showDetail({ kind: 'failed', text: `the drones could not be drawn (${describe(e)}); this session's files will show after the next update` });
      return;
    }
    if (!drawn || gen !== this.gen) return; // stale: a newer refresh or a layout reload owns the state now
    this.data = data;
    this.shown = sel ? sel.shown : [];
    // #213: a session this visit hasn't drawn before is new: the notice offers its debrief, once
    if (data) {
      // the session a notice on show offers went with this scan: the offer goes too (Qodo da8f0243)
      const gone = (x: DroneSession | null) => x !== null && !data.sessions.some((y) => y.key === x.key);
      if (gone(this.offered)) { this.notice.hide(); this.offered = null; }
      if (gone(this.pending)) this.pending = null;
      const fresh = noticeFor(data.sessions, this.seen);
      this.seen = new Set([...(this.seen ?? []), ...data.sessions.map((s) => s.key)]);
      if (fresh) { this.pending = fresh; this.offerHeld(); }
    }
    this.line.textContent = (sel ? droneStatus(sel) : 'drones: none loaded') + (this.note ? ` (${this.note})` : '');
    const open = this.shown.find((s) => s.key === this.host.view.selectedDrone);
    if (open) this.showPanel(open, false); // the refresh may have changed what the open panel says
    else this.deselect();
    this.host.redraw();
  }

  /** `selected`: the user picked it (say its answer); otherwise a refresh rebuilds it (say only a failure). */
  private showPanel(s: DroneSession, takeFocus = true, selected = takeFocus): void {
    this.panel.show(s, this.homeName(s), takeFocus, { offer: debriefable(s), mark: markText(this.mark(s)) });
    this.showDetail(s, selected);
  }

  /**
   * The panel's files and timeline (#148). Never asked for an inferred pseudo-session (Rule 6). The same
   * session of the same drone view keeps what it has (a failed refresh rebuilds the panel); anything else asks again.
   */
  private showDetail(s: DroneSession, selected: boolean): void {
    if (s.inferred) { this.dropDetail(); this.panel.showDetail({ kind: 'note', text: INFERRED_NOTE }); return; }
    const head = this.data?.head;
    if (head === undefined) return;
    const had = this.detail;
    if (had && had.key === s.key && had.head === head && had.state.kind !== 'failed') {
      this.panel.showDetail(had.state);
      if (selected) this.say(had.state, true);
      return;
    }
    void this.loadDetail(s.key, head, selected);
  }

  /**
   * The panel isn't a live region (Qodo PR #167 ef145633): an answer is said in one short line, the counts
   * and never the list. It is said when the user picked the drone, and a failure is said once in any case;
   * a refresh that reloads the list says nothing else.
   */
  private say(state: DetailState, selected: boolean): void {
    const line = detailAnnouncement(state);
    if (line !== null && (selected || state.kind === 'failed')) this.host.announce(line);
  }

  private async loadDetail(key: string, head: string, selected: boolean): Promise<void> {
    const gen = ++this.detailGen;
    this.detail = { key, head, state: LOADING, gen };
    this.panel.showDetail(LOADING);
    let got: DroneDetailResult | Error;
    try { got = await this.host.client.droneDetail(key as DroneSession['key'], head); } catch (e) { got = e instanceof Error ? e : new Error(String(e)); }
    // Stale: another request, a close, another drone or another scan took over meanwhile. Its "loading"
    // is forgotten, so coming back to this drone asks again (Qodo PR #167 7fdffd82).
    if (gen !== this.detailGen || this.host.view.selectedDrone !== key || this.data?.head !== head) {
      if (this.detail?.gen === gen) this.detail = null;
      return;
    }
    const state = detailState(got, key, head);
    this.detail = { key, head, state, gen };
    this.panel.showDetail(state);
    if (state.kind === 'ready') { // its files are known now: the fog can prove its mark, on the panel and the label
      this.wanted.add(key);
      this.filesOf.set(key, { head, files: state.detail.files.map((f) => f.fileId as FileId) });
      this.marksChanged();
    }
    this.say(state, selected);
  }

  /** The drone drawn under a point of the view, without selecting it (hover), or null. */
  at(cssX: number, cssY: number, pose: OrbitPose, frame: number): DroneSession | null {
    const key = this.host.view.pickDroneAt(cssX, cssY, pose, frame);
    return key === null ? null : this.shown.find((d) => d.key === key) ?? null;
  }

  /** A click on the view: selects the drone under it and opens its panel. False when none is there. */
  pick(cssX: number, cssY: number, pose: OrbitPose, frame: number): boolean {
    const key = this.host.view.pickDroneAt(cssX, cssY, pose, frame);
    const s = key === null ? undefined : this.shown.find((d) => d.key === key);
    if (!s) return false;
    this.host.view.selectedDrone = s.key;
    this.host.announce(`selected a ${s.tool} agent session`);
    this.showPanel(s);
    this.host.redraw();
    return true;
  }

  /** How many drones are drawn (the first-run tour skips its drone card without any). */
  get drawn(): number { return this.shown.length; }

  /**
   * The first-run tour (onboarding O4): selects the first drone drawn round a planet (else round the star) and
   * opens its panel, leaving the keyboard where it is (on the tour's card). Its home, or null when none is drawn.
   */
  selectFirst(): string | null {
    const s = this.shown.find((d) => d.home !== null && d.home !== 'star') ?? this.shown.find((d) => d.home !== null);
    if (!s) return null;
    this.host.view.selectedDrone = s.key;
    this.showPanel(s, false, false);
    this.host.redraw();
    return s.home;
  }

  /**
   * Docks the open panel in the corner of the window that keeps its drone in view over the drone's turn
   * (#189; dock.ts), staying put while that corner still does. Call it with every drawn frame, before the
   * view lays out its labels, so they move out from under the panel where it now is (#169).
   */
  dock(frame: number, pose: OrbitPose, focus: number | null): void {
    if (!this.panelOpen()) return;
    const view = this.host.view, model = view.model;
    const s = this.shown.find((d) => d.key === view.selectedDrone);
    if (!model || !s || s.home === null) return;
    const canvas = view.labels.canvas, c = canvas.getBoundingClientRect();
    if (c.width === 0 || c.height === 0 || canvas.height === 0) return;
    const screen = { x: c.left, y: c.top, w: c.width, h: c.height };
    const at = {
      window: { w: innerWidth, h: innerHeight },
      topLeft: Math.round(c.top + (view.infoEnd(focus) * c.height) / canvas.height + DOCK_INSET.side), // under the planet info lines
      topRight: Math.round(this.host.hudBottom() + DOCK_INSET.side), // under the HUD, however tall its text (#250)
    };
    this.panel.fit(dockRoom(at)); // before it is measured, so every corner is judged at the height it will have
    const input = {
      ...at, track: droneTrack(model, s.home, s.seed, frame, pose, screen), panel: this.panel.size(),
      others: this.host.others().flatMap((e) => boxOf(e) ?? []), discs: discBoxes(model, frame, pose, screen),
    };
    const corner = chooseDock(input, this.panel.docked);
    this.panel.dock(corner, dockBox(corner, input).y);
  }

  /** The selected drone when its panel lists files: an agent session, not an inferred one. */
  private openAgentSession(): DroneSession | undefined {
    const s = this.shown.find((d) => d.key === this.host.view.selectedDrone);
    return s && !s.inferred ? s : undefined;
  }

  /** Forgets the open panel's detail and drops any answer still out for it. */
  private dropDetail(): void {
    this.detailGen++;
    this.detail = null;
  }

  deselect(): void {
    this.dropDetail();
    if (this.host.view.selectedDrone === null && !this.panelOpen()) return;
    this.host.view.selectedDrone = null;
    const hadFocus = this.panelOpen() && byId('drone-panel').contains(document.activeElement);
    this.panel.hide();
    if (hadFocus) this.host.release(); // the focused button just went away: keys keep working on the view
    this.host.redraw();
  }

  private panelOpen(): boolean { return !byId('drone-panel').hidden; }
}
