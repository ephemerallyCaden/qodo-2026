// The hardened local server behind `commet open` (R14). The only listener Commet has: 127.0.0.1,
// Host-checked, token-gated data routes, no CORS. Surface: docs/contracts/phase2.md.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { TOKEN_HEADER, type LiveEvent, type ResourceEvent } from '../core/contract/api.js';
import { CommetError } from '../core/errors.js';
import { isSha } from '../core/sha.js';
import { BEACONS_FILE } from '../state/beacons.js';
import { CHART_FILE } from '../state/chart.js';
import { readStateBytes } from '../state/io.js';
import { bundleKey, contentType, loadBundle, readBundleFile, STATE_FILES } from './files.js';
import { BIND_HOST, hostAllowed, sameOrigin, tokenMatches } from './guard.js';
import { BASE_HEADERS, header, send, sendJson, sendText } from './http.js';
import { routeTable, type FeatureOptions } from './routes/index.js';
import { watchState, type StateWatcher } from './watch.js';

/**
 * The server's own options, and each feature's slice of them (src/server/routes/: an option a feature
 * reads, its 501 without it, and how its answers map to statuses are documented in its module).
 */
export interface ServerOptions extends FeatureOptions {
  /** `<git-common-dir>/commet`, already checked by `stateDir()`. */
  stateDir: string;
  /** The built web bundle, listed once at startup. While it's missing, static requests answer 503 and the API still works. */
  webRoot: string;
  /** 0 picks a free port. */
  port: number;
  token: string;
  /** Fallback poll for state changes, in ms (fs.watch is the fast path). */
  pollMs?: number;
  /**
   * Sees every request that failed with a 500, with the route it hit: a contract path such as
   * `/api/snapshot`, or `api` / `static`. Never the URL, headers or body, so never the token.
   */
  onError?: (e: unknown, route: string) => void;
  /** Told each time an event stream is closed because its view stopped reading (#364), with the count so far. */
  onStreamDropped?: (dropped: number) => void;
}

export interface CommetServer {
  port: number;
  /** `http://127.0.0.1:<port>/#t=<token>`. Print it once; never log it. */
  url: string;
  /** True when the web bundle wasn't there at startup. */
  webMissing: boolean;
  /** Sends a live event to every open view (#95: how `commet open`'s own rescan went; a failure is also sent to views that connect until one works again). */
  announce(ev: LiveEvent): void;
  close(): Promise<void>;
}

const MAX_STREAMS = 32;
/**
 * Most bytes an event stream may have queued and unsent (#364, Rule 14). An event is under 200 bytes, so
 * only a view that stopped reading (its socket buffers already full) gets here; its stream is closed and
 * counted, and the view reloads when it reconnects, as after any drop. 32 streams × this bounds the total.
 */
const MAX_STREAM_BACKLOG = 64 * 1024;

