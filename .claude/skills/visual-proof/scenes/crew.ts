// Scene crew (#207): the crew's ship and the crew panel, over the crew fixture (test/fixtures/crew: an
// invented crew of six, you as the captain, two bot and agent authors left out; built by its own
// buildCrewRepo, so its authors, dates and .mailmap are the fixture's). Under reduced motion (the clock holds
// at 0): the start view, which frames the ship when a crew is drawn; the captain's porthole clicked, their
// panel open ("you, the captain", their files with a touch count each); Escape; a teammate's porthole
// clicked, their panel open. Where the portholes are comes from this checkout's own camera and ship code, from
// the Home the take serves (the ship seating the served crew, clear of any served debris shells). A porthole
// still is filmed only once its panel opened: a build that serves no crew, or a click that opens no panel,
// stops the take as scene-unreachable with the reason (as the debris scene, Qodo 0b4a7637, #375).
import { buildCrewRepo } from '../../../../test/fixtures/crew/repo.js';
import { placeShip, portholes } from '../../../../web/src/crew/place.js';
import type { Scene, SceneContext } from '../scripts/scene.js';
import { homePose, onScreen, servedModel, servedShip, type Point } from './helpers.js';

/** Seat `seat`'s porthole on screen, on the ship that seats the served crew, from the Home that frames it (frame 0). */
function seatAt(s: SceneContext, seat: number): Point {
  const ship = servedShip(s.served);
  if (!ship) s.fail('crew: this build serves no crew (no crew routes, or no one in the window), so there is no ship to click');
  const hole = portholes(ship, placeShip(servedModel(s.model, s.served), 0), 0)[seat];
  const at = hole ? onScreen(homePose(s.model, s.served), hole.centre, s.width, s.height) : null;
  if (!at) s.fail(`crew: seat ${seat}'s porthole is not in front of Home`);
  return at;
}

const panelText = (s: SceneContext) => s.page.$eval('#crew-panel', (e) => ((e as HTMLElement).hidden ? '' : e.textContent ?? '')).catch(() => '');

/** Clicks seat `seat` and waits up to a few seconds for its panel; a click that opens none stops the take. */
async function clickSeat(s: SceneContext, seat: number, expect: string): Promise<void> {
  const at = seatAt(s, seat), where = `${Math.round(at.x)},${Math.round(at.y)}`;
  await s.click(at.x, at.y);
  for (let i = 0; i < 20; i++) {
    const text = await panelText(s);
    if (text.includes(expect) && (text.includes('touched') || text.includes('rescan'))) { s.note(`seat ${seat} clicked at ${where}: the crew panel opened (${expect})`); return; }
    await s.advance(1);
  }
  s.fail(`crew: seat ${seat} clicked at ${where}, but no crew panel opened (${expect}), though this build serves a crew of ${s.served.crew?.total ?? 0}`);
}

async function run(s: SceneContext): Promise<void> {
  await s.dismissOffer();
  await s.settle();
  await s.record(2);
  s.still('the start view');
  await clickSeat(s, 0, 'you, the captain');
  await s.record(2);
  s.still("the captain's porthole clicked");
  await s.press('Escape');
  await s.record(2);
  s.still('Escape');
  await clickSeat(s, 1, 'crew member');
  await s.record(2);
  s.still("a teammate's porthole clicked");
}

export const crew: Scene = {
  name: 'crew',
  summary: "The crew's ship over the crew fixture's six from the start view, then the captain's and a teammate's porthole clicked, each opening their own panel (#207), under reduced motion",
  repo: async (dest) => {
    const r = await buildCrewRepo(dest);
    return [`buildCrewRepo (test/fixtures/crew/repo.ts) in ${dest}: ${r.shas.length} commits by the invented crew, head ${r.head}`];
  },
  roots: [],
  reducedMotion: true,
  run,
};
