// The demo's entry (live-demo L2–L4): the real view, HUD, panels and live mode over the demo client,
// which answers from the site's baked data and keeps writes in memory. It opens on a title screen over a
// still of the system's first frame; nothing animates and no input reaches the view until Play. Built by
// `npm run build:demo` (web/vite.demo.config.ts) into dist/demo; the product's dist/web never imports it.
import 'virtual:commet-palette.css';
import '../style.css';
import './demo.css';
import '../agent/consent.css';
import '../mission/mission.css';
import '../chain/chain.css';
import '../settings/settings.css';
import '../ui/hover.css';
import '../settings/settings-demo.css';
import '../ui/chrome.css'; // map chrome C, after the HUD's and the badge's older rules
import '../ui/card.css'; // the side-panel cards, after settings.css and chrome.css
import type { RenderInput } from '../../../src/core/contract/api.js';
import { recordedAgentClient } from '../agent/client.js';
import { setAgentClient } from '../agent/consent.js';
import { ViewError } from '../data/client.js';
import { renderHook } from '../hook.js';
import { runLive } from '../live.js';
import { clickBar } from '../settings/click-bar.js';
import { SettingsDialog } from '../settings/dialog.js';
import { byId } from '../ui/dom.js';
import { onFontChange } from '../ui/font-pref.js';
import { onLabelFont } from '../labels/provider.js';
import { startPrefs, subscribe as subscribePrefs } from '../ui/prefs.js';
import { CornerHud } from '../ui/corner-hud.js';
import { Hud } from '../ui/hud.js';
import type { View } from '../view.js';
import { demoClient, type DemoClient } from './client.js';
import { paintAll } from '../ui/bitmap.js';
import { helpParts, Legend } from '../ui/legend.js';
import { showBadge, titleScreen } from './page.js';
import { TitlePixels } from './title.js';
import { DemoView } from './view.js';
import { predictedGrid, type Grid } from './wordmark.js';
import { staticSource } from './source.js';

const viewport = () => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1 });
const describe = (e: unknown): ViewError =>
  e instanceof ViewError ? e : new ViewError('The demo hit an internal error.', [e instanceof Error ? e.message : String(e)]);

/**
 * What the still behind the title shows: the dataset's first frame, with everything the live view would draw
 * on it. Only the layout is needed; without a usable fog the still draws every file fogged, as the live view
 * does (Rule 1), and live mode says why after Play.
 */
async function stillInput(client: DemoClient): Promise<RenderInput> {
  const optional = <T>(p: Promise<T>) => p.then((v) => v, () => null);
  const [layout, fog, drones, crew, beacons, cochange] = await Promise.all([client.layout(), optional(client.fog()),
    optional(client.drones()), optional(client.crew()), optional(client.beacons()), optional(client.cochange())]);
  return { layout, fog, drones, crew, beacons, cochange };
}

/** The demo's own defaults over the product's (prefs.ts startPrefs): a first visit reads in the system sans, with the planet artefacts on. */
const DEMO_PREFS = { font: 'plain', artefacts: true } as const;

