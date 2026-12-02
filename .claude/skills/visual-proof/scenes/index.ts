// Every scene /visual-proof can run, by name. To add one: a module beside this one exporting a Scene
// (../scripts/scene.ts says what it may do), listed here. `vp.sh scenes` prints this list.
import type { Scene } from '../scripts/scene.js';
import { crew } from './crew.js';
import { debris } from './debris.js';
import { dronePanel } from './drone-panel.js';
import { fogLevels } from './fog-levels.js';
import { fonts } from './fonts.js';
import { panelLabels } from './panel-labels.js';
import { settings } from './settings.js';
import { startFocus } from './start-focus.js';

export const SCENES: Readonly<Record<string, Scene>> = Object.fromEntries([panelLabels, dronePanel, startFocus, fogLevels, crew, debris, fonts, settings].map((s) => [s.name, s]));
