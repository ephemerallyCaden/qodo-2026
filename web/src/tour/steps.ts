// The first-run tour's cards (onboarding O4): what each says and where the camera goes for it, from what
// the scan has to show. Pure: the same facts give the same cards. Plain explanations, with an in-world
// welcome and finish. A stop whose subject isn't in this scan (no drones, no crew, no debris) is left out,
// and the welcome card says so in one line. Repo totals only, no per-person numbers (Rule 6).
import type { FogTally } from '../model/fog.js';

/**
 * Where the camera goes for a card, and which panel opens: the start pose, a planet in focus (by its dirId, so a
 * rescan that moves the planets never points a card at another one), or one of the things drawn.
 */
export type Stop =
  | { kind: 'home' }
  | { kind: 'planet'; dirId: string }
  | { kind: 'drone' }
  | { kind: 'crew' }
  | { kind: 'debris' };

/** What a card points at, outlined while it shows: the review panel, the start-here list, today's mission, the help control. */
export type Point = 'review' | 'start-here' | 'mission' | 'help';

export type StepId = 'welcome' | 'fog' | 'drones' | 'crew' | 'debris' | 'clear' | 'start';

export interface TourStep { id: StepId; title: string; text: readonly string[]; stop: Stop; point: Point | null }

/** Something the view suggests, when it has it: the start-here list's first entry (#210) or today's mission (#205). */
export interface Suggestion { text: string }

export interface TourFacts {
  /** The drawn system's planets, in layout order: each one's dirId, path and fogged files (null: no usable fog view). */
  planets: readonly { dirId: string; path: string; fogged: number | null }[];
  /** The whole repo's files by level, or null when no usable fog view is drawn (every file under cloud, Rule 1). */
  fog: Pick<FogTally, 'fogged' | 'haze' | 'clear' | 'total'> | null;
  /** Whether this scan draws any drones, anyone aboard the ship, any debris. */
  drones: boolean;
  crew: boolean;
  debris: boolean;
  startHere: Suggestion | null;
  mission: Suggestion | null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "a", "a or b", "a, b or c". */
const either = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);

/**
 * The planet the fog cards show: the one with the most files under cloud, the first of those on a tie; the
 * first planet when none has any or the fog is unknown; null without planets.
 */
export function fogPlanet(planets: TourFacts['planets']): number | null {
  if (planets.length === 0) return null;
  let best = 0;
  planets.forEach((p, i) => { if ((p.fogged ?? 0) > (planets[best]!.fogged ?? 0)) best = i; });
  return best;
}

/** The tour's cards for these facts, in order: 4 to 7. */
export function tourSteps(f: TourFacts): TourStep[] {
  const planet = fogPlanet(f.planets);
  const atPlanet: Stop = planet === null ? { kind: 'home' } : { kind: 'planet', dirId: f.planets[planet]!.dirId };
  const missing = [!f.drones && 'agent sessions', !f.crew && 'teammates', !f.debris && 'stale branches'].filter((x): x is string => typeof x === 'string');
  const steps: TourStep[] = [];

  steps.push({
    id: 'welcome', title: 'welcome aboard, captain', stop: { kind: 'home' }, point: null,
    text: [
      'This is your repository as a star system. The star is the repo, each top-level folder is a planet and its files are settlements on it. Moons are test files, and a bigger planet holds more lines of code.',
      ...(f.planets.length === 0 ? ['There are no planets yet: just the star.'] : []),
      ...(missing.length ? [`This scan has no ${either(missing)}, so the tour skips ${missing.length === 1 ? 'that stop' : 'those stops'}.`] : []),
    ],
  });

  const t = f.fog;
  steps.push({
    id: 'fog', title: 'fog of war', stop: atPlanet, point: null,
    text: [
      'Cloud covers code you haven\'t reviewed since someone else changed it: an agent, a teammate or an unknown author. Mist means you\'ve read it; clear sky means you\'ve understood it.',
      t ? `In this repo: ${t.fogged} of ${plural(t.total, 'file')} under cloud, ${t.haze} misted, ${t.clear} clear.`
        : 'The fog is unknown right now, so every file is drawn under cloud.',
    ],
  });

  if (f.drones) {
    steps.push({
      id: 'drones', title: 'drones', stop: { kind: 'drone' }, point: null,
      text: ['Each drone is one of your AI agent sessions, circling the planet where it edited most. Its panel lists the files it edited, and when. Click a drone to open it.'],
    });
  }
  if (f.crew) {
    steps.push({
      id: 'crew', title: 'the crew', stop: { kind: 'crew' }, point: null,
      text: ['The ship carries everyone who committed in the scan window; the captain in the gold cap is you. Click a porthole to see what someone touched.'],
    });
  }
  if (f.debris) {
    steps.push({
      id: 'debris', title: 'space debris', stop: { kind: 'debris' }, point: null,
      text: ['Satellite junk is stale work: abandoned branches, merged branches never deleted and orphaned agent branches. Its panel shows the command to clean it up, which you run yourself; Commet never does.'],
    });
  }

  steps.push({
    id: 'clear', title: 'clearing the fog', stop: atPlanet, point: 'review',
    text: [
      'Click a planet, or press [ and ], and its unseen files are listed in the review panel. Open one and read its diff: its cloud thins to mist.',
      ...(f.mission ? ['A mission asks you about what you read; answer it and the mist clears.'] : []),
    ],
  });

  const finish = 'The help button explains every colour and shape, and replays this tour. The gear opens the accessibility settings: font, text size, contrast and motion, where reduce motion lives now. Clear skies, captain.';
  const body = planet === null ? 'the star' : f.planets[planet]!.path;
  if (f.startHere) {
    // the review panel's start-here list (#210) for the body the camera is on: the fog card's planet
    steps.push({ id: 'start', title: 'start here', stop: atPlanet, point: 'start-here', text: [`Start with ${body}: the start-here list in the review panel shows ${f.startHere.text}.`, finish] });
  } else if (f.mission) {
    steps.push({ id: 'start', title: 'start here', stop: atPlanet, point: 'mission', text: [`Today's mission: ${f.mission.text}.`, finish] });
  } else {
    // Never "all clear" without a fog view that says so (Rule 1).
    const p = planet === null ? null : f.planets[planet]!;
    const star = 'Start with the star: its files are listed in the review panel.';
    const where = !p ? star
      : p.fogged === null ? `Start with ${p.path}: open a file in the review panel and read it.`
      : p.fogged > 0 ? `Start with ${p.path}: it has the most code under cloud.`
      : f.fog && f.fog.fogged > 0 ? star : 'Nothing here is under cloud: fly around and explore.';
    steps.push({ id: 'start', title: 'start here', stop: atPlanet, point: 'help', text: [where, finish] });
  }
  return steps;
}