async function main(): Promise<void> {
  // the reader's preferences, before any text is drawn, so none shows in another font first. The demo starts in the
  // plain font (the human, 2026-12-03); a stored choice wins, and the product (web/src/main.ts) stays pixel
  startPrefs(location.search, DEMO_PREFS);
  // The title card's pixels sit on the view's grid (title-logo W1): the view's once it has drawn the still,
  // and before that the grid the still will have.
  let drawn: View | null = null;
  const grid = (): Grid => {
    const pass = drawn?.pass, dpr = devicePixelRatio || 1;
    if (!pass || pass.canvas.width !== pass.width * pass.scale) return predictedGrid(innerWidth, innerHeight, dpr);
    const r = pass.canvas.getBoundingClientRect();
    return { k: pass.scale, left: r.left, top: r.top, width: pass.canvas.width, height: pass.canvas.height };
  };
  let stillShown = false; // the still is in the view's target: the title's panel grows round what it shows (panel.ts)
  const title = new TitlePixels(grid, () => (stillShown && drawn ? drawn.pixels() : null));
  onFontChange(() => paintAll());
  // any display setting (the font, and the text size the accessibility settings add) can change the card's height:
  // the title's lockup is chosen again after the hosts have redrawn (title-logo W2)
  const unfollow = subscribePrefs(() => title.paint());
  paintAll();
  title.paint();
  const played = titleScreen(); // listening from the start: a press while the still loads plays once it's in
  const hud = new Hud();
  new SettingsDialog(); // the accessibility settings: the title card's link opens it before Play, the HUD's gear and the O key after
  clickBar(byId('view')); // T3: click-only mode's buttons, in the HUD after Play
  let view: View;
  try {
    view = drawn = new DemoView(byId<HTMLCanvasElement>('view'), byId<HTMLCanvasElement>('labels'));
  } catch (e) {
    byId('demo-title').hidden = true;
    hud.error('The demo could not start.', [`WebGL 2 isn't available in this browser, so the 3D view can't run (${e instanceof Error ? e.message : String(e)}).`]);
    return;
  }
  let client: DemoClient;
  try {
    client = demoClient(await staticSource(`${import.meta.env.BASE_URL}data/`, location.origin));
  } catch (e) {
    byId('demo-title').hidden = true;
    hud.error('The demo data could not load.', [e instanceof Error ? e.message : String(e)]);
    return;
  }
  // #202: the demo's AI features are recorded responses and nothing is sent anywhere, so no opt-in is
  // asked; the status says `recorded`, and the quiz and summary UIs label what they show so.
  setAgentClient(recordedAgentClient());

  // The still: frame 0 from the start pose, as Play will start it, drawn once (and again on a resize).
  // The info lines stay off under the title card; the planets' names stay.
  view.showInfo = false;
  const hook = renderHook(view, viewport);
  let still: RenderInput | null = null;
  const drawStill = async () => {
    if (!still) return;
    await hook.load(still);
    await hook.renderFrame(0);
    stillShown = true;
  };
  try {
    still = await stillInput(client);
    await hook.ready;
    await drawStill();
    title.paint();
  } catch (e) {
    const err = describe(e);
    byId('demo-title').hidden = true;
    hud.error(err.title, err.detail);
    return;
  }
  // Redraws run one after another, and Play waits for the last: a still drawn after live mode started
  // would put the hook's own settings (no help line, motion on) back over the live view's.
  let drawing = Promise.resolve();
  const redraw = async () => { await drawStill(); title.paint(); }; // the still, then the title on its new grid (resize, DPR change)
  const onResize = () => { drawing = drawing.then(redraw, redraw); };
  addEventListener('resize', onResize);
  const unlabel = onLabelFont(onResize); // the still's planet names in a new font, or once a reading font has loaded

  await played;

  title.stop();
  unfollow(); // hidden for good: a settings change after Play no longer lays the card out again (Qodo 3806008e)
  removeEventListener('resize', onResize);
  unlabel();
  await drawing.catch(() => {});
  still = null;
  // Map chrome C: no key-hint line (the keys button shows the list) and no info lines (the corner HUD's count says the fog).
  view.showHelp = false;
  view.showInfo = false;
  byId('stage').inert = false;
  // The legend is the product's help panel (O6), opened from the HUD's one help button.
  const legend = new Legend(helpParts());
  let dpr = devicePixelRatio || 1;
  addEventListener('resize', () => {
    if ((devicePixelRatio || 1) === dpr) return;
    dpr = devicePixelRatio || 1;
    paintAll();
    legend.rescale();
  });
  showBadge(); // before the corner HUD, which puts its keys button in the badge
  const chrome = new CornerHud();
  hud.show(); // it keeps the review panel under the HUD (style.css --hud-bottom, #250)
  // It hands keyboard focus to the map once the system is in, then the first-run tour takes it (O8), and gives it
  // back when it ends; the legend stays one click away on the HUD's help button.
  await runLive(view, hud, client, { help: legend, chrome, cardWidth: true });
}

void main();
