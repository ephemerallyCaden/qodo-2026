// The connections panel (#212, understanding mode U14): for one file, what flows in (left), the file
// (middle) and what it reaches out to (right), arrows reading left to right, then a dashed "changes
// together" group of the co-change partners it has no import with. Each row is a planet-coloured chip and
// a file name, grouped by planet and sorted by strength, its arrow as thick as the coupling. Following a
// row moves the panel to that file and focuses it on the map; the breadcrumb keeps the files walked
// through. Keyboard: arrows move between rows (Left and Right between columns), Enter follows a row,
// Backspace goes back, Escape closes. Crisp DOM outside the pixel pass, text only through textContent,
// nothing animated (reduced motion has nothing here to stop).
import type { CoChangeView } from '../../../src/core/contract/cochange.js';
import type { ImportView } from '../../../src/core/contract/imports.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import { palette } from '../../../src/core/palette.js';
import { ViewError, type DataClient } from '../data/client.js';
import type { Look } from '../model/system.js';
import { byId } from '../ui/dom.js';
import { columnLabels, COLUMN_ROWS, connectionsOf, groups, placeOf, UNREAD_TEXT, type Connections, type ConnFile, type ConnRow, type Home } from './model.js';
import type { Place } from '../tree/model.js';

export interface ConnectionsHost {
  client: Pick<DataClient, 'imports'>;
  /** The co-change view drawn over the layout (View's, of the layout's head), or null. */
  cochange(): CoChangeView | null;
  /** A body's name for group headings ('the star' for the star), and its look for the chip. */
  homeName(home: Home): string;
  homeLook(home: Home): Look | null;
  /** Focuses a file on the map (its planet turned to its place) and draws its constellation; `said` is announced once it has. */
  focus(file: ConnFile, place: Place, said: string): void;
  /** Polite screen-reader announcement. */
  announce(text: string): void;
  /** Hands keyboard focus back to the 3D view. */
  release(): void;
}

/** A chip per look, from the planet ramps (AGENTS.md Rule 5: palette colours by role, never a literal); the star's is its disc. */
const LOOK_CHIP: Readonly<Record<Look, string>> = {
  lush: palette.world.land[2], ocean: palette.world.water[3], ice: palette.world.ice[2],
  desert: palette.world.sand[2], lava: palette.world.glow[1], toxic: palette.world.toxic[3],
};
const STAR_CHIP = palette.world.starDisc[2];

type ColumnKey = 'in' | 'out' | 'together';
const COLUMNS: readonly ColumnKey[] = ['in', 'out', 'together'];
const say = (e: unknown) => (e instanceof ViewError ? e.title : 'something went wrong');
const short = (head: string) => head.slice(0, 7);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className !== undefined) e.className = className;
  return e;
};

/** A focusable item of a column: a row to follow, or its "+N more". */
type Item = { kind: 'row'; row: ConnRow } | { kind: 'more'; column: ColumnKey; hidden: number };

export class ConnectionsPanel {
  private readonly root = byId<HTMLElement>('connections');
  private readonly closeButton = el('button', 'close');
  private layout: LayoutV1 | null = null;
  private imports: ImportView | null = null;
  /** Why there is no import view to show (loading, a failure, another scan's), or ''. */
  private loadNote = '';
  private gen = 0;
  /** The files walked through, the current one last (the breadcrumb). */
  private trail: ConnFile[] = [];
  /** Rows shown per column (COLUMN_ROWS more for each "more" opened); reset when the file changes. */
  private shown: Record<ColumnKey, number> = { in: COLUMN_ROWS, out: COLUMN_ROWS, together: COLUMN_ROWS };
  /** The keyboard's place: a column and an index into its items. */
  private at: { column: ColumnKey; index: number } = { column: 'in', index: 0 };
  /** The keyboard hasn't moved since the file changed: each render puts it on the first row again (the data may still be arriving). */
  private atStart = true;
  private items: Record<ColumnKey, { item: Item; el: HTMLElement }[]> = { in: [], out: [], together: [] };

  constructor(private readonly host: ConnectionsHost) {
    this.closeButton.type = 'button';
    this.closeButton.setAttribute('aria-label', 'Close the connections panel');
    this.closeButton.addEventListener('click', () => this.close(true));
    this.root.addEventListener('keydown', (e) => this.key(e));
  }

  /** Called once each time the panel closes (Escape, its button, or close()). */
  onClose?: () => void;

  get isOpen(): boolean { return !this.root.hidden; }

  /** The file shown, or null when closed. */
  get current(): ConnFile | null { return this.isOpen ? this.trail[this.trail.length - 1] ?? null : null; }

