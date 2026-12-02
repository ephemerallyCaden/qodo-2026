// The import view (#212) arrives as untrusted JSON, so every field the view reads is checked here. Paths
// only ever reach the page as DOM textContent, never as HTML. Pure.
import type { ImportView } from '../../../src/core/contract/imports.js';
import type { Checked } from '../model/validate.js';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const FILE_ID = /^f_[0-9a-f]{12,64}$/;
const DIR_ID = /^d_[0-9a-f]{12,64}$/;
const MAX_ERRORS = 8;
/** A repo path: shown only as DOM text, so any characters, but bounded. */
const MAX_PATH = 4096;
/** Bounds a damaged answer only: a real one has a few edges per file at HEAD. */
const MAX_ITEMS = 1_000_000;
const isCount = (v: unknown, min = 0) => typeof v === 'number' && Number.isSafeInteger(v) && v >= min;
const isId = (v: unknown): v is string => typeof v === 'string' && FILE_ID.test(v);

export function checkImports(v: unknown): Checked<ImportView> {
  const errors: string[] = [];
  const bad = (e: string) => { if (errors.length <= MAX_ERRORS) errors.push(e); };
  if (!isObj(v)) return { ok: false, errors: ['the import view must be an object'] };
  if (v['schemaVersion'] !== 'imports.1') bad('schemaVersion must be "imports.1"');
  if (typeof v['head'] !== 'string' || !SHA.test(v['head'])) bad('head must be a full commit SHA');
  if (typeof v['needsRescan'] !== 'boolean') bad('needsRescan must be true or false');
  if (!isCount(v['read'])) bad('read must be a whole number');
  const list = (key: string): unknown[] => {
    const x = v[key];
    if (Array.isArray(x) && x.length <= MAX_ITEMS) return x;
    bad(`${key} must be an array of at most ${MAX_ITEMS}`);
    return [];
  };
  const files = new Set<string>();
  list('files').forEach((f, i) => {
    const at = `files[${i}]`;
    if (!isObj(f) || !isId(f['fileId'])) { bad(`${at}.fileId must be a file id`); return; }
    if (files.has(f['fileId'])) bad(`${at}.fileId is listed twice`);
    files.add(f['fileId']);
    const path = f['path'];
    if (typeof path !== 'string' || path.length === 0 || path.length > MAX_PATH) bad(`${at}.path must be a repo path`);
    if (f['home'] !== 'star' && (typeof f['home'] !== 'string' || !DIR_ID.test(f['home']))) bad(`${at}.home must be a planet id or "star"`);
  });
  const named = (id: unknown, at: string) => { if (!isId(id) || !files.has(id)) bad(`${at} must name a file in files`); };
  list('links').forEach((l, i) => {
    const at = `links[${i}]`;
    if (!isObj(l)) { bad(`${at} must be an object`); return; }
    named(l['from'], `${at}.from`);
    named(l['to'], `${at}.to`);
    if (l['from'] === l['to']) bad(`${at} must link two files`);
    if (!isCount(l['statements'], 1)) bad(`${at}.statements must be a whole number of at least 1`);
  });
  list('external').forEach((x, i) => {
    const at = `external[${i}]`;
    if (!isObj(x)) { bad(`${at} must be an object`); return; }
    named(x['fileId'], `${at}.fileId`);
    if (!isCount(x['count'], 1)) bad(`${at}.count must be a whole number of at least 1`);
  });
  list('unread').forEach((u, i) => {
    const at = `unread[${i}]`;
    if (!isObj(u)) { bad(`${at} must be an object`); return; }
    named(u['fileId'], `${at}.fileId`);
    if (u['why'] !== 'size' && u['why'] !== 'budget' && u['why'] !== 'failed') bad(`${at}.why must be "size", "budget" or "failed"`);
  });
  if (errors.length === 0) return { ok: true, value: v as unknown as ImportView };
  if (errors.length > MAX_ERRORS) errors.splice(MAX_ERRORS, Infinity, '…and more');
  return { ok: false, errors };
}
