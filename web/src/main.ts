// Entry. `?test=1` (TEST_MODE_PARAM) is the deterministic render hook for R8 and nothing else;
// otherwise the live view reads its token from `#t=<token>` and fetches from the local server.
import 'virtual:commet-palette.css';
import './style.css';
import './agent/consent.css';
import './mission/mission.css';
import './chain/chain.css';
import './settings/settings.css';
import './ui/hover.css';
import './ui/chrome.css'; // map chrome C, after the HUD's older rules
import './ui/card.css';
import { TEST_MODE_PARAM, type RenderHook } from '../../src/core/contract/api.js';
import { agentClient } from './agent/client.js';
import { setAgentClient } from './agent/consent.js';
import { serverClient, type DataClient } from './data/client.js';
import { tokenFromHash } from './data/token.js';
import { brokenHook, renderHook } from './hook.js';
import { runLive } from './live.js';
import { paintAll } from './ui/bitmap.js';
import { clickBar } from './settings/click-bar.js';
import { SettingsDialog } from './settings/dialog.js';
import { byId } from './ui/dom.js';
import { onFontChange } from './ui/font-pref.js';
import { startPrefs } from './ui/prefs.js';
import { CornerHud } from './ui/corner-hud.js';
import { Hud } from './ui/hud.js';
import { View } from './view.js';

declare global {
  interface Window { __commet?: RenderHook }
}

function makeView(): View | string {
  try {
    return new View(byId<HTMLCanvasElement>('view'), byId<HTMLCanvasElement>('labels'));
  } catch (e) {
    return `WebGL 2 isn't available in this browser, so the 3D view can't start (${e instanceof Error ? e.message : String(e)}).`;
  }
}

async function chooseClient(params: URLSearchParams): Promise<DataClient | null> {
  const token = tokenFromHash(location.hash);
  if (token) {
    // #202: the AI features' opt-in and status, through the same gated server.
    setAgentClient(agentClient(token));
    return serverClient(token);
  }
  // Dev server only: the contract fixtures, through the same checks. Compiled out of dist/web.
  if (import.meta.env.DEV && params.has('fixture')) {
    const { fixtureClient } = await import('./data/fixtures.js');
    return fixtureClient(params.get('fixture') ?? 'mini');
  }
  return null;
}

async function main(): Promise<void> {
  startPrefs(location.search); // the reader's preferences, before any text is drawn; test mode ignores them
  onFontChange(() => paintAll()); // the help control, the legend and the tour card redraw in a new font
  const params = new URLSearchParams(location.search);
  const view = makeView();
  if (params.get(TEST_MODE_PARAM) === '1') {
    window.__commet = typeof view === 'string'
      ? brokenHook(view)
      : renderHook(view, () => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1 }));
    return;
  }
  const hud = new Hud();
  new SettingsDialog(); // the accessibility settings: the HUD's gear and the O key on the map open it
  clickBar(byId('view')); // T3: click-only mode's buttons, shown when it's on
  if (typeof view === 'string') { hud.error('The view could not start.', [view]); return; }
  // Map chrome C: the corner HUD's fog count and "review next file", the count chips and the keys button. No key-hint
  // line (the keys button shows the list) and no info lines (the count says the fog; #summary keeps every line).
  const chrome = new CornerHud();
  view.showHelp = false;
  view.showInfo = false;
  hud.show();
  const client = await chooseClient(params);
  if (!client) {
    hud.error('This page has no access token.', ['Open Commet with `commet open`, which prints the URL to use.']);
    return;
  }
  await runLive(view, hud, client, { chrome, cardWidth: true });
}

void main();