  /** Opens the panel on `file` (from the map's review panel, the directory view or a diff): a fresh breadcrumb. */
  open(file: ConnFile): void {
    this.trail = [file];
    this.reset();
    this.root.hidden = false;
    this.render(true);
    void this.load();
  }

  close(release: boolean): void {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.enterRows = false;
    this.onClose?.();
    // the map gets the keyboard back, unless onClose handed it on (the directory view it stood in for)
    const active = document.activeElement;
    if (release && (active === null || this.root.contains(active))) this.host.release();
  }

  /** The layout drawn: an import view of another scan is dropped, and refetched while the panel is open. */
  setLayout(layout: LayoutV1): void {
    this.layout = layout;
    if (this.imports && this.imports.head !== layout.source.head) this.imports = null;
    if (!this.isOpen) return;
    this.render(false);
    void this.load();
  }

  /** The snapshot of the drawn head changed (a rescan of the same head), or the co-change view did: redraw from fresh data. */
  refresh(refetch: boolean): void {
    if (refetch) this.imports = null;
    if (!this.isOpen) return;
    this.render(false);
    if (refetch) void this.load();
  }

  private async load(): Promise<void> {
    const layout = this.layout;
    if (!layout || !this.isOpen || this.imports?.head === layout.source.head) return;
    const gen = ++this.gen;
    const stale = () => gen !== this.gen || this.layout !== layout;
    this.loadNote = 'loading the imports…';
    this.render(false);
    let got: ImportView;
    try {
      got = await this.host.client.imports();
    } catch (e) {
      if (stale()) return;
      this.loadNote = `imports unavailable: ${say(e)}`;
      this.tell(this.loadNote);
      this.render(false);
      return;
    }
    if (stale()) return;
    if (got.head !== layout.source.head) {
      // a scan landed between the layout and this fetch: its edges aren't this map's (#64); the next layout asks again
      this.loadNote = `imports not shown: they are of ${short(got.head)} but the map of ${short(layout.source.head)} (different scans); waiting for the next update`;
      this.tell(this.loadNote);
      this.render(false);
      return;
    }
    this.loadNote = got.needsRescan ? 'imports need a rescan: run `commet scan`' : '';
    this.imports = got;
    this.render(false);
  }

  /** Announces only while open: an answer that lands after the panel closed is kept for next time, never said (Qodo db1522c7). */
  private tell(text: string): void {
    if (this.isOpen) this.host.announce(text);
  }

  private reset(): void {
    this.shown = { in: COLUMN_ROWS, out: COLUMN_ROWS, together: COLUMN_ROWS };
    this.at = { column: 'in', index: 0 };
    this.atStart = true;
  }

  /** The co-change view, when it is of the drawn layout. */
  private cochange(): CoChangeView | null {
    const v = this.host.cochange();
    return v && this.layout && v.head === this.layout.source.head && !v.needsRescan ? v : null;
  }

  private connections(): Connections | null {
    const file = this.trail[this.trail.length - 1];
    if (!file) return null;
    const imports = this.imports && this.layout && this.imports.head === this.layout.source.head ? this.imports : null;
    return connectionsOf(file, imports, this.cochange(), (h) => this.host.homeName(h));
  }

  /** Follows a row: the panel moves to its file and the map focuses it. */
  private follow(row: ConnRow): void {
    if (!this.layout) return;
    const file: ConnFile = { fileId: row.fileId, path: row.path, home: row.home };
    this.trail.push(file);
    this.reset();
    this.render(true);
    this.host.focus(file, placeOf(this.layout, file), `connections of ${row.path}`);
    this.keepKeys();
  }

  /** Back along the breadcrumb, to crumb `to` (default: the one before the current). */
  private back(to = this.trail.length - 2): void {
    if (to < 0 || to >= this.trail.length - 1 || !this.layout) return;
    this.trail = this.trail.slice(0, to + 1);
    const file = this.trail[to]!;
    this.reset();
    this.render(true);
    this.host.focus(file, placeOf(this.layout, file), `back to the connections of ${file.path}`);
    this.keepKeys();
  }

  /**
   * After following or going back, the keyboard stays here while the panel is open, whatever the map's focus change did
   * with it (#440 review): a file on the star opens the star's review card, whose list takes the keyboard as it renders
   * (live.ts openPlace → Panel.show), and where that card steps aside for this panel (data-side-crowded) it would be left
   * on a hidden element, out of reach of the arrows, Backspace and Escape.
   */
  private keepKeys(): void {
    if (this.isOpen && !this.root.contains(document.activeElement)) this.place(true);
  }

