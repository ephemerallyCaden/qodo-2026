// visual-proof: what a take reads back of what the view was given: each API response's body (for the privacy
// scan) and each static file's bytes (for the bundle check). Its response handler swallowed a body that couldn't
// be read back, so that response was left out of both without a word and the capture passed as whole (PR #423
// r2: the sibling of Qodo f27692e2's event log). Now each miss is counted, and any stops the take as privacy.
import { Stop } from './rules.js';

export class ReadBack {
  private readonly pending: Promise<void>[] = [];
  private readonly missed = { response: 0, file: 0 };

  /** Keeps `body` once it is read; a body that can't be read is a miss of its kind. */
  track<T>(kind: 'response' | 'file', body: Promise<T>, keep: (t: T) => void): void {
    this.pending.push(body.then(keep, () => { this.missed[kind]++; }));
  }

  /** Waits for every body; a privacy stop (counts only: a path could hold the very text that wasn't scanned) when any was missed. */
  async settled(): Promise<Stop | null> {
    await Promise.all(this.pending);
    const { response, file } = this.missed;
    if (!response && !file) return null;
    const n = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
    return new Stop('privacy', `the view was given ${n(response, 'API response')} and ${n(file, 'static file')} whose bytes couldn't be read back, so the privacy scan and the bundle check can't cover them; nothing was composed or kept from this run`);
  }
}
