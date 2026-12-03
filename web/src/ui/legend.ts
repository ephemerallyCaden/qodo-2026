// The legend (live-demo L3; the product's always-on help, onboarding O6): what each colour, shape and line on
// the map means, behind a help control, with "replay the tour" (O5) when the view has one. Crisp UI outside
// the pixel pass: bitmap-font titles and buttons with their names in DOM text, the longer words in plain DOM
// text, palette colours only. Text only ever goes in through textContent.
import { byId } from './dom.js';
import { paintAll, paintBitmap } from './bitmap.js';
import { watchDpr } from './dpr.js';
import { FOG_ICONS, HEALTH_ICONS, iconCanvas, THING_ICONS, type PixelIcon } from './icons.js';

const dprNow = () => devicePixelRatio || 1;

interface Entry { icons: readonly { icon: PixelIcon; caption?: string }[]; title: string; text: string }

/** The legend's words: what each thing on the map means, in plain terms (art-direction §6, the feature docs). */
export const LEGEND_ENTRIES: readonly Entry[] = [
  {
    title: 'planets', icons: [{ icon: HEALTH_ICONS.lush }, { icon: THING_ICONS.moon }],
    text: 'The star is the repository. Each top-level folder is a planet and each file a settlement on it; bigger planets hold more code. Moons are test files.',
  },
  {
    title: 'health, worst to best', icons: [
      { icon: HEALTH_ICONS.lava, caption: 'lava' }, { icon: HEALTH_ICONS.toxic, caption: 'toxic' }, { icon: HEALTH_ICONS.ash, caption: 'desert' },
      { icon: HEALTH_ICONS.lush, caption: 'lush' }, { icon: HEALTH_ICONS.ocean, caption: 'ocean' }, { icon: HEALTH_ICONS.ice, caption: 'ice' }],
    text: 'A planet\'s look is its code health, from how many debt markers (TODO, FIXME, HACK, XXX) it has per 1,000 lines. Lush, ocean and ice all mean healthy.',
  },
  {
    title: 'unknown fog', icons: [{ icon: FOG_ICONS.fogged, caption: 'unseen' }, { icon: FOG_ICONS.misted, caption: 'read' }, { icon: FOG_ICONS.clear, caption: 'clear' }],
    text: 'Cloud covers code an agent, a teammate or an unknown author changed that you haven\'t reviewed. Read a file\'s diff in the review panel and its cloud thins to mist. Clear means understood.',
  },
  {
    title: 'drones', icons: [{ icon: THING_ICONS.drone }],
    text: 'Each drone is one AI agent session, circling the planet that holds most of the files it edited. Click one to see the files it edited and when.',
  },
  {
    title: 'the crew', icons: [{ icon: THING_ICONS.ship }],
    text: 'The people who committed lately ride in the ship; the captain in the gold cap is you. Click the ship to fly up to it, and a porthole to see what that person worked on.',
  },
  {
    title: 'co-change', icons: [{ icon: THING_ICONS.cochange }, { icon: THING_ICONS.flag }],
    text: 'Focus a planet to see starlight lines to files that usually change with it. A teal flag marks a file whose usual partner changed lately without it.',
  },
  {
    title: 'debris', icons: [{ icon: THING_ICONS.debris }],
    text: 'Stale work drifts round the planet it touches as satellite junk: an abandoned branch, a merged branch never deleted, an agent\'s orphaned branch, each its own shape. Older pieces weather, then break apart. Click one for its branch, age and the command to clean it up, which you run yourself.',
  },
  {
    title: 'beacons', icons: [{ icon: THING_ICONS.beacon }],
    text: 'A note from the captain\'s log, left on a file when you chart it.',
  },
];

const HOW = 'Click a planet or press [ ] to focus one · drag to look · right-drag, or two-finger click-drag or scroll on a trackpad, to pan · W A S D to fly · R F up and down · wheel or pinch to zoom · H for home · Esc for free flight · the files button opens the directory view · the gear, or O, opens the accessibility settings (font, text size, contrast, motion).';

/** The legend's elements: its panel, the buttons that open and close it, and the id its heading takes (the panel's aria-labelledby). */
export interface LegendParts { root: HTMLElement; toggles: readonly HTMLButtonElement[]; titleId: string }

/** The product's help panel and its HUD control (web/index.html). */
export const helpParts = (): LegendParts => ({ root: byId('help-panel'), toggles: [byId<HTMLButtonElement>('help-toggle')], titleId: 'help-panel-title' });

/** The legend: built on first open, closed with its button or Escape and opened again from any of its toggles. */
export class Legend {
  private readonly root: HTMLElement;
  private readonly toggles: HTMLButtonElement[];
  private built = 0;
  private replayFn: (() => void) | null = null;
  /** Where keyboard focus goes when the legend closes. */
  release: () => void = () => {};
  /** Told when it opens (#213: a debrief notice on show steps aside, as it would cover the legend). */
  opened: () => void = () => {};

