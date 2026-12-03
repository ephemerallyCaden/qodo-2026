// The writes `commet hook install | remove` make to the work tree's `.claude/settings.local.json`
// (R7). Installers that write under `.claude/` go through src/state (AGENTS.md Rule 10); the text
// edits themselves are src/hooks/claude-settings.ts, and src/cli/hook.ts reads and plans.
import { lstatSync, mkdirSync, realpathSync, rmdirSync, rmSync } from 'node:fs';
import { CommetError, EXIT } from '../core/errors.js';
import { statId, writeAtomic } from './io.js';

/** The settings file, as every message names it (never its absolute path). */
export const SETTINGS = '.claude/settings.local.json';

/** The settings file as it stands: its text (null when absent), or why Commet won't touch it. */
/** `id`: the file's identity as read (`statId`; null when absent), checked again before every write or delete. */
export interface SettingsFile { file: string; dir: string; text: string | null; mode: number; ignored: boolean; id: string | null }

/** .claude must still be the real folder planned, so nothing is written or deleted through a link swapped in since. */
function checkSettingsDir(settings: SettingsFile): void {
  if (!lstatSync(settings.dir).isDirectory() || realpathSync.native(settings.dir) !== settings.dir) {
    throw new CommetError('state error: .claude changed (now a link); nothing was written to it', EXIT.state);
  }
}

/**
 * The file must still be the one the plan read (AGENTS.md Rule 10, Qodo d868dbbe): its text was taken before
 * the plan's git checks, so an edit made since (or a file put in its place, or one made where there was
 * none) would be lost by a write or delete computed from that text. Checked right before each.
 */
function checkSettingsUnchanged(settings: SettingsFile): void {
  const st = lstatSync(settings.file, { bigint: true, throwIfNoEntry: false });
  if ((st ? statId(st) : null) !== settings.id) {
    throw new CommetError(`state error: ${SETTINGS} changed while Commet was planning; nothing was written to it. Run the command again`, EXIT.state);
  }
}

/**
 * Writes the settings file atomically, keeping its mode. readSettings refused anything at .claude
 * but a real folder; it's checked again here, just before the write, so a folder swapped for a
 * link since is refused rather than written through.
 */
export function writeSettings(settings: SettingsFile, text: string): void {
  mkdirSync(settings.dir, { recursive: true, mode: 0o755 });
  checkSettingsDir(settings);
  checkSettingsUnchanged(settings);
  writeAtomic(settings.file, text, settings.mode);
}

/** Deletes the settings file, after the same checks, and `.claude` with it when nothing else is in it. */
export function removeSettings(settings: SettingsFile): void {
  checkSettingsDir(settings);
  checkSettingsUnchanged(settings);
  rmSync(settings.file);
  try {
    rmdirSync(settings.dir);
  } catch {
    // Other files live in .claude.
  }
}
