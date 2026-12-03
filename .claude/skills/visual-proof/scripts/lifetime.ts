// visual-proof: what a take opens, closed whatever happens. A take's server keeps its process alive while
// it listens, so a part that fails before its page exists must still close it: takeMain made the browser
// context outside the try that closed the server, and a context that couldn't be made (a bad viewport) left
// the take running, and the run waiting on it (Qodo 593417e0, #340).
export interface Closable { close(): Promise<unknown> }

/**
 * Starts `start`, opens `open` on it and runs `use` with both; then closes what was opened, the context
 * first: the server whatever happened, even when `open` threw or the context's own close did.
 */
export async function opened<S extends Closable, C extends Closable, T>(start: () => Promise<S>, open: (s: S) => Promise<C>, use: (s: S, c: C) => Promise<T>): Promise<T> {
  const s = await start();
  try {
    const c = await open(s);
    try {
      return await use(s, c);
    } finally {
      await c.close();
    }
  } finally {
    await s.close();
  }
}
