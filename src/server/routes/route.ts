// The shape of a feature's routes (R14). A feature says what it serves and the exact input each route
// takes; startServer applies the Host, origin and token gates to every /api request before it looks a
// route up, so a route can't opt out of them, and there is no CORS anywhere. The list is ./index.ts.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { exactPath, jsonBody, MAX_BODY, sendJson } from '../http.js';

export type Method = 'GET' | 'POST';

/** One route as a feature declares it. `I` is the input its parser yields; checked before `handle` runs. */
export interface RouteDef<I> {
  method: Method;
  path: string;
  /** The target must be the bare path: a query string or fragment is 400 `takes no query`, before anything else is read. */
  noQuery?: boolean;
  /** A GET's exact query: its parser over the request target, and the fixed 400 text when it refuses. */
  query?: { parse: (target: string) => I | null; refused: string };
  /**
   * A POST's exact JSON body: its name in the 415/413 refusals (`what`), its limit in bytes (MAX_BODY by
   * default), its parser and the fixed 400 text when it refuses (see jsonBody for the rest).
   */
  body?: { what: string; limit?: number; parse: (value: unknown) => I | null; refused: string };
  /** Runs only once the input was checked. A 501 for an unwired feature belongs here (notWired). */
  handle: (req: IncomingMessage, res: ServerResponse, input: I) => Promise<void>;
}

/** A declared route, ready for the table: `serve` checks its input, then runs its handler. */
export interface Route {
  readonly method: Method;
  readonly path: string;
  readonly noQuery: boolean;
  /** Its body limit in bytes, or null for a route that reads no body. */
  readonly bodyLimit: number | null;
  serve(req: IncomingMessage, res: ServerResponse): Promise<void>;
}

export function route<I = void>(def: RouteDef<I>): Route {
  return {
    method: def.method,
    path: def.path,
    noQuery: def.noQuery === true,
    bodyLimit: def.body ? def.body.limit ?? MAX_BODY : null,
    async serve(req, res) {
      if (def.noQuery && !exactPath(req)) return sendJson(res, 400, { ok: false, error: 'takes no query' });
      if (def.query) {
        const input = def.query.parse(req.url ?? '');
        if (input === null) return sendJson(res, 400, { ok: false, error: def.query.refused });
        return def.handle(req, res, input);
      }
      if (def.body) {
        const parsed = await jsonBody(req, res, def.body.what, def.body.limit);
        if (parsed === undefined) return;
        const input = def.body.parse(parsed);
        if (input === null) return sendJson(res, 400, { ok: false, error: def.body.refused });
        return def.handle(req, res, input);
      }
      return def.handle(req, res, undefined as I);
    },
  };
}

/** What `commet open` hands each feature's `wire`. */
export interface WireContext {
  /** The worktree `commet open` serves. */
  repoDir: string;
  /** `<git-common-dir>/commet`, already checked. */
  stateDir: string;
}

/** What startServer itself owns that a route may use. */
export interface ServerParts {
  /** Opens one live-event stream (the server owns the streams, the state watcher and `announce`). */
  events(req: IncomingMessage, res: ServerResponse): Promise<void>;
}

/**
 * One feature on the server: its routes, made once per server from its own slice `O` of the options
 * (read per request, so an unwired option answers 501), and `commet open`'s wiring of that slice.
 */
export interface Feature<O extends object> {
  routes: (o: O, server: ServerParts) => readonly Route[];
  wire?: (ctx: WireContext) => O;
}
