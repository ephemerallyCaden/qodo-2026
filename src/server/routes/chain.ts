// #204 (U5): call-chain missions, `POST /api/chain/start` and `POST /api/chain/answer`. The quiz module
// (src/server/quiz.ts) runs them, so they take its option and its statuses; its wiring (./quiz.ts) gives it the
// bridge's `chainHops`.
import { AGENT_API } from '../../core/contract/agent.js';
import type { ChainAnswerBody, ChainStartBody } from '../../core/contract/chain.js';
import { isSha } from '../../core/sha.js';
import type { DirId, FileId } from '../../core/snapshot/types.js';
import { bodyKeys, DIR_ID, FILE_ID, QUIZ_ID, smallInt } from '../guard.js';
import { quizPost, type QuizOptions } from './quiz.js';
import type { Feature } from './route.js';

/** POST /api/chain/start (#204): exactly `{at, fileId}`. */
export function parseChainStart(value: unknown): ChainStartBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'at,fileId' && typeof o['at'] === 'string' && isSha(o['at']) && typeof o['fileId'] === 'string' && FILE_ID.test(o['fileId'])
    ? { at: o['at'], fileId: o['fileId'] as FileId } : null;
}

/** POST /api/chain/answer (#204): exactly `{chainId, hop, target}`, the target exactly `{fileId}`, `{dirId}` or `{star: true}`. */
export function parseChainAnswer(value: unknown): ChainAnswerBody | null {
  const o = value as Record<string, unknown>;
  if (bodyKeys(value) !== 'chainId,hop,target' || typeof o['chainId'] !== 'string' || !QUIZ_ID.test(o['chainId']) || !smallInt(o['hop'], 64) || o['hop'] < 1) return null;
  const t = o['target'] as Record<string, unknown>;
  const keys = bodyKeys(t);
  const target = keys === 'fileId' && typeof t['fileId'] === 'string' && FILE_ID.test(t['fileId']) ? { fileId: t['fileId'] as FileId }
    : keys === 'dirId' && typeof t['dirId'] === 'string' && DIR_ID.test(t['dirId']) ? { dirId: t['dirId'] as DirId }
      : keys === 'star' && t['star'] === true ? { star: true as const } : null;
  return target && { chainId: o['chainId'], hop: o['hop'], target };
}

export const chain: Feature<QuizOptions> = {
  routes: (o) => [
    quizPost(o, AGENT_API.chainStart, parseChainStart, (q, b) => q.chainStart(b)),
    quizPost(o, AGENT_API.chainAnswer, parseChainAnswer, (q, b) => q.chainAnswer(b)),
  ],
};