  constructor(private readonly parts: LegendParts) {
    this.root = parts.root;
    this.toggles = [...parts.toggles];
    for (const t of this.toggles) this.bind(t);
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      this.close();
    });
    // its pictures are drawn at whole device pixels: a new ratio redraws them, whether or not a resize said so
    watchDpr(() => this.rescale());
  }

  /** Onboarding O6: a "replay the tour" button that closes the legend and starts the tour; null for none. */
  set replay(fn: (() => void) | null) {
    this.replayFn = fn;
    this.built = 0; // its top bar changes
    if (this.isOpen) this.build();
  }

  /** Another button that opens and closes this legend (the demo's badge). */
  addToggle(t: HTMLButtonElement): void {
    this.toggles.push(t);
    this.bind(t);
  }

  get isOpen(): boolean { return !this.root.hidden; }

  /** Its own toggles' bitmap text at the label scale (device px per font px), as the HUD's; one added later (addToggle) keeps its own. */
  scale(px: number, dpr: number): void {
    for (const t of this.parts.toggles) {
      t.dataset['px'] = String(px / dpr);
      paintBitmap(t, dpr);
    }
  }

  open(): void {
    const opening = this.root.hidden;
    this.build();
    this.root.hidden = false;
    for (const t of this.toggles) t.setAttribute('aria-expanded', 'true');
    this.root.querySelector<HTMLElement>('[data-key="close"]')?.focus({ preventScroll: true });
    if (opening) this.opened();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    for (const t of this.toggles) t.setAttribute('aria-expanded', 'false');
    this.release();
  }

  /**
   * Redraws for a new device pixel ratio (its pictures are drawn at whole device pixels), the toggles too.
   * Keyboard focus inside the legend stays on the same control, or on the legend itself, so Escape still
   * reaches it (Qodo PR249 f215e7b5).
   */
  rescale(): void {
    for (const t of this.toggles) paintBitmap(t);
    if (this.built === 0 || this.built === dprNow()) return;
    const active = document.activeElement;
    const held = active instanceof HTMLElement && this.root.contains(active) ? active.dataset['key'] ?? '' : null;
    this.built = 0;
    this.build();
    if (held === null) return;
    (this.root.querySelector<HTMLElement>(`[data-key="${CSS.escape(held)}"]`) ?? this.root).focus({ preventScroll: true });
  }

  private bind(t: HTMLButtonElement): void {
    t.setAttribute('aria-controls', this.root.id);
    t.setAttribute('aria-expanded', String(this.isOpen));
    t.addEventListener('click', () => (this.root.hidden ? this.open() : this.close()));
    paintBitmap(t);
  }

  private button(key: string, text: string, name: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bitmap-host';
    b.dataset['text'] = text;
    b.dataset['px'] = '2';
    b.dataset['key'] = key;
    b.textContent = name;
    b.addEventListener('click', onClick);
    return b;
  }

  private build(): void {
    const dpr = dprNow();
    if (this.built === dpr) return;
    this.built = dpr;
    const top = document.createElement('div');
    top.className = 'top';
    const h = document.createElement('h2');
    h.id = this.parts.titleId;
    h.className = 'bitmap-host';
    h.dataset['text'] = 'how to read the map';
    h.dataset['px'] = '2';
    h.textContent = 'How to read the map';
    const actions = document.createElement('div');
    actions.className = 'actions';
    const replay = this.replayFn;
    if (replay) actions.append(this.button('replay', 'replay the tour', 'Replay the tour', () => { this.close(); replay(); }));
    actions.append(this.button('close', 'close', 'Close the legend', () => this.close()));
    top.append(h, actions);
    const list = document.createElement('dl');
    for (const e of LEGEND_ENTRIES) {
      const dt = document.createElement('dt');
      const pics = document.createElement('div');
      pics.className = 'pics';
      for (const { icon, caption } of e.icons) {
        const fig = document.createElement('span');
        fig.className = 'pic';
        fig.append(iconCanvas(icon, 2, dpr));
        if (caption) {
          const cap = document.createElement('span');
          cap.className = 'cap';
          cap.textContent = caption;
          fig.append(cap);
        }
        pics.append(fig);
      }
      const name = document.createElement('span');
      name.className = 'bitmap-host name';
      name.dataset['text'] = e.title;
      name.dataset['px'] = '2';
      name.textContent = e.title;
      dt.append(name, pics);
      const dd = document.createElement('dd');
      dd.textContent = e.text;
      const entry = document.createElement('div'); // a name-value group, which a <dl> may hold
      entry.className = 'entry';
      entry.append(dt, dd);
      list.append(entry);
    }
    const how = document.createElement('p');
    how.className = 'how';
    how.textContent = HOW;
    this.root.replaceChildren(top, list, how);
    paintAll(this.root);
  }
}
