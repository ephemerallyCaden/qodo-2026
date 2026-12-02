// Which file a body's "Start mission" quizzes on (#203 AC1): the top of its "start here" order (#210, U12,
// `learningOrder`: its heaviest drawn file not yet clear, trivial ones left out), the one ranking the start
// list, the daily mission (#205) and the mission share. Null when there is none: every file there is clear
// or trivial, or the view has no usable fog. Pure.
import type { FogView } from '../../../src/core/contract/fog.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import { startFiles } from '../model/fog.js';

export interface MissionFile { fileId: FileId; path: string }

/** The file to start a mission on for planet `home` (null: the star). */
export function missionFile(fog: FogView | null, home: string | null): MissionFile | null {
  const top = startFiles(fog, home)[0];
  return top ? { fileId: top.fileId, path: top.path } : null;
}
