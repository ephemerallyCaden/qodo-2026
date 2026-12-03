// The crew in live mode (#207): fetch GET /api/crew, pair it with the drawn layout, seat it aboard the ship
// (select.ts), say it in the HUD and open the panel of a clicked crew member, whose planets and files come
// from GET /api/crew-detail, once per selection, for the drawn head only. A failed fetch is announced and
// never blocks the map, as the drones' is (drones/controller.ts, the pattern this follows). A teammate's AI
// summary (#208) is asked for only when the user presses its button, after the agent opt-in, and shown only
// for the person and head it was asked for.
import type { CrewDetailResult, CrewMember, CrewView } from '../../../src/core/contract/crew.js';
import type { PersonId } from '../../../src/core/snapshot/types.js';
import type { OrbitPose } from '../camera/pose.js';
import { ViewError, type DataClient } from '../data/client.js';
import { chooseDock, discBoxes, DOCK_INSET, dockBox, dockRoom } from '../drones/dock.js';
import type { Rect } from '../labels/place.js';
import { byId } from '../ui/dom.js';
import type { View } from '../view.js';
import { CREW_LOADING, crewAnnouncement, crewDetailState, type CrewDetailState } from './detail.js';
import { CrewPanel } from './panel.js';
import { seatTrack } from './place.js';
import { crewName, crewStatus, riderOf, seatCrew, shipName, type Seating } from './select.js';
import { SUMMARY_IDLE, SUMMARY_LOADING, summaryAnnouncement, summaryState, type SummaryState } from './summary.js';

export interface CrewHost {
  view: View;
  client: Pick<DataClient, 'crew' | 'crewDetail' | 'summary'>;
  /** Polite screen-reader and status-line announcement. */
  announce(text: string): void;
  /** Something changed that needs a redraw. */
  redraw(): void;
  /** Hands keyboard focus back to the 3D view. */
  release(): void;
  /** The other panels laid over the view, which the crew panel docks clear of when they're open. */
  others(): readonly HTMLElement[];
  /** The HUD's bottom edge in the window (its controls and count lines; ui/hud.ts bottom()), CSS px, 0 while hidden: the top-right corner docks under it (#250). */
  hudBottom(): number;
  /** The ship drawn changed (another crew, or none): the start pose that frames it moved. */
  reframe(): void;
  /**
   * #208: the one-time agent opt-in (onboarding's consent, agent bridge §4), asked before the first summary:
   * true once AI is on. False leaves the summary off; nothing is sent.
   */
  ensureConsent(): Promise<boolean>;
}

const short = (head: string) => head.slice(0, 7);
const boxOf = (e: HTMLElement): Rect | null => {
  if (e.hidden) return null;
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};
const describe = (e: unknown): string => (e instanceof ViewError ? e.title : 'something went wrong');

export class Crew {
  private readonly panel = new CrewPanel();
  private readonly line = byId<HTMLParagraphElement>('crew-hud');
  /** The crew view the ship follows: always of the drawn layout's head, or null. */
  private data: CrewView | null = null;
  private seating: Seating | null = null;
  private gen = 0;
  /** Why the latest refresh didn't apply, shown beside the HUD line until a matching one does. */
  private note = '';
  /** The open panel's detail: whose, of which head, what it shows, and the request (gen) behind it. */
  private detail: { person: string; head: string; state: CrewDetailState; gen: number } | null = null;
  private detailGen = 0;
  /** #208: each teammate's summary this visit, by person: of which head, what it shows, and the request (gen) behind it. */
  private readonly summaries = new Map<string, { head: string; state: SummaryState; gen: number }>();
  private summaryGen = 0;
  /** The opt-in card is open for a press: another press waits for it rather than asking twice. */
  private consenting = false;

  constructor(private readonly host: CrewHost) {
    this.panel.onClose = () => { this.deselect(); host.release(); };
    this.panel.onSummarise = () => { void this.summarise(); };
  }

  /**
   * Fetches the crew and seats it over the layout of `head` (null: none drawn yet). One of another scan is not
   * applied (#64); the previous one stays when it's of this head. The newest request wins.
   */
  async refresh(head: string | null): Promise<void> {
    if (head === null) return;
    const gen = ++this.gen;
    this.dropDetail(); // a refresh means a new scan: the open panel asks again, and an answer still out is dropped
    this.dropSummaries(head);
    if (this.selected()) this.panel.showDetail(CREW_LOADING, this.nameOf);
    if (this.data && this.data.head !== head) { this.data = null; this.seating = null; this.deselect(); }
    let got: CrewView | Error;
    try { got = await this.host.client.crew(); } catch (e) { got = e instanceof Error ? e : new Error(String(e)); }
    if (gen !== this.gen) return;
    const had = this.data?.head === head ? this.data : null;
    if (got instanceof Error) {
      this.note = `update failed: ${describe(got)}`;
      this.host.announce(`crew unavailable: ${describe(got)}`);
      await this.apply(had, head, gen);
    } else if (got.head !== head) {
      this.note = `update of ${short(got.head)} not applied: other scan`;
      this.host.announce(`crew not applied: it is of ${short(got.head)} but the layout of ${short(head)} (different scans); waiting for the next update`);
      await this.apply(had, head, gen);
    } else { this.note = ''; await this.apply(got, head, gen); }
  }