export async function startServer(o: ServerOptions): Promise<CommetServer> {
  const streams = new Set<ServerResponse>();
  let port = 0;
  let bundle = await loadBundle(o.webRoot);
  const webMissing = bundle === null;

  const frame = (ev: LiveEvent) => `data: ${JSON.stringify(ev)}\n\n`;
  let dropped = 0;
  const broadcast = (ev: LiveEvent) => {
    const line = frame(ev);
    for (const res of streams) {
      res.write(line);
      if (res.writableLength <= MAX_STREAM_BACKLOG) continue;
      streams.delete(res);
      res.destroy();
      o.onStreamDropped?.(++dropped);
    }
  };
  /** #95: the last rescan failure, until a rescan works again, so a view that connects meanwhile hears it too. */
  let failedRescan: LiveEvent | null = null;

  async function events(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (streams.size >= MAX_STREAMS) return sendJson(res, 503, { error: 'too many open event streams' });
    res.writeHead(200, { ...BASE_HEADERS, 'content-type': 'text/event-stream; charset=utf-8' });
    res.write(': commet live updates\n\n');
    if (failedRescan) res.write(frame(failedRescan));
    streams.add(res);
    req.socket.setTimeout(0);
    res.on('close', () => streams.delete(res));
  }

  // Every feature's routes, from the one list in routes/index.ts. Each is reached only through handle(),
  // after the Host, origin and token gates.
  const routes = routeTable(o, { events });

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // 421 Misdirected Request: this server doesn't answer for that authority (system design §9).
    if (!hostAllowed(req.headers.host, port)) return sendText(res, 421, 'host not allowed');
    const target = req.url ?? '';
    // Origin-form only: absolute-form (`GET http://…`) and `*` targets are proxy and OPTIONS forms.
    if (!target.startsWith('/')) return sendText(res, 400, 'bad request target');
    const pathname = target.split(/[?#]/, 1)[0]!;
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      if (!sameOrigin(header(req, 'origin'), header(req, 'sec-fetch-site'), port)) {
        return sendJson(res, 403, { error: 'cross-origin request refused' });
      }
      if (!tokenMatches(req.headers[TOKEN_HEADER], o.token)) return sendJson(res, 401, { error: `missing or wrong ${TOKEN_HEADER}` });
      const route = routes.get(pathname);
      if (!route) return sendJson(res, 404, { error: 'no such route' });
      if (req.method !== route.method) return sendJson(res, 405, { error: 'method not allowed' }, { allow: route.method });
      return route.serve(req, res);
    }
    if (req.method !== 'GET') return sendText(res, 405, 'method not allowed', { allow: 'GET' });
    const key = bundleKey(pathname);
    if (key === null) return sendText(res, 400, 'bad path encoding');
    bundle ??= await loadBundle(o.webRoot);
    if (bundle === null) {
      return sendText(res, 503, "Commet's web view isn't built yet (dist/web is missing). The data API is running; build the view, then reload.");
    }
    const file = bundle.get(key);
    const body = file === undefined ? null : await readBundleFile(file);
    if (file === undefined || body === null) return sendText(res, 404, 'not found');
    send(res, 200, body, contentType(file));
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((e: unknown) => {
      const pathname = (req.url ?? '').split(/[?#]/, 1)[0]!;
      o.onError?.(e, routes.has(pathname) ? pathname : pathname.startsWith('/api') ? 'api' : 'static');
      if (res.headersSent) return void res.destroy();
      // CommetError messages are written for users and carry no paths; anything else stays generic.
      sendJson(res, 500, { error: e instanceof CommetError ? e.message : 'internal error' });
    });
  });
  // Nothing upgrades or tunnels through this server.
  server.on('upgrade', (_req, socket) => socket.destroy());
  server.on('connect', (_req, socket) => socket.destroy());

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen({ host: BIND_HOST, port: o.port, exclusive: true }, () => {
      server.off('error', reject);
      resolve();
    });
  });
  const addr = server.address();
  if (addr === null || typeof addr === 'string' || addr.address !== BIND_HOST) {
    server.close();
    throw new Error('refusing to serve: the listener is not on 127.0.0.1');
  }
  port = addr.port;

  // The head fog events name when the fog itself can't be computed.
  const initial = await readStateBytes(o.stateDir, STATE_FILES.snapshot).catch(() => null);
  let lastHead = (initial && liveEvent(STATE_FILES.snapshot, initial)?.head) || null;

  let watcher: StateWatcher;
  try {
    watcher = await watchState(o.stateDir, [...Object.values(STATE_FILES), CHART_FILE, BEACONS_FILE], (name, body, change) => {
      // Chart state changed, went away, or turned unreadable or readable again, from this server, a
      // `commet chart` run or by hand: the fog changed, or now fails. Either way the view refetches;
      // a failed fog read still announces, at the last head, so the view can show the state error.
      if (name === CHART_FILE) {
        if (o.fog) o.fog().then((f) => broadcast({ type: 'fog', head: f.head }), () => lastHead && broadcast({ type: 'fog', head: lastHead }));
        return;
      }
      // Beacons changed (#79), from this server or `commet beacon`: the same, for the beacon view.
      if (name === BEACONS_FILE) {
        if (o.beacons) o.beacons().then((b) => broadcast({ type: 'beacons', head: b.head }), () => lastHead && broadcast({ type: 'beacons', head: lastHead }));
        return;
      }
      // A snapshot or layout that vanished or can't be read has nothing to announce: its GET route reports it.
      const ev = change === 'changed' && body && liveEvent(name, body);
      if (!ev) return;
      if (ev.type === 'snapshot') lastHead = ev.head;
      broadcast(ev);
      // The fog view is derived from the snapshot, so it changed too.
      if (ev.type === 'snapshot' && o.fog) broadcast({ type: 'fog', head: ev.head });
    }, o.pollMs);
  } catch (e) {
    server.close();
    throw e;
  }

  return {
    port,
    url: `http://${BIND_HOST}:${port}/#t=${o.token}`,
    webMissing,
    announce: (ev) => {
      if (ev.type === 'rescan') failedRescan = ev.ok ? null : ev;
      broadcast(ev);
    },
    close: () => new Promise<void>((resolve) => {
      watcher.close();
      for (const res of streams) res.end();
      streams.clear();
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}

/** The LiveEvent for a changed state file, or null when its head can't be read (nothing to announce). */
function liveEvent(name: string, body: Buffer): ResourceEvent | null {
  let doc: unknown;
  try {
    doc = JSON.parse(body.toString('utf8'));
  } catch {
    return null;
  }
  const d = doc as { repo?: { head?: unknown }; source?: { head?: unknown } } | null;
  const [type, head] = name === STATE_FILES.snapshot ? ['snapshot', d?.repo?.head] as const : ['layout', d?.source?.head] as const;
  return isSha(head) ? { type, head } : null;
}