  private chip(home: Home | null): HTMLElement {
    const c = el('span', undefined, 'chip');
    const look = home === null ? null : home === 'star' ? null : this.host.homeLook(home);
    c.style.backgroundColor = home === 'star' ? STAR_CHIP : look ? LOOK_CHIP[look] : palette.world.stars[0];
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  private rowEl(row: ConnRow, column: ColumnKey): HTMLElement {
    const b = el('button', undefined, `row w${row.weight}`);
    b.type = 'button';
    b.tabIndex = -1;
    const where = this.host.homeName(row.home);
    const how = column === 'in' ? 'imports this file' : column === 'out' ? 'imported by this file' : 'changes together with this file, with no import';
    const strength = row.strengthMilli > 0 && column !== 'together' ? ', and changes together with it' : '';
    b.setAttribute('aria-label', `${row.path}, on ${where}: ${how}${strength}. Enter shows its connections.`);
    const arrow = el('span', undefined, 'arrow');
    arrow.setAttribute('aria-hidden', 'true');
    const name = el('span', row.name, 'name');
    name.setAttribute('aria-hidden', 'true');
    // in: the arrow points from the row to the file (row →); out and together: from the file to the row (→ row)
    if (column === 'in') b.append(this.chip(row.home), name, arrow);
    else b.append(arrow, this.chip(row.home), name);
    b.title = row.path;
    b.addEventListener('click', () => this.follow(row));
    return b;
  }

  private columnEl(key: ColumnKey, title: string, c: Connections, label: string): HTMLElement {
    const box = el('section', undefined, `col ${key}`);
    box.setAttribute('aria-label', label);
    const h = el('h3', title);
    h.setAttribute('aria-hidden', 'true');
    box.append(h);
    const col = key === 'in' ? c.in : key === 'out' ? c.out : c.together;
    const visible = col.rows.slice(0, this.shown[key]);
    const items: { item: Item; el: HTMLElement }[] = [];
    for (const g of groups(visible)) {
      const head = el('p', this.host.homeName(g.home), 'group');
      head.setAttribute('aria-hidden', 'true');
      box.append(head);
      for (const row of g.rows) {
        const e = this.rowEl(row, key);
        items.push({ item: { kind: 'row', row }, el: e });
        box.append(e);
      }
    }
    const hidden = col.rows.length - visible.length;
    if (hidden > 0) {
      const more = el('button', `+${hidden} more`, 'more');
      more.type = 'button';
      more.tabIndex = -1;
      more.setAttribute('aria-label', `${hidden} more not listed: show ${Math.min(hidden, COLUMN_ROWS)} more`);
      more.addEventListener('click', () => this.showMore(key));
      items.push({ item: { kind: 'more', column: key, hidden }, el: more });
      box.append(more);
    }
    if (key === 'out') {
      if (c.outUnknown !== null) box.append(el('p', c.outUnknown === 'language' ? 'imports not read for this language' : `imports not read: ${UNREAD_TEXT[c.outUnknown]}`, 'note'));
      else if (c.external > 0) {
        const ext = el('p', `external: ${c.external}`, 'external');
        ext.title = 'packages, the standard library, aliases or anything that names no single file here';
        box.append(ext);
      }
    }
    // a view that isn't there is unknown, never "none" (Qodo e13da86f); the file's own unread reason says itself above
    const known = key === 'together' ? c.known.cochange : c.known.imports;
    if (col.rows.length === 0 && !(key === 'out' && (c.outUnknown !== null || c.external > 0))) box.append(el('p', known ? 'none' : 'unknown', 'note'));
    this.items[key] = items;
    return box;
  }

  private showMore(key: ColumnKey): void {
    const index = this.shown[key];
    this.shown[key] += COLUMN_ROWS;
    this.at = { column: key, index };
    this.atStart = false;
    this.render(true);
  }

  private trailEl(): HTMLElement {
    this.crumbEls = [];
    const nav = el('nav', undefined, 'trail');
    nav.setAttribute('aria-label', 'the files you walked through');
    this.trail.forEach((f, i) => {
      if (i > 0) { const sep = el('span', '›', 'sep'); sep.setAttribute('aria-hidden', 'true'); nav.append(sep); }
      const name = f.path.slice(f.path.lastIndexOf('/') + 1);
      if (i === this.trail.length - 1) {
        const cur = el('span', name, 'here');
        cur.setAttribute('aria-current', 'location');
        cur.title = f.path;
        nav.append(cur);
        return;
      }
      const b = el('button', name, 'crumb');
      b.type = 'button';
      b.title = f.path;
      b.setAttribute('aria-label', `back to ${f.path}`);
      b.addEventListener('click', () => this.back(i));
      this.crumbEls.push(b);
      nav.append(b);
    });
    return nav;
  }

  /** Rebuilds the panel. `focusRow` moves the keyboard to the active row (after opening, following or going back); otherwise focus stays where it was when that's inside the panel. */
  private render(focusRow: boolean): void {
    if (!this.isOpen) return;
    // Where the keyboard was, to put it back after the rebuild: a row (the active one), the close button or a crumb (Qodo e7e744b2).
    const active = document.activeElement;
    // opened (or moved) before any row existed: the close button held the keyboard for the rows, which take it once they come
    if (this.enterRows && active === this.closeButton) focusRow = true;
    const onClose = active === this.closeButton;
    const crumb = active !== null && !onClose && this.root.contains(active) ? this.crumbIndex(active) : -1;
    const hadFocus = focusRow || (active !== null && this.root.contains(active) && !onClose && crumb < 0);
    const c = this.connections();
    const top = el('div', undefined, 'top');
    top.append(el('h2', 'connections'), this.closeButton);
    const parts: HTMLElement[] = [top];
    if (this.trail.length > 1) parts.push(this.trailEl());
    else this.crumbEls = [];
    if (this.loadNote) parts.push(el('p', this.loadNote, 'note'));
    if (c) {
      const labels = columnLabels(c, this.shown);
      const flow = el('div', undefined, 'flow');
      const middle = el('section', undefined, 'col file');
      middle.setAttribute('aria-label', `the file: ${c.file.path}`);
      const name = el('p', undefined, 'this');
      name.append(this.chip(c.file.home), el('span', c.file.path.slice(c.file.path.lastIndexOf('/') + 1), 'name'));
      middle.append(el('h3', 'file'), name, el('p', c.file.path, 'path'));
      flow.append(this.columnEl('in', 'in', c, labels.in), middle, this.columnEl('out', 'out', c, labels.out));
      parts.push(flow, this.columnEl('together', 'changes together', c, labels.together));
    }
    this.root.replaceChildren(...parts);
    this.place(hadFocus);
    if (hadFocus) this.enterRows = COLUMNS.every((k) => this.items[k].length === 0);
    if (focusRow) return;
    if (onClose) this.closeButton.focus({ preventScroll: true });
    else if (crumb >= 0) (this.crumbEls[crumb] ?? this.closeButton).focus({ preventScroll: true });
  }

  /** The crumb buttons of the breadcrumb drawn, in order (the current file is a span, not one of them). */
  private crumbEls: HTMLElement[] = [];
  /** The keyboard waits on the close button for rows still loading (set when a row was wanted and none existed). */
  private enterRows = false;

  private crumbIndex(e: Element): number {
    return this.crumbEls.indexOf(e as HTMLElement);
  }

  /** Puts the roving tabindex on the active item (clamped, or the next column with items), focusing it when the panel had the keyboard. */
  private place(focus: boolean): void {
    let { column, index } = this.atStart ? { column: 'in' as ColumnKey, index: 0 } : this.at;
    if (this.items[column].length === 0) column = COLUMNS.find((k) => this.items[k].length > 0) ?? column;
    const list = this.items[column];
    index = Math.max(0, Math.min(index, list.length - 1));
    this.at = { column, index };
    for (const k of COLUMNS) for (const it of this.items[k]) it.el.tabIndex = -1;
    const target = list[index]?.el;
    if (target) target.tabIndex = 0;
    if (focus) (target ?? this.closeButton).focus({ preventScroll: true });
  }

  private moveTo(column: ColumnKey, index: number): void {
    this.at = { column, index };
    this.atStart = false;
    this.place(true);
  }

  private key(e: KeyboardEvent): void {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') { e.preventDefault(); this.close(true); return; }
    if (e.key === 'Backspace') { e.preventDefault(); this.back(); return; }
    const { column, index } = this.at;
    const list = this.items[column];
    const onItem = list.some((it) => it.el === document.activeElement);
    if (!onItem) return; // the close button or a crumb keeps its own keys
    switch (e.key) {
      case 'ArrowDown': this.moveTo(column, Math.min(index + 1, list.length - 1)); break;
      case 'ArrowUp': this.moveTo(column, Math.max(index - 1, 0)); break;
      case 'Home': this.moveTo(column, 0); break;
      case 'End': this.moveTo(column, list.length - 1); break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        const step = e.key === 'ArrowRight' ? 1 : -1;
        for (let k = COLUMNS.indexOf(column) + step; k >= 0 && k < COLUMNS.length; k += step) {
          const next = COLUMNS[k]!;
          if (this.items[next].length > 0) { this.moveTo(next, Math.min(index, this.items[next].length - 1)); break; }
        }
        break;
      }
      case 'Enter': {
        const it = list[index]?.item;
        if (it?.kind === 'row') this.follow(it.row);
        else if (it?.kind === 'more') this.showMore(it.column);
        break;
      }
      default: return;
    }
    e.preventDefault();
  }
}
