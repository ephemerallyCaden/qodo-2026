// The agent status (#202, `GET /api/agent` and `POST /api/agent/consent`) arrives as untrusted JSON, so
// every field the view reads is checked here, and anything else is refused with a reason. The status
// carries no path; one that seems to (a model name with a slash) is refused too.
import { AGENT_REASONS, MODEL_PATTERN, type AgentStatus } from '../../../src/core/contract/agent.js';
import type { Checked } from '../model/validate.js';

const KEYS = new Set(['ok', 'consent', 'available', 'reason', 'capLeft', 'dailyCap', 'model', 'modelWarning', 'recorded']);
const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
/** A short plain line: no control characters. */
const isLine = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && !/\p{Cc}/u.test(v);

export function checkAgentStatus(v: unknown): Checked<AgentStatus> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, errors: ['the agent status must be an object'] };
  const o = v as Record<string, unknown>;
  const errors: string[] = [];
  for (const k of Object.keys(o)) if (!KEYS.has(k)) errors.push(`unexpected field ${JSON.stringify(k).slice(0, 40)}`);
  if (o['ok'] !== true) errors.push('ok must be true');
  if (o['consent'] !== 'unasked' && o['consent'] !== 'granted' && o['consent'] !== 'declined') errors.push('consent must be unasked, granted or declined');
  if (typeof o['available'] !== 'boolean') errors.push('available must be a boolean');
  if (o['reason'] !== undefined && !AGENT_REASONS.includes(o['reason'] as never)) errors.push('reason is not one the view knows');
  if (o['available'] === false && o['reason'] === undefined) errors.push('an unavailable status needs a reason');
  if (!isCount(o['capLeft']) || !isCount(o['dailyCap']) || (o['capLeft'] as number) > (o['dailyCap'] as number)) errors.push('capLeft and dailyCap must be counts, capLeft ≤ dailyCap');
  if (typeof o['model'] !== 'string' || !MODEL_PATTERN.test(o['model'])) errors.push('model must be a model name');
  if (o['modelWarning'] !== undefined && !isLine(o['modelWarning'], 200)) errors.push('modelWarning must be one short line');
  if (typeof o['recorded'] !== 'boolean') errors.push('recorded must be a boolean');
  return errors.length ? { ok: false, errors } : { ok: true, value: o as unknown as AgentStatus };
}