  private async apply(data: CrewView | null, head: string, gen: number): Promise<void> {
    const seating = data ? seatCrew(data) : null;
    let drawn: boolean;
    try {
      // a refresh begun while this one compiles owns the state, so this crew isn't seated either (as the drones', #229)
      drawn = await this.host.view.setCrew(seating ? seating.seats.map(riderOf) : [], seating?.extra ?? 0, head, () => gen === this.gen);
    } catch (e) {
      if (gen !== this.gen) return;
      this.host.announce(`crew not drawn: ${describe(e)}`);
      if (this.selected()) this.panel.showDetail({ kind: 'failed', text: `the ship could not be drawn (${describe(e)}); this crew member's files will show after the next update` }, this.nameOf);
      return;
    }
    if (!drawn || gen !== this.gen) return;
    const before = this.seating?.seats.length ?? 0;
    this.data = data;
    this.seating = seating;
    this.line.textContent = (seating ? crewStatus(seating) : 'crew: none loaded') + (this.note ? ` (${this.note})` : '');
    if ((seating?.seats.length ?? 0) !== before) this.host.reframe(); // the ship's size, so Home's framing, follows its seats
    const open = this.selected();
    if (open) this.showPanel(open, false);
    else this.deselect();
    this.host.redraw();
  }

  /** The planet's path for a home, from the map drawn; null when it isn't on it. */
  private readonly nameOf = (home: string): string | null => this.host.view.model?.planets.find((p) => p.dirId === home)?.path ?? null;

  private showPanel(m: CrewMember, takeFocus = true, selected = takeFocus): void {
    this.host.view.selectedName = m.captain ? 'you' : crewName(m, 24);
    this.panel.show(m, takeFocus);
    this.showDetail(m, selected);
    const head = this.data?.head;
    const had = this.summaries.get(m.person);
    if (!m.captain) this.panel.showSummary(had && had.head === head ? had.state : SUMMARY_IDLE);
  }

  /**
   * #208: the selected teammate's summary, for the drawn head, once the user opted in. One request per press,
   * none while one is out for them; an answer for someone else, another head or a later press is dropped.
   */
  private async summarise(): Promise<void> {
    const m = this.selected();
    const head = this.data?.head;
    if (!m || m.captain || head === undefined || this.consenting) return;
    if (this.summaries.get(m.person)?.state.kind === 'loading') return;
    const show = (state: SummaryState, gen: number) => {
      this.summaries.set(m.person, { head, state, gen });
      if (this.host.view.selectedPerson === m.person) this.panel.showSummary(state);
    };
    // The opt-in comes first, while the panel still shows its button: no wait line under the card.
    this.consenting = true;
    let allowed: boolean | Error;
    try { allowed = await this.host.ensureConsent(); } catch (e) { allowed = e instanceof Error ? e : new Error(String(e)); } finally { this.consenting = false; }
    if (this.data?.head !== head) return; // rescanned while the card was open: the panel offers the button again
    // Closed, or someone else picked, while the card was open: nothing is sent (Qodo PR #286 69d4796f).
    if (this.host.view.selectedPerson !== m.person || !this.panel.open) return;
    const gen = ++this.summaryGen;
    let got: Parameters<typeof summaryState>[0];
    if (allowed instanceof Error) got = allowed; // the opt-in couldn't be checked: said as a failed request, nothing sent
    else if (!allowed) got = { ok: false, error: 'unavailable', reason: 'unasked' }; // no opt-in (closed or "Not now"): nothing is sent
    else {
      show(SUMMARY_LOADING, gen);
      try { got = await this.host.client.summary(m.person as PersonId, head); } catch (e) { got = e instanceof Error ? e : new Error(String(e)); }
      if (this.summaries.get(m.person)?.gen !== gen || this.data?.head !== head) return;
    }
    const state = summaryState(got);
    show(state, gen);
    const line = summaryAnnouncement(state);
    if (line !== null && this.host.view.selectedPerson === m.person) this.host.announce(line);
  }

  /** A new scan: summaries of another head go back to their button, and an answer still out for one is dropped. */
  private dropSummaries(head: string): void {
    for (const [person, s] of this.summaries) if (s.head !== head) this.summaries.delete(person);
  }

  private showDetail(m: CrewMember, selected: boolean): void {
    const head = this.data?.head;
    if (head === undefined) return;
    const had = this.detail;
    if (had && had.person === m.person && had.head === head && had.state.kind !== 'failed') {
      this.panel.showDetail(had.state, this.nameOf);
      if (selected) this.say(had.state, m, true);
      return;
    }
    void this.loadDetail(m, head, selected);
  }

