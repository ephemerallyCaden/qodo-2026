// The response and request helpers every route set shares (src/server/routes/). Fixed headers on every
// response, exact JSON bodies, and the statuses routes map their answers to. No gate lives here: the Host,
// origin and token checks are startServer's, applied before any route runs.
import { isUtf8 } from 'node:buffer';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';

/** A write body's default limit, in bytes. */
export const MAX_BODY = 4096;

/**
 * System design §9's policy plus three hardening directives: only the bundle's own scripts, and
 * `connect-src 'self'` keeps an injected script from sending the token anywhere else. No framing.
 */
const CSP = "default-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; " +
  "object-src 'none'; base-uri 'none'; form-action 'none'";

/** On every response. Deliberately no `Access-Control-*` header of any kind (R14 AC 4). */
export const BASE_HEADERS: OutgoingHttpHeaders = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
  'cross-origin-opener-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'content-security-policy': CSP,
};

/** Whether the request target is the bare route: no query string or fragment. */
export const exactPath = (req: IncomingMessage) => !/[?#]/.test(req.url ?? '');

export function header(req: IncomingMessage, name: string): string | undefined {
  const v = req.headers[name];
  return Array.isArray(v) ? v.join(',') : v;
}

/** The body, or null once it passes `limit` bytes (declared or actual). */
function readBody(req: IncomingMessage, limit: number): Promise<Buffer | null> {
  if (Number(req.headers['content-length'] ?? 0) > limit) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        req.removeAllListeners('data');
        req.pause();
        resolve(null);
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * A write's JSON body (`what` names it in the refusals), or undefined once a refusal was sent: 415, 413 or 400.
 * Bytes that aren't UTF-8 are refused (#184): decoding them would turn each into U+FFFD, so a note
 * would be stored rewritten, not as sent.
 */
export async function jsonBody(req: IncomingMessage, res: ServerResponse, what: string, limit = MAX_BODY): Promise<unknown> {
  const type = (req.headers['content-type'] ?? '').split(';', 1)[0]!.trim().toLowerCase();
  if (type !== 'application/json') return void sendJson(res, 415, { ok: false, error: `${what} are application/json` });
  const raw = await readBody(req, limit);
  if (raw === null) return void sendJson(res, 413, { ok: false, error: `${what} are at most ${limit} bytes` }, { connection: 'close' });
  if (!isUtf8(raw)) return void sendJson(res, 400, { ok: false, error: 'body is not UTF-8' });
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch {
    return void sendJson(res, 400, { ok: false, error: 'body is not JSON' });
  }
}

export function send(res: ServerResponse, status: number, body: Buffer | string, type: string, extra: OutgoingHttpHeaders = {}): void {
  const buf = typeof body === 'string' ? Buffer.from(body) : body;
  res.writeHead(status, { ...BASE_HEADERS, ...extra, 'content-type': type, 'content-length': buf.length });
  res.end(buf);
}

export function sendJson(res: ServerResponse, status: number, value: unknown, extra: OutgoingHttpHeaders = {}): void {
  send(res, status, JSON.stringify(value), 'application/json; charset=utf-8', extra);
}

export function sendText(res: ServerResponse, status: number, text: string, extra: OutgoingHttpHeaders = {}): void {
  send(res, status, `${text}\n`, 'text/plain; charset=utf-8', extra);
}

/** 501: the route's feature isn't wired into this server. Sent only once the request's own input was checked. */
export function notWired(res: ServerResponse, body: unknown = { ok: false, error: 'not available' }): void {
  sendJson(res, 501, body);
}

/** A detail read's status: 200, 409 for a head that isn't the current one (refetch the fog), 404 for an id it doesn't have. */
export const readStatus = (r: { ok: boolean; head?: string | undefined }) => (r.ok ? 200 : r.head !== undefined ? 409 : 404);
