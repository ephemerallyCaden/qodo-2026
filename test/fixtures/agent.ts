// Recorded agent responses (docs/contracts/agent-bridge.md §10) and a fake AgentExec that replays them,
// so no test ever calls a live agent. The recordings' files are test/fixtures/agent/*.json.
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentExec, AgentExecOptions, AgentExecResult, AgentRecording } from '../../src/core/contract/agent.js';
import { realTempDir } from './tmp.js';

/** The file the synthetic quiz recordings were written for (src/zoom.ts, 21 lines). */
export const SAMPLE_PATH = 'src/zoom.ts';
export const SAMPLE_LINES = [
  '// Clamp and wrap helpers for the orbit camera.',
  'export const MIN_ZOOM = 0.5;',
  'export const MAX_ZOOM = 8;',
  '',
  '/** Keeps a zoom level inside the allowed range. */',
  'export function clampZoom(z: number): number {',
  '  if (Number.isNaN(z)) return MIN_ZOOM;',
  '  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));',
  '}',
  '',
  '/** Wraps an angle into [0, 2π). */',
  'export function wrapAngle(a: number): number {',
  '  const t = Math.PI * 2;',
  '  return ((a % t) + t) % t;',
  '}',
  '',
  '/** Eases the camera toward a target zoom by a fixed fraction per frame. */',
  'export function stepZoom(current: number, target: number): number {',
  '  const next = current + (clampZoom(target) - current) * 0.2;',
  '  return Math.abs(next - target) < 0.001 ? clampZoom(target) : next;',
  '}',
];

export const RECORDINGS = join(import.meta.dirname, 'agent');

export function recording(name: string): AgentRecording {
  return JSON.parse(readFileSync(join(RECORDINGS, `${name}.json`), 'utf8')) as AgentRecording;
}

/** What the CLI printed for a recording. */
export function replay(r: AgentRecording): AgentExecResult {
  return { code: r.exitCode, stdout: r.result === null ? '' : JSON.stringify(r.result), stderr: r.stderr, timedOut: r.timedOut === true };
}

export interface ExecCall { cmd: string; args: readonly string[]; opts: AgentExecOptions }

/**
 * A fake exec: each agent call takes the next result (the last repeats); `--help` answers `help`. Every
 * call is recorded, stdin included, so a test can assert what was (never) sent.
 */
export function fakeExec(results: (AgentExecResult | string)[], help = 'Usage: claude [options]\n  --safe-mode\n  --json-schema <schema>\n'): { exec: AgentExec; calls: ExecCall[]; helps: number } {
  const calls: ExecCall[] = [];
  const state = { exec: undefined as unknown as AgentExec, calls, helps: 0 };
  let i = 0;
  state.exec = async (cmd, args, opts) => {
    if (args[0] === '--help') {
      state.helps++;
      return { code: 0, stdout: help, stderr: '', timedOut: false };
    }
    calls.push({ cmd, args, opts });
    const r = results[Math.min(i++, results.length - 1)]!;
    return typeof r === 'string' ? replay(recording(r)) : r;
  };
  return state;
}

/** A state dir and an executable stand-in for the agent CLI (never run: the exec is fake). */
export function agentHome(): { dir: string; home: string; cli: string } {
  const home = realTempDir('commet-agent-');
  const cli = join(home, 'claude');
  writeFileSync(cli, '#!/bin/sh\nexit 99\n');
  chmodSync(cli, 0o755);
  return { dir: home, home, cli };
}