  /** One short line per answer, said when the user picked the member, and a failure once in any case. */
  private say(state: CrewDetailState, m: CrewMember, selected: boolean): void {
    const line = crewAnnouncement(state, m);
    if (line !== null && (selected || state.kind === 'failed')) this.host.announce(line);
  }

  private async loadDetail(m: CrewMember, head: string, selected: boolean): Promise<void> {
    const gen = ++this.detailGen;
    this.detail = { person: m.person, head, state: CREW_LOADING, gen };
    this.panel.showDetail(CREW_LOADING, this.nameOf);
    let got: CrewDetailResult | Error;
    try { got = await this.host.client.crewDetail(m.person as PersonId, head); } catch (e) { got = e instanceof Error ? e : new Error(String(e)); }
    if (gen !== this.detailGen || this.host.view.selectedPerson !== m.person || this.data?.head !== head) {
      if (this.detail?.gen === gen) this.detail = null;
      return;
    }
    const state = crewDetailState(got, m.person, head);
    this.detail = { person: m.person, head, state, gen };
    this.panel.showDetail(state, this.nameOf);
    this.say(state, m, selected);
  }

  /** The crew member whose porthole is under a point of the view, without selecting them (hover), or null. */
  at(cssX: number, cssY: number, pose: OrbitPose, frame: number): CrewMember | null {
    const person = this.host.view.pickCrewAt(cssX, cssY, pose, frame);
    return person === null ? null : this.seating?.seats.find((s) => s?.person === person) ?? null;
  }

  /** A click on the view: selects the crew member whose porthole is under it and opens their panel. False when none is there. */
  pick(cssX: number, cssY: number, pose: OrbitPose, frame: number): boolean {
    const person = this.host.view.pickCrewAt(cssX, cssY, pose, frame);
    const m = person === null ? undefined : this.seating?.seats.find((s) => s?.person === person) ?? undefined;
    if (!m) return false;
    this.host.view.selectedPerson = m.person;
    this.host.announce(m.captain ? 'selected you, the captain' : `selected crew member ${crewName(m)}`);
    this.showPanel(m);
    this.host.redraw();
    return true;
  }

  /** The ship as the status line and the map's text name it when it is focused or hovered (#207): how many ride, a crew total, never a per-person number. */
  get shipText(): string { return shipName(this.seating); }

  /** Whether anyone is aboard the ship drawn (the first-run tour skips its crew card without). */
  get aboard(): boolean { return this.seating?.seats.some((m) => m !== null) ?? false; }
  /** How many are seated aboard the ship drawn (the corner HUD's crew chip, map chrome C): a repo total, never per person. */
  get count(): number { return this.seating?.seats.filter((m) => m !== null).length ?? 0; }

  /**
   * The first-run tour (onboarding O4): selects the captain, or the first seat taken, and opens their panel,
   * leaving the keyboard where it is (on the tour's card). False when nobody is aboard.
   */
  selectFirst(): boolean {
    const seats = this.seating?.seats ?? [];
    const m = seats.find((x) => x?.captain) ?? seats.find((x) => x !== null);
    if (!m) return false;
    this.host.view.selectedPerson = m.person;
    this.showPanel(m, false, false);
    this.host.redraw();
    return true;
  }

  /** Docks the open panel clear of the selected member's porthole (drones/dock.ts). Call it with every drawn frame, before the labels. */
  dock(frame: number, pose: OrbitPose, focus: number | null): void {
    if (!this.panel.open) return;
    const view = this.host.view, model = view.model, spec = view.crewSpec;
    const seat = view.crewSeat(view.selectedPerson);
    if (!model || !spec || seat === null) return;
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
      ...at, track: seatTrack(model, spec, seat, frame, pose, screen), panel: this.panel.size(),
      others: this.host.others().flatMap((e) => boxOf(e) ?? []), discs: discBoxes(model, frame, pose, screen),
    };
    const corner = chooseDock(input, this.panel.docked);
    this.panel.dock(corner, dockBox(corner, input).y);
  }

  /** The selected crew member, when they are still aboard the crew drawn. */
  private selected(): CrewMember | undefined {
    const p = this.host.view.selectedPerson;
    return p === null ? undefined : this.seating?.seats.find((s) => s?.person === p) ?? undefined;
  }

  private dropDetail(): void {
    this.detailGen++;
    this.detail = null;
  }

  deselect(): void {
    this.dropDetail();
    if (this.host.view.selectedPerson === null && !this.panel.open) return;
    this.host.view.selectedPerson = null;
    this.host.view.selectedName = '';
    const hadFocus = this.panel.open && byId('crew-panel').contains(document.activeElement);
    this.panel.hide();
    if (hadFocus) this.host.release();
    this.host.redraw();
  }
}
