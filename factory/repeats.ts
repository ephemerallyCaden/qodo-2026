// The findings sweep (docs/features/repeat-findings.md R1–R10): read the Qodo findings on every
// PR the repo owner opened and every local review export, keep them in a ledger under
// `.git/factory/findings/`, have the judge group them by mistake, and open one `rule-proposal`
// issue when a mistake repeats across tickets, or comment on it when it repeats again. Before
// opening one it matches the mistake against the proposals already filed (a match comments there),
// holds it in the ledger while `proposalCap` are open, and follows up a closed one only after
// `reproposeAfter` new findings. Fails closed throughout: an incomplete read is retried, and an
// unusable judge answer is retried once, logged with the check it failed, and decides nothing.
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { findingsDir, LABELS, machinePaths, sameLogin, type Config } from './config.js';
import type { Exec, ExecResult } from './exec.js';
import { guarded } from './guard.js';
import {
  draftCall, findingText, Garbled, groupCall, isEnforced, judgeArgs, matchCall, parseDraft, parseGroupAnswer, parseMatch, readJudge, retryCall, ruleQuery,
  type CatalogueGroup, type JudgeCall, type JudgeResult, type ProposalCandidate,
} from './judge.js';
import {
  classifyCompactRead, classifyPrRead, COMPACT_UNFINISHED, emptyLedger, groupId, groupStates, ingest, isHistory, MAX_ATTEMPTS, membersByGroup, namedLikeExport, oneLine, parseLedger, parseLocalExport,
  prReviewedAt, prTickets, sources, THRESHOLD, unjudged, unsettled, type Group, type GroupState, type Ledger, type LedgerFinding, type LedgerPr, type Sources,
} from './ledger.js';
import { iso, PRIVATE_DIR, PRIVATE_FILE, redact, RunLog, scrubPaths, stamp, type Clock } from './log.js';
import { credentialsExpired, isExecutable } from './preflight.js';
import {
  bodyEnforce, bodyScore, ENFORCE_NAMES, followsMarker, postedIds, proposalBody, proposalComment, proposalMarker, proposalScore, proposalsTable, proposalTitle,
  type ProposalFinding, type QodoRule, type RankedProposal, type Reproposal, type Score,
} from './proposal.js';
import { firstJson } from './review.js';
import { Shell } from './shell.js';

export interface SweepDeps {
  exec: Exec;
  clock: Clock;
  env: NodeJS.ProcessEnv;
  print: (line: string) => void;
}

export interface SweepOptions {
  /** Findings reviewed up to this PR's latest review are history; later ones are new (R9). */
  seedThrough: number | null;
}

export interface GroupReport {
  group: string;
  mistake: string;
  findings: number;
  sources: string[];
  issue: number | null;
}

export interface SweepSummary {
  state: 'ok' | 'error';
  reason: string | null;
  /** A seeding sweep records history and opens nothing (R9). */
  seeding: boolean;
  prsRead: number;
  prsFailed: number[];
  exports: number;
  exportsPartial: string[];
  newFindings: number;
  judged: number;
  calls: number;
  costUsd: number;
  /** The LLM cap stopped work this sweep; the rest waits for the next (R10). */
  capped: boolean;
  waiting: number;
  unjudgeable: number;
  /** Judge answers that were no decision (each logged with the check it failed), retries included (AC5). */
  garbled: number;
  /** Groups at the threshold (R5), proposed or not. */
  meeting: GroupReport[];
  proposed: number[];
  commented: number[];
  /** Groups the judge matched to an open proposal, so they commented there instead (AC2). */
  matched: { group: string; issue: number }[];
  /** Findings compact reads showed dismissed with no reason, held back from groups (#244, #439). */
  heldBack: number;
  /** PRs read in part or not at all for STUCK_AFTER sweeps running, with why (#244). */
  stuck: { pr: number; why: string }[];
  /** Groups held in the ledger: the proposal cap is reached (AC1), or they match a closed proposal with too few findings since (AC2). */
  queued: { group: string; why: 'capped' | 'closed' }[];
  /** Dry run: the issues and comments it would post. */
  would: string[];
}

export const ledgerFile = (cfg: Config) => join(findingsDir(cfg), 'ledger.json');
export const sweepsLog = (cfg: Config) => join(findingsDir(cfg), 'sweeps.jsonl');

const emptySummary = (): SweepSummary => ({
  state: 'ok', reason: null, seeding: false, prsRead: 0, prsFailed: [], exports: 0, exportsPartial: [], newFindings: 0,
  judged: 0, calls: 0, costUsd: 0, capped: false, waiting: 0, unjudgeable: 0, garbled: 0, heldBack: 0, meeting: [], proposed: [], commented: [], matched: [], stuck: [], queued: [], would: [],
});

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * One findings sweep, writing nothing when `cfg.dryRun` and making at most `cfg.sweepMaxCalls`
 * LLM calls. Every gh and git command passes the runtime guardrails (R7). Never throws: any
 * failure is the summary's `error` state.
 */
export async function runSweep(cfg: Config, deps: SweepDeps, opts: SweepOptions): Promise<SweepSummary> {
  try {
    return await new Sweep(cfg, { ...deps, exec: guarded(deps.exec) }, opts).run();
  } catch (e) {
    const s = { ...emptySummary(), state: 'error' as const, reason: redact(message(e), machinePaths(cfg)) };
    deps.print(`findings sweep failed: ${s.reason}\n`);
    return s;
  }
}

/** Ends the sweep with state `error`. */
class SweepStop extends Error {}

interface OwnerPr {
  number: number;
  url: string;
  title: string;
  body?: string;
  headRefName: string;
  headRefOid: string;
  state: string;
  updatedAt: string;
  author?: { login?: string };
}

const MAX_EXPORT_BYTES = 5 * 1024 * 1024;

/** Sweeps running a PR read must fail, or be read only in part, before it is reported as stuck (#244). */
export const STUCK_AFTER = 3;

/** An owner `rule-proposal` issue as the sweep reads it, open or closed. */
interface ProposalIssue {
  number: number;
  title: string;
  body: string;
  state: string;
  stateReason: string;
  closedAt: string | null;
}

/**
 * The sweep's own fields on a ledger group (AC1, AC2), beside ledger.ts's: optional, so an older
 * ledger reads as before, and kept in the same file.
 */
interface GateGroup extends Group {
  /**
   * Held in the ledger instead of opened, and since when: at the cap, waiting on a closed match, or
   * a follow-up of its own closed proposal that is due (set before it is tried, so a failed try is
   * tried again next sweep). Cleared once it opens or comments.
   */
  queued?: { why: 'capped' | 'closed' | 'follow-up'; at: string } | null;
  /** The last match answer, and a hash of everything it was asked (the proposals, the mistake, the findings shown): asked again when any of it changes. */
  match?: { key: string; issue: number } | null;
  /** Garbled match answers to one set of inputs (`key`): at MAX_ATTEMPTS it waits for them to change, never opened without a decision. */
  matchAttempts?: { key: string; n: number } | null;
  /** The issue `draft` was posted as (null: drafted, not posted yet), so a follow-up of that proposal is drafted afresh. */
  draftPosted?: number | null;
  /** A hash of the draft question `draftAttempts` counts against: a changed question (more findings, a new name) starts afresh. */
  draftKey?: string | null;
}

/** A short hash of a judge question, for what the ledger keeps per question. */
const questionKey = (c: JudgeCall) => createHash('sha256').update(c.prompt).digest('hex').slice(0, 32);

/** A finding reviewed after `t` (ISO): one that "arrived since" a proposal was closed. */
const after = (t: string | null) => {
  const ms = t === null ? NaN : Date.parse(t);
  return (f: LedgerFinding) => Number.isFinite(ms) && f.reviewedAt !== null && Date.parse(f.reviewedAt) > ms;
};

/** The proposal open now that follows up closed proposal `n`, if any: one follow-up per closed proposal (AC2). */
const followUpOf = (list: readonly ProposalIssue[], n: number) => list.find((i) => i.state === 'OPEN' && i.body.includes(followsMarker(n))) ?? null;

/** A local export's file name as a post shows it: letters, digits, `.`, `_` and `-` only, the rest as `_`, at most 80. */
export const safeName = (name: string) => name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) || '_';

/** The mistake a proposal body names, for the match prompt. */
const bodyMistake = (body: string) => oneLine(/^\*\*The shared mistake:\*\* (.*)$/m.exec(body)?.[1] ?? '').slice(0, 300);

class Sweep {
  private log: RunLog;
  private shell: Shell;
  private ledger: Ledger = emptyLedger('');
  /** The ledger as loaded or last saved, so an unchanged one isn't rewritten. */
  private saved = '';
  private fresh = false;
  private deadline: number;
  private files = 0;
  private llm: string | null | undefined;
  private owner: boolean | undefined;
  private proposals: ProposalIssue[] | null | undefined;
  private s = emptySummary();

  constructor(private cfg: Config, private deps: SweepDeps, private opts: SweepOptions) {
    this.log = new RunLog(cfg.dryRun ? null : sweepsLog(cfg), deps.clock, deps.print, machinePaths(cfg));
    this.shell = new Shell(cfg, deps.exec, deps.clock, () => this.log, deps.env);
    this.deadline = deps.clock.now() + cfg.sweepBudgetMs;
  }

  async run(): Promise<SweepSummary> {
    this.log.event('findings-sweep', { dryRun: this.cfg.dryRun, seedThrough: this.opts.seedThrough, maxCalls: this.cfg.sweepMaxCalls });
    let loaded = false;
    try {
      this.load();
      loaded = true;
      this.s.seeding = this.fresh || this.opts.seedThrough !== null;
      await this.readPrs();
      this.readExports();
      this.seed();
      // Groups already at the threshold go first, so a judging backlog can't use up the call cap
      // before they are drafted; judging gets what's left, then groups it completed get their turn.
      if (!this.s.seeding) await this.propose();
      await this.judge();
      if (!this.s.seeding) await this.propose();
    } catch (e) {
      this.fail(e);
    }
    // Whatever was read completely, judged or posted before a stop is kept.
    try {
      if (loaded) this.save();
    } catch (e) {
      this.fail(e);
    }
    return this.end();
  }

  private fail(e: unknown): void {
    if (this.s.state === 'error') return;
    this.s.state = 'error';
    this.s.reason = redact(message(e), machinePaths(this.cfg));
  }

  // ----- ledger -----

  private load(): void {
    const file = ledgerFile(this.cfg);
    if (!existsSync(file)) {
      this.fresh = true;
      this.ledger = emptyLedger(iso(this.deps.clock.now()));
      this.log.event('findings-seeding', { cutoff: this.ledger.seedCutoff, why: 'no ledger yet: everything reviewed until now is history, and nothing is proposed' });
      return;
    }
    const damaged = (why: string) => new SweepStop(`the findings ledger is damaged (${why}); it is never reset: move ${file} aside to reseed`);
    if (lstatSync(file).isSymbolicLink()) throw damaged('a symlink');
    this.saved = readFileSync(file, 'utf8');
    const l = parseLedger(this.saved);
    if (!l) throw damaged('unreadable');
    this.ledger = l;
  }

  private save(): void {
    if (this.cfg.dryRun) return;
    const text = JSON.stringify(this.ledger, null, 1) + '\n';
    if (text === this.saved) return;
    const file = ledgerFile(this.cfg);
    privateDir(findingsDir(this.cfg));
    writeFileSync(`${file}.tmp`, text, PRIVATE_FILE);
    renameSync(`${file}.tmp`, file);
    this.saved = text;
  }

  // ----- reading (R1, R2, R4) -----

  /** Every owner PR that is open, never fully read, or changed since its last full read. */
  private async readPrs(): Promise<void> {
    const { cfg } = this;
    const res = await this.shell.gh(['pr', 'list', '--repo', cfg.slug, '--author', cfg.owner, '--state', 'all', '--limit', String(cfg.prListLimit),
      '--json', 'number,url,title,body,headRefName,headRefOid,state,updatedAt,author']);
    if (res.code !== 0) throw new SweepStop(`listing the owner's PRs failed (gh exit ${res.code}${res.timedOut ? ', timed out' : ''})`);
    let list: OwnerPr[];
    try {
      list = JSON.parse(res.stdout) as OwnerPr[];
    } catch {
      throw new SweepStop('gh pr list printed unreadable JSON');
    }
    if (list.length >= cfg.prListLimit) this.log.event('findings-pr-list-full', { limit: cfg.prListLimit, why: 'older PRs may be left out' });
    // R1: the search already filters by author; this is the trust boundary, so check it again.
    const mine = list.filter((p) => sameLogin(p.author?.login, cfg.owner)).sort((a, b) => a.number - b.number);
    if (mine.length !== list.length) this.log.event('findings-ignored', { prs: list.filter((p) => !mine.includes(p)).map((p) => p.number), why: 'not opened by the owner' });
    for (const pr of mine) {
      const known = this.ledger.prs[pr.number];
      // A settled closed PR is read again once a day: Qodo can change it without GitHub's updatedAt (PR #99 28c34d3f).
      const recent = !!known?.lastReadAt && this.deps.clock.now() - Date.parse(known.lastReadAt) < cfg.prRereadMs;
      if (known && known.readAt === pr.updatedAt && pr.state !== 'OPEN' && recent) continue;
      if (this.late('PR reads')) return;
      let read = classifyPrRead(await this.shell.qodo(['read', 'pr-review-session', 'findings', '--pr-url', pr.url, '--extended', '--json']), pr.headRefOid);
      // #244: too big for one extended call, its findings still come in through the compact read, which never settles it.
      if (read.kind === 'failed' && read.truncated) {
        const compact = classifyCompactRead(await this.shell.qodo(['read', 'pr-review-session', 'findings', '--pr-url', pr.url, '--json']));
        read = compact.kind === 'complete' ? compact : { kind: 'failed', why: `${read.why}; ${compact.why}` };
      }
      const rec: LedgerPr = { readAt: null, lastReviewAt: null, ...known, number: pr.number, head: pr.headRefName, tickets: prTickets(pr) };
      this.ledger.prs[pr.number] = rec;
      this.stuck(rec, read.kind === 'failed' ? read.why : read.compact ? `findings read truncated: ${COMPACT_UNFINISHED}` : null);
      if (read.kind === 'failed') {
        // R4: nothing from this read is kept, and the PR stays unread until a later sweep reads it whole.
        this.s.prsFailed.push(pr.number);
        this.log.event('findings-read-failed', { pr: pr.number, why: read.why, retry: 'next sweep' });
        continue;
      }
      const held: string[] = [];
      const added = ingest(this.ledger, `pr:${pr.number}`, read.findings, prReviewedAt(read.runs, rec.lastReadAt), { compact: !!read.compact, held });
      this.s.heldBack += held.length;
      rec.lastReadAt = iso(this.deps.clock.now());
      this.s.prsRead++;
      this.s.newFindings += added.length;
      rec.lastReviewAt = read.lastReviewAt ?? rec.lastReviewAt;
      // R4: read again until a real review covers the head and its findings hold still: findings
      // land after a run completes, and neither they nor a later round need change updatedAt.
      const waiting = unsettled(read, rec.settleKey, this.deps.clock.now(), cfg.settleMs);
      rec.settleKey = read.settleKey;
      if (!waiting) rec.readAt = pr.updatedAt;
      this.log.event('findings-read', {
        pr: pr.number, findings: read.findings.length, new: added.length,
        ...(held.length ? { heldBack: held.length, why: 'dismissed with no reason in a compact read: left out of groups until an extended read says why' } : {}),
        ...(waiting ? { unfinished: waiting, retry: 'next sweep' } : {}),
      });
    }
  }

  /**
   * A PR read that failed or was read only in part (`why`), or whole (null), this sweep (#244).
   * Logged once when the same reason has held for STUCK_AFTER sweeps running, and in every
   * summary after, rather than only counted among the failed reads.
   */
  private stuck(rec: LedgerPr, why: string | null): void {
    if (why === null) {
      if (rec.stuck) rec.stuck = null;
      return;
    }
    rec.stuck = rec.stuck?.why === why ? { ...rec.stuck, sweeps: rec.stuck.sweeps + 1 } : { why, since: iso(this.deps.clock.now()), sweeps: 1 };
    if (rec.stuck.sweeps === STUCK_AFTER) this.log.event('findings-read-stuck', { pr: rec.number, why, since: rec.stuck.since, sweeps: rec.stuck.sweeps });
  }

  /** Local `qodo review --json` exports under the evidence folder (R1), skipping unchanged complete ones. */
  private readExports(): void {
    const root = this.cfg.evidenceDir;
    if (!existsSync(root) || lstatSync(root).isSymbolicLink()) return;
    for (const { path, size, mtimeMs } of walk(root, 2)) {
      if (this.late('local exports')) break;
      const rel = relative(root, path).split(sep).join('/');
      const known = this.ledger.files[rel];
      if (known?.done && known.size === size && known.mtimeMs === mtimeMs) continue;
      const exp = size > MAX_EXPORT_BYTES ? { kind: 'partial' as const, why: 'over 5 MiB' } : parseLocalExport(readFileSync(path, 'utf8'), namedLikeExport(rel));
      if (exp.kind === 'other') continue;
      if (exp.kind === 'partial') {
        this.ledger.files[rel] = { size, mtimeMs, done: false };
        this.s.exportsPartial.push(rel);
        continue;
      }
      let added: string[];
      try {
        added = ingest(this.ledger, `file:${rel}`, exp.findings, () => exp.reviewedAt);
      } catch (e) {
        // One export that can't be taken is that export's problem, partial with its reason, not the sweep's (#439).
        this.ledger.files[rel] = { size, mtimeMs, done: false };
        this.s.exportsPartial.push(rel);
        this.log.event('findings-export-failed', { file: rel, why: message(e), retry: 'next sweep' });
        continue;
      }
      // Done only once it is ingested: if that throws, the saved ledger still reads it again next sweep (#321).
      this.ledger.files[rel] = { size, mtimeMs, done: true };
      this.s.exports++;
      this.s.newFindings += added.length;
      this.log.event('findings-export', { file: rel, findings: exp.findings.length, new: added.length });
    }
    // R4: these are re-read every sweep and never count until they're complete.
    if (this.s.exportsPartial.length) this.log.event('findings-export-partial', { files: this.s.exportsPartial, retry: 'next sweep' });
  }

  /** `--seed-through <PR>`: history is everything reviewed up to that PR's latest review (R9). */
  private seed(): void {
    const n = this.opts.seedThrough;
    if (n === null) return;
    const cutoff = this.ledger.prs[n]?.lastReviewAt;
    if (!cutoff) throw new SweepStop(`--seed-through ${n}: the ledger has no completed review of PR #${n} by the owner`);
    this.ledger.seedCutoff = cutoff;
    let history = 0;
    for (const f of Object.values(this.ledger.findings)) {
      f.seed = isHistory(this.ledger, f.reviewedAt);
      if (f.seed) history++;
    }
    this.log.event('findings-seed', { through: n, cutoff, history, new: Object.keys(this.ledger.findings).length - history });
  }

  // ----- judging (R4, R5, R10) -----

  private async judge(): Promise<void> {
    const queue = unjudged(this.ledger);
    // R3: nothing to judge, no LLM call.
    if (!queue.length || !(await this.llmReady())) return;
    while (queue.length) {
      if (this.capped('judge', queue.length) || this.late('judging')) break;
      const head = queue[0]!;
      // A finding that garbled an answer before goes alone, so it can't spoil a batch again.
      const batch = head.judgeAttempts > 0 ? [head] : takeWhile(queue, (f) => f.judgeAttempts === 0, this.cfg.judgeBatch);
      queue.splice(0, batch.length);
      const groups = this.catalogue();
      const ids = batch.map((f) => f.id);
      const placements = await this.ask('group', groupCall(groups, batch), (a) => parseGroupAnswer(a, ids, new Set(groups.map((g) => g.group))), { findings: ids });
      if (placements === 'infra') break;
      if (!placements) {
        // R4: no decision. The batch waits for a later sweep, one finding at a time.
        for (const f of batch) {
          f.judgeAttempts++;
          f.unjudgeable = f.judgeAttempts >= MAX_ATTEMPTS;
        }
        continue;
      }
      const made = new Map<string, string>();
      for (const p of placements) {
        const f = this.ledger.findings[p.finding]!;
        if ('group' in p) {
          f.group = p.group;
          // A broader name, once the group has a second kind of instance. A drafted group keeps its draft.
          const g = this.ledger.groups[p.group]!;
          if (p.rename && p.rename !== g.mistake) {
            this.log.event('findings-renamed', { group: g.id, from: g.mistake, to: p.rename });
            g.mistake = p.rename;
            // An unposted draft was written for the narrower group: draft again (PR #99 37c1c34b).
            if (g.issue === null) {
              g.draft = null;
              g.draftAttempts = 0;
            }
          }
          continue;
        }
        let id = made.get(p.label);
        if (!id) {
          id = groupId(this.ledger, f.id);
          made.set(p.label, id);
          this.ledger.groups[id] = { id, mistake: p.mistake, issue: null, reported: [], draft: null, draftAttempts: 0 };
        }
        f.group = id;
      }
      this.s.judged += batch.length;
      this.log.event('findings-judged', { placed: placements.map((p) => [p.finding.slice(0, 8), 'group' in p ? p.group : `new ${made.get(p.label)}`]) });
    }
  }

  /**
   * What the judge sees of each group, in creation order: its mistake, a few member titles and
   * its first description.
   */
  private catalogue(): CatalogueGroup[] {
    const members = membersByGroup(this.ledger);
    return Object.values(this.ledger.groups).map((g) => {
      const fs = members.get(g.id) ?? [];
      return { group: g.id, mistake: g.mistake, examples: fs.slice(0, 3).map((f) => f.title), ...(fs[0] ? { example: fs[0].description.slice(0, 300) } : {}) };
    });
  }

  // ----- proposals (R5, R6, R7) -----

  /** The score a group, or every group on one issue, would carry now (AC3). */
  private score(members: LedgerFinding[], sources: number): Score {
    return proposalScore(members, sources, this.deps.clock.now(), this.cfg.scoreHalfLifeDays);
  }

  private async propose(): Promise<void> {
    const src = sources(this.ledger);
    const states = groupStates(this.ledger, src);
    const due: { st: GroupState; follows?: Reproposal }[] = [];
    // Sightings of filed proposals first: they're never capped. A group held back last sweep is due again,
    // and one whose own proposal was closed may be due a follow-up.
    for (const st of states) {
      const g = st.group as GateGroup;
      if (g.issue === null) continue;
      const reported = new Set(g.reported);
      const fresh = st.members.filter((f) => !reported.has(f.id));
      if (!fresh.length && !g.queued) continue;
      if (this.late('proposals')) return;
      const follows = await this.comment(st, fresh, src);
      if (follows) due.push({ st, follows });
    }
    // Then new proposals and follow-ups together, highest score first, so a slot under the cap goes to the strongest (AC1, AC3).
    for (const st of states) if (st.group.issue === null && st.meets && st.live) due.push({ st });
    const ranked = due.map((d) => ({ ...d, score: this.score(d.st.members, d.st.sources.length).score }))
      .sort((a, b) => b.score - a.score || (a.st.group.id < b.st.group.id ? -1 : 1));
    for (const { st, follows } of ranked) {
      if (this.late('proposals')) return;
      await this.open(st, src, follows);
    }
  }

  /** Holds a group in the ledger (AC1, AC2); the summary and the log say why. */
  private queue(g: GateGroup, why: 'capped' | 'closed', data: Record<string, unknown>): void {
    if (g.queued?.why !== why) g.queued = { why, at: iso(this.deps.clock.now()) };
    // propose() runs twice a sweep: one entry and one log line each.
    if (this.s.queued.some((q) => q.group === g.id && q.why === why)) return;
    this.s.queued.push({ group: g.id, why });
    this.log.event('findings-proposal', { proposal: why === 'capped' ? 'capped' : 'waiting', group: g.id, ...data, retry: 'next sweep' });
  }

  /**
   * Opens a proposal for a group at the threshold, or doesn't: an issue a lost write left behind
   * is adopted; a mistake the judge matches to an open proposal comments there; one matching a
   * closed proposal waits for `reproposeAfter` findings since it closed, and then follows it up,
   * once: a second group finding the same closed proposal comments on the first's follow-up; at the
   * cap it waits in the ledger. `own` is set when the group's own proposal was closed and enough
   * findings followed.
   */
  private async open(st: GroupState, src: Sources, own?: Reproposal): Promise<void> {
    const g = st.group as GateGroup;
    const list = await this.proposalList();
    if (!list) return;
    // A follow-up adopts only an open issue with the marker: the closed one is what it follows up.
    const existing = this.markerIssue(list, g.id, !!own);
    if (existing) {
      // An earlier sweep opened it and lost the ledger write: adopt it rather than open a second.
      // Only what its body lists counts as reported; anything newer goes out as a comment (PR #99 87b8de13).
      const listed = postedIds([existing.body]);
      this.moveTo(g, existing.number, st.members.filter((f) => listed.has(f.id)));
      // Its body was posted from this group's draft, so a follow-up of it drafts afresh.
      g.draftPosted = existing.number;
      this.log.event('findings-adopted', { group: g.id, issue: existing.number, listed: [...listed] });
      return;
    }
    // AC2: one proposal per mistake, a follow-up included. A garbled or missing answer decides nothing: no issue, no comment.
    const m = await this.match(st, list);
    if (m === undefined) return;
    const hit = list.find((i) => i.number === m);
    if (hit?.state === 'OPEN') return this.matched(st, src, hit.number);
    // The closed proposal this follows up: the one the judge matched, else the group's own.
    let follows = own;
    if (hit && hit.number !== own?.issue) {
      const since = st.members.filter(after(hit.closedAt)).length;
      if (since < this.cfg.reproposeAfter) {
        this.queue(g, 'closed', { issue: hit.number, since, needs: this.cfg.reproposeAfter });
        return;
      }
      follows = { issue: hit.number, closedAt: hit.closedAt ?? '', stateReason: hit.stateReason, since, after: this.cfg.reproposeAfter };
    }
    // One follow-up per closed proposal: another group of that mistake may have opened it already.
    const sibling = follows ? followUpOf(list, follows.issue) : null;
    if (sibling) return this.matched(st, src, sibling.number);
    // AC1: no new issue while `proposalCap` are open; the group waits in the ledger, its draft unspent.
    const open = list.filter((i) => i.state === 'OPEN').length;
    if (open >= this.cfg.proposalCap) {
      this.queue(g, 'capped', { open, cap: this.cfg.proposalCap, score: this.score(st.members, st.sources.length).score });
      return;
    }
    // AC4: a draft from before enforce-as-code-first is drafted again, so every new proposal says first whether a check can catch it.
    // A follow-up is drafted afresh too, unless this one was drafted since: re-filing the closed proposal's draft would show the human what they turned down.
    const refile = !!follows && isEnforced(g.draft) && g.draftPosted !== null;
    if (!isEnforced(g.draft) || refile) {
      const before = follows ? { issue: follows.issue, title: list.find((i) => i.number === follows.issue)?.title ?? '', since: follows.since } : undefined;
      g.draft = null;
      const call = draftCall(g.mistake, st.members.map((f) => ({ ...findingText(f), source: src.label(src.of(f)).text })), before);
      // Garbled drafts count per question: more findings, a broader name or a follow-up start afresh.
      const key = questionKey(call);
      if (g.draftKey !== key) {
        g.draftKey = key;
        g.draftAttempts = 0;
      }
      if (g.draftAttempts >= MAX_ATTEMPTS || this.capped('draft', 1) || this.late('drafting') || !(await this.llmReady())) return;
      const draft = await this.ask('draft', call, parseDraft, { group: g.id });
      if (draft === 'infra') return;
      if (!draft) {
        g.draftAttempts++;
        return;
      }
      g.draft = draft;
      g.draftPosted = null;
      // The draft may have used up the budget: rule search and posting wait for the next sweep (PR #99 a53a285e).
      if (this.late('proposals')) return;
    }
    const draft = g.draft;
    if (!isEnforced(draft)) return;
    const rules = await this.ruleSearch(g.id, ruleQuery(draft));
    if (rules === null) return;
    // The title gets the body's redaction too (PR #99 53ee33c4).
    const title = scrubPaths(redact(proposalTitle(draft), machinePaths(this.cfg)));
    const score = this.score(st.members, st.sources.length);
    const body = proposalBody({
      group: g.id, draft, findings: st.members.map((f) => this.cite(f, src)), sources: st.sources.length, rules,
      score, nowMs: this.deps.clock.now(), halfLifeDays: this.cfg.scoreHalfLifeDays, ...(follows ? { reopens: follows } : {}),
    });
    const res = await this.post(`open "${title}" for ${g.id} (${st.members.length} findings from ${st.sources.length} sources, score ${score.score}): ${draft.mistake}`,
      `proposal-${g.id}.md`, body, (file) => ['issue', 'create', '--repo', this.cfg.slug, '--title', title, '--body-file', file, '--label', LABELS.proposal]);
    if (!res) return;
    const n = /\/issues\/(\d+)/.exec(res.stdout)?.[1];
    if (!n) {
      this.log.event('findings-post-failed', { group: g.id, action: 'issue create', why: 'no issue URL', retry: 'next sweep' });
      return;
    }
    // Counted at once, so the cap holds within this sweep too, and a sibling finds this follow-up.
    list.push({ number: Number(n), title, body, state: 'OPEN', stateReason: '', closedAt: null });
    g.match = null;
    g.draftPosted = Number(n);
    this.moveTo(g, Number(n), st.members);
    this.s.proposed.push(g.issue!);
    this.log.event('findings-proposed', { group: g.id, issue: g.issue, findings: g.reported, sources: st.sources.length, score: score.score, ...(follows ? { follows: follows.issue } : {}) });
  }

  /** The group joins open proposal `issue` (AC2): its findings go there as a comment, not a new issue. */
  private async matched(st: GroupState, src: Sources, issue: number): Promise<void> {
    const g = st.group as GateGroup;
    // None of its findings is on this issue yet, whatever it reported on its own (now closed) one
    // (Qodo PR #391 54460034); a comment an earlier sweep posted here is found by its marker.
    this.moveTo(g, issue, []);
    this.s.matched.push({ group: g.id, issue });
    this.log.event('findings-proposal', { proposal: 'matched', group: g.id, issue });
    await this.comment(st, st.members, src, g.mistake);
  }

  /**
   * The group's findings now go to `issue`, which already lists `there`. `reported` is what the
   * group's current issue lists, so a move starts it afresh: ids reported on another issue are not
   * on this one. Every move (a new issue, an adopted one, a match) goes through here.
   */
  private moveTo(g: GateGroup, issue: number, there: LedgerFinding[]): void {
    g.issue = issue;
    g.reported = there.map((f) => f.id);
    g.queued = null;
    this.save();
  }

  /**
   * The filed proposal this group's mistake repeats (AC2): its number, 0 for none, or undefined
   * when there is no decision yet (garbled, capped, out of time, no LLM). The answer is kept with a
   * hash of the whole question (the proposals and their states, the mistake, the findings shown),
   * so it is asked again whenever any of that changes, and garbled answers count per question.
   */
  private async match(st: GroupState, list: ProposalIssue[]): Promise<number | undefined> {
    const g = st.group as GateGroup;
    const candidates: ProposalCandidate[] = list.map((i) => ({
      issue: i.number, state: i.state === 'OPEN' ? 'open' : 'closed', title: oneLine(i.title).slice(0, 120), mistake: bodyMistake(i.body),
    }));
    if (!candidates.length) return 0;
    const call = matchCall(g.mistake, st.members.map(findingText), candidates);
    const key = questionKey(call);
    if (g.match?.key === key) return g.match.issue;
    const tries = g.matchAttempts?.key === key ? g.matchAttempts.n : 0;
    if (tries >= MAX_ATTEMPTS || this.capped('match', 1) || this.late('matching') || !(await this.llmReady())) return undefined;
    const m = await this.ask('match', call, (a) => parseMatch(a, candidates), { group: g.id });
    if (m === 'infra') return undefined;
    if (m === null) {
      g.matchAttempts = { key, n: tries + 1 };
      return undefined;
    }
    g.match = { key, issue: m };
    g.matchAttempts = null;
    this.log.event('findings-match', { group: g.id, issue: m, candidates: candidates.length });
    return m;
  }

  /**
   * Posts the group's unreported findings on its issue. `matched` (the group's own mistake) says
   * the judge matched it to this proposal (AC2). On a closed proposal nothing is posted; once
   * `reproposeAfter` findings arrived after it closed, the follow-up it is due is returned for
   * propose() to rank and open (AC2), and kept due in the ledger until it opens.
   */
  private async comment(st: GroupState, unreported: LedgerFinding[], src: Sources, matched?: string): Promise<Reproposal | null> {
    const g = st.group as GateGroup;
    const issue = g.issue!;
    const info = await this.issueInfo(issue);
    if (info === undefined) return null;
    const open = info.state === 'OPEN';
    // Findings an earlier comment already listed (its ledger save was lost) are reported, not posted again.
    const already = open ? await this.commentedIds(issue) : new Set<string>();
    if (already === null) return null;
    const posted = unreported.filter((f) => already.has(f.id));
    if (posted.length) {
      g.reported.push(...posted.map((f) => f.id).filter((id) => !g.reported.includes(id)));
      this.save();
      this.log.event('findings-already-posted', { group: g.id, issue, findings: posted.map((f) => f.id) });
    }
    const fresh = unreported.filter((f) => !already.has(f.id));
    if (!open) {
      if (fresh.length) {
        // The human closed it (rejected, or done with): the sightings stay in the ledger and the log, unposted.
        g.reported.push(...fresh.map((f) => f.id).filter((id) => !g.reported.includes(id)));
        this.save();
        this.log.event('findings-closed', { group: g.id, issue, findings: fresh.map((f) => f.id), why: 'the proposal is closed; not commenting' });
      }
      const since = st.members.filter(after(info.closedAt)).length;
      if (since < this.cfg.reproposeAfter) {
        if (g.queued) g.queued = null;
        return null;
      }
      // Due before it is tried: these findings are now reported, so only this keeps a failed try coming back.
      if (!g.queued) {
        g.queued = { why: 'follow-up', at: iso(this.deps.clock.now()) };
        this.save();
      }
      return { issue, closedAt: info.closedAt ?? '', stateReason: info.stateReason, since, after: this.cfg.reproposeAfter };
    }
    if (!fresh.length) return null;
    // Every group on this issue counts toward its totals and score.
    const on = groupStates(this.ledger, src).filter((x) => x.group.issue === issue);
    const all = new Map(on.flatMap((x) => x.members).map((f) => [f.id, f]));
    const srcs = new Set(on.flatMap((x) => x.sources));
    const body = proposalComment({
      findings: fresh.map((f) => this.cite(f, src)), total: all.size, sources: srcs.size, score: this.score([...all.values()], srcs.size), ...(matched ? { matched } : {}),
    });
    const res = await this.post(`comment on #${issue} (${g.id}): ${fresh.length} more finding(s)${matched ? ' (matched)' : ''}`, `comment-${issue}.md`, body,
      (file) => ['issue', 'comment', String(issue), '--repo', this.cfg.slug, '--body-file', file]);
    if (!res) return null;
    this.posted(g, fresh);
    if (!this.s.commented.includes(issue)) this.s.commented.push(issue);
    this.log.event('findings-commented', { group: g.id, issue, findings: fresh.map((f) => f.id) });
    return null;
  }

  /**
   * Posts one body under the owner's login (dry run: records what it would do). The result, or
   * null when nothing was posted; a failure is logged and retried next sweep.
   */
  private async post(would: string, name: string, body: string, args: (file: string) => string[]): Promise<ExecResult | null> {
    if (this.cfg.dryRun) {
      this.s.would.push(would);
      this.log.event('would', { action: would });
      return null;
    }
    if (!(await this.ownerLogin())) return null;
    const res = await this.shell.gh(args(this.writePost(name, body)));
    if (res.code === 0) return res;
    this.log.event('findings-post-failed', { action: name, exit: res.code, retry: 'next sweep' });
    return null;
  }

  /** The group's issue now lists these findings too; saved at once, so a crash can't post them twice. */
  private posted(g: GroupState['group'], fs: LedgerFinding[]): void {
    g.reported.push(...fs.map((f) => f.id).filter((id) => !g.reported.includes(id)));
    this.save();
  }

  /** How a finding is cited in a post: its PR, or the local review of its ticket (R6, R8: no local paths). */
  private cite(f: LedgerFinding, src: Sources): ProposalFinding {
    const gh = `https://github.com/${this.cfg.slug}`;
    const pr = f.origins.find((o) => o.startsWith('pr:'));
    let where: string;
    if (pr) {
      const n = pr.slice(3);
      where = `[PR #${n}](${gh}/pull/${n})`;
    } else {
      const label = src.label(src.of(f));
      const of = label.ticket !== null ? ` of [#${label.ticket}](${gh}/issues/${label.ticket})` : label.pr !== null ? ` of [PR #${label.pr}](${gh}/pull/${label.pr})` : '';
      // A file name can hold backticks, pipes, newlines and @mentions: only a safe spelling of it is posted (#386).
      where = `local review${of} (\`${safeName(basename(f.origins[0]!.replace(/^file:/, '')))}\`)`;
    }
    // Qodo's text is scrubbed before proposal.ts escapes it, since a table cell doubles a share's or drive's
    // backslashes; the post's own scrub stays for the rest (#111, #439). `file` is repo-relative or null.
    const clean = (s: string) => scrubPaths(redact(s, machinePaths(this.cfg)));
    const t = findingText(f);
    return { ...t, title: clean(t.title), description: clean(t.description), category: clean(t.category), where };
  }

  /** Qodo's semantic rule search for the draft (R6); null when it failed, so the proposal waits. */
  private async ruleSearch(group: string, query: string): Promise<QodoRule[] | null> {
    const res = await this.shell.qodo(['read', 'rules', 'search', '--query', query, '--top-k', '3', '--scopes', `/${this.cfg.slug.toLowerCase()}/`, '--json']);
    const rules = res.code === 0 ? (firstJson(res.stdout) as { rules?: unknown } | null)?.rules : undefined;
    const ok = Array.isArray(rules) && rules.every((r) => r && typeof r === 'object' && typeof (r as QodoRule).name === 'string' && typeof (r as QodoRule).content === 'string');
    if (!ok) {
      this.log.event('findings-rule-search-failed', { group, exit: res.code, retry: 'next sweep' });
      return null;
    }
    return (rules as QodoRule[]).slice(0, 3);
  }

  /** The owner's `rule-proposal` issues, open or closed, read once per sweep; null if unreadable. */
  private async proposalList(): Promise<ProposalIssue[] | null> {
    if (this.proposals === undefined) {
      const res = await this.shell.gh(proposalListArgs(this.cfg, 'all'));
      const list = res.code === 0 ? ownerProposals(res.stdout, this.cfg.owner) : null;
      // A full list may miss a group's own issue, which would then be opened again: no proposal work this sweep (#332).
      this.proposals = Array.isArray(list) ? list : null;
      if (list === 'full') this.log.event('findings-post-failed', { action: 'list proposals', why: `the list reached its ${PROPOSAL_LIST_LIMIT} limit and may be cut off`, retry: 'next sweep' });
      else if (!list) this.log.event('findings-post-failed', { action: 'list proposals', exit: res.code, retry: 'next sweep' });
    }
    return this.proposals ?? null;
  }

  /**
   * The proposal whose body ends with this group's marker, if any (only an open one when
   * `openOnly`). Only its last line counts, so a marker quoted in a finding can't be matched (PR #99 28f6b127).
   */
  private markerIssue(list: ProposalIssue[], group: string, openOnly: boolean): ProposalIssue | null {
    return list.find((i) => (!openOnly || i.state === 'OPEN') && i.body.trimEnd().split('\n').at(-1) === proposalMarker(group)) ?? null;
  }

  /**
   * Finding ids the owner's own comments on the issue already list (their hidden markers), every
   * page of them; null if unreadable. Anyone can comment on a public issue, so only the owner's count.
   */
  private async commentedIds(n: number): Promise<Set<string> | null> {
    const res = await this.shell.gh(['api', '--paginate', `repos/${this.cfg.slug}/issues/${n}/comments`,
      '--jq', `.[] | select((.user.login | ascii_downcase) == "${this.cfg.owner.toLowerCase()}") | .body`]);
    if (res.code === 0) return postedIds([res.stdout]);
    this.log.event('findings-post-failed', { action: `read #${n} comments`, exit: res.code, retry: 'next sweep' });
    return null;
  }

  /** A proposal's state: undefined if that can't be read (no comment this sweep). */
  private async issueInfo(n: number): Promise<ProposalIssue | undefined> {
    const list = await this.proposalList();
    return list?.find((i) => i.number === n);
  }

  /** Posts go out under the owner's login only, so a proposal passes the runner's own ticket checks. */
  private async ownerLogin(): Promise<boolean> {
    if (this.owner === undefined) {
      const res = await this.shell.gh(['api', 'user', '--jq', '.login']);
      this.owner = res.code === 0 && sameLogin(res.stdout.trim(), this.cfg.owner);
      if (!this.owner) this.log.event('findings-post-skipped', { why: `gh is not logged in as @${this.cfg.owner}`, retry: 'next sweep' });
    }
    return this.owner;
  }

  // ----- the LLM (R4, R10) -----

  /** The cap on LLM calls: true (and logged once) when it's reached. */
  private capped(what: string, left: number): boolean {
    if (this.s.calls < this.cfg.sweepMaxCalls) return false;
    if (!this.s.capped) this.log.event('findings-cap', { maxCalls: this.cfg.sweepMaxCalls, stopped: what, left, retry: 'next sweep' });
    this.s.capped = true;
    return true;
  }

  private async llmReady(): Promise<boolean> {
    if (this.llm === undefined) {
      this.llm = !(await isExecutable(this.cfg.claude)) ? 'claude is not installed'
        : await credentialsExpired(this.cfg.credentials, this.deps.clock.now()) ? 'agent credentials expired' : null;
      if (this.llm) this.log.event('findings-judge-skipped', { why: this.llm, retry: 'next sweep' });
    }
    return this.llm === null;
  }

  /**
   * One judge decision: the parsed answer, `infra` when the call itself failed (stop LLM work for
   * this sweep, no attempt counted), or null for an answer that is no decision (R4). An answer that
   * fails a check is retried once at once, told which check (AC5); every failure is logged with it
   * and its answer kept under `findings/garbled/`, and none counts as a match or a non-match.
   */
  private async ask<T>(kind: string, call: JudgeCall, parse: (answer: unknown) => T | Garbled, ctx: Record<string, unknown>): Promise<T | 'infra' | null> {
    for (let attempt = 1; ; attempt++) {
      this.s.calls++;
      // From HOME: not the repo (no project CLAUDE.md in the prompt) and not a temp dir, which
      // agent-run code may write (factory/sandbox.ts), so nothing there can plant context for the judge.
      const out = readJudge(await this.shell.sh(this.cfg.claude, judgeArgs(call, this.cfg.judgeBudgetUsd), {
        cwd: this.cfg.home, timeoutMs: this.cfg.timeouts.judge, env: { ...this.shell.env, GH_TOKEN: '', GITHUB_TOKEN: '' }, input: call.prompt,
      }));
      this.s.costUsd += out.costUsd;
      this.log.event('findings-judge', { kind, attempt, ok: out.ok, ...(out.ok ? {} : { reason: out.reason }), costUsd: out.costUsd });
      if (!out.ok && out.infra) {
        // No more LLM calls this sweep, drafts included.
        this.llm = `a judge call failed (${out.reason})`;
        this.log.event('findings-judge-failed', { ...ctx, why: out.reason, retry: 'next sweep' });
        return 'infra';
      }
      const parsed = out.ok ? parse(out.answer) : new Garbled(out.reason);
      if (!(parsed instanceof Garbled)) return parsed;
      this.s.garbled++;
      this.keepGarbled(kind, attempt, parsed.why, out);
      const retry = attempt < 2 && !this.capped(`${kind} retry`, 1) && !this.late(`${kind} retry`);
      this.log.event('findings-judge-garbled', { ...ctx, kind, attempt, why: parsed.why, decided: 'nothing', retry: retry ? 'now' : 'next sweep' });
      if (!retry) return null;
      call = retryCall(call, parsed.why);
    }
  }

  /** A garbled answer, redacted and bounded, beside the ledger: the raw material for test fixtures (AC5). */
  private keepGarbled(kind: string, attempt: number, why: string, out: JudgeResult): void {
    if (this.cfg.dryRun) return;
    const dir = join(findingsDir(this.cfg), 'garbled');
    privateDir(dir);
    const raw = out.ok ? JSON.stringify(out.answer) ?? 'undefined' : null;
    const answer = raw === null ? null : raw.length > 8000 ? `${raw.slice(0, 8000)}…` : JSON.parse(raw) as unknown;
    const text = JSON.stringify({ kind, attempt, why, ...(out.ok ? { answer } : { failure: out.reason }), costUsd: out.costUsd }, null, 1);
    writeFileSync(join(dir, `${stamp(this.deps.clock.now())}-${String(++this.files).padStart(2, '0')}-${kind}-a${attempt}.json`),
      scrubPaths(redact(text, machinePaths(this.cfg))), PRIVATE_FILE);
  }

  private late(what: string): boolean {
    if (this.deps.clock.now() <= this.deadline) return false;
    this.log.event('findings-out-of-time', { stopped: what, budgetMin: this.cfg.sweepBudgetMs / 60_000, retry: 'next sweep' });
    return true;
  }

  // ----- end -----

  private end(): SweepSummary {
    this.s.waiting = unjudged(this.ledger).length;
    this.s.stuck = Object.values(this.ledger.prs).filter((p) => (p.stuck?.sweeps ?? 0) >= STUCK_AFTER).map((p) => ({ pr: p.number, why: p.stuck!.why }));
    this.s.unjudgeable = Object.values(this.ledger.findings).filter((f) => f.unjudgeable).length;
    const src = sources(this.ledger);
    this.s.meeting = groupStates(this.ledger, src).filter((st) => st.meets).map((st) => ({
      group: st.group.id, mistake: st.group.draft?.mistake ?? st.group.mistake, findings: st.members.length,
      sources: st.sources.map((x) => src.label(x).text), issue: st.group.issue,
    }));
    this.log.event('findings-end', { ...this.s, meeting: this.s.meeting.map((m) => `${m.group} ${m.findings}/${m.sources.length}${m.issue ? ` #${m.issue}` : ''}`) });
    return this.s;
  }

  /** Post bodies, redacted (R8), beside the ledger. */
  private writePost(name: string, text: string): string {
    const dir = join(findingsDir(this.cfg), 'posts');
    privateDir(dir);
    const file = join(dir, `${stamp(this.deps.clock.now())}-${String(++this.files).padStart(2, '0')}-${name}`);
    writeFileSync(file, scrubPaths(redact(text, machinePaths(this.cfg))), PRIVATE_FILE);
    return file;
  }
}

/** Proposals one list reads. A list this long may be cut off, so it is never taken as all of them (#332). */
export const PROPOSAL_LIST_LIMIT = 1000;

/** The read of the owner's proposals: every field the sweep and `factory proposals` use. */
const proposalListArgs = (cfg: Config, state: 'all' | 'open') =>
  ['issue', 'list', '--repo', cfg.slug, '--label', LABELS.proposal, '--state', state, '--limit', String(PROPOSAL_LIST_LIMIT), '--json', 'number,title,body,author,state,stateReason,closedAt'];

/** The owner's issues in a `gh issue list` answer; `full` when the list reached its limit (maybe cut off); null if it isn't one. */
function ownerProposals(stdout: string, owner: string): ProposalIssue[] | 'full' | null {
  let list: unknown;
  try {
    list = JSON.parse(stdout);
  } catch {
    return null;
  }
  if (!Array.isArray(list)) return null;
  if (list.length >= PROPOSAL_LIST_LIMIT) return 'full';
  return (list as { number?: unknown; title?: unknown; body?: unknown; author?: { login?: unknown }; state?: unknown; stateReason?: unknown; closedAt?: unknown }[])
    .filter((i) => i && Number.isInteger(i.number) && sameLogin(typeof i.author?.login === 'string' ? i.author.login : null, owner))
    .map((i) => ({
      number: i.number as number, title: typeof i.title === 'string' ? i.title : '', body: typeof i.body === 'string' ? i.body : '',
      state: typeof i.state === 'string' ? i.state : '', stateReason: typeof i.stateReason === 'string' ? i.stateReason : '',
      closedAt: typeof i.closedAt === 'string' ? i.closedAt : null,
    }));
}

/**
 * `factory proposals` (AC3): the open proposals ranked by score, as markdown, for the human to
 * triage. Read-only: one `gh issue list` and the ledger, which it never writes. A proposal's score
 * comes from the ledger's groups on it (all of them, when the judge matched several), else from
 * the score its body was filed with.
 */
export async function listProposals(cfg: Config, deps: SweepDeps): Promise<{ ok: true; text: string } | { ok: false; reason: string }> {
  const shell = new Shell(cfg, guarded(deps.exec), deps.clock, () => new RunLog(null, deps.clock, () => {}), deps.env);
  const res = await shell.gh(proposalListArgs(cfg, 'open'));
  const list = res.code === 0 ? ownerProposals(res.stdout, cfg.owner) : null;
  if (list === 'full') return { ok: false, reason: `the open rule proposals reached the list's ${PROPOSAL_LIST_LIMIT} limit, so a ranking would leave some out` };
  if (!list) return { ok: false, reason: `listing the rule proposals failed (gh exit ${res.code}${res.timedOut ? ', timed out' : ''})` };
  const ledger = readLedgerQuietly(cfg);
  const now = deps.clock.now();
  const src = ledger ? sources(ledger) : null;
  const states = ledger ? groupStates(ledger, src!) : [];
  const ranked: RankedProposal[] = list.map((i) => {
    const on = states.filter((st) => st.group.issue === i.number);
    const draft = on.map((st) => st.group.draft).find(isEnforced);
    const enforce = bodyEnforce(i.body) ?? (draft ? ENFORCE_NAMES[draft.enforce.kind] : null);
    if (on.length) {
      const members = new Map(on.flatMap((st) => st.members).map((f) => [f.id, f]));
      const srcs = new Set(on.flatMap((st) => st.sources));
      return { issue: i.number, title: i.title, score: proposalScore([...members.values()], srcs.size, now, cfg.scoreHalfLifeDays), scoreFrom: 'ledger', enforce };
    }
    const filed = bodyScore(i.body);
    return { issue: i.number, title: i.title, score: filed, scoreFrom: filed ? 'body' : null, enforce };
  });
  return { ok: true, text: proposalsTable(ranked, { slug: cfg.slug, cap: cfg.proposalCap, nowMs: now, halfLifeDays: cfg.scoreHalfLifeDays }) };
}

/** The ledger for a read-only report, or null when there is none or it is damaged (never reset, never written). */
export function readLedgerQuietly(cfg: Config): Ledger | null {
  const file = ledgerFile(cfg);
  try {
    if (!lstatSync(file).isFile()) return null;
    return parseLedger(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * A folder of the sweep's records, private to its user whatever the umask (#335's sibling): made
 * 0700, and one made before this change tightened to it (with the findings folder its ledger,
 * posts and samples go dark to other users).
 */
function privateDir(dir: string): void {
  mkdirSync(dir, PRIVATE_DIR);
  chmodSync(dir, PRIVATE_DIR.mode);
}

/** JSON files up to `depth` folders down, in codepoint order, never following a symlink. */
function walk(dir: string, depth: number): { path: string; size: number; mtimeMs: number }[] {
  const out: { path: string; size: number; mtimeMs: number }[] = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const st = lstatSync(path);
    if (st.isDirectory() && depth > 0) out.push(...walk(path, depth - 1));
    else if (st.isFile() && name.endsWith('.json')) out.push({ path, size: st.size, mtimeMs: st.mtimeMs });
  }
  return out;
}

function takeWhile<T>(xs: T[], ok: (x: T) => boolean, max: number): T[] {
  const out: T[] = [];
  for (const x of xs) {
    if (out.length >= max || !ok(x)) break;
    out.push(x);
  }
  return out;
}

/** One line per summary, for a person at a terminal. */
export function summaryLines(s: SweepSummary): string[] {
  const out = [
    `findings sweep: ${s.state}${s.reason ? ` (${s.reason})` : ''}${s.seeding ? ', seeding (history only, nothing proposed)' : ''}`,
    `  read ${s.prsRead} PR(s) and ${s.exports} local export(s); ${s.newFindings} new finding(s)` +
      `${s.prsFailed.length ? `; failed (retried next sweep): PR ${s.prsFailed.map((n) => `#${n}`).join(', ')}` : ''}` +
      `${s.exportsPartial.length ? `; ${s.exportsPartial.length} partial export(s) not counted` : ''}`,
    ...s.stuck.map((x) => `  PR #${x.pr} has been read in part or not at all for ${STUCK_AFTER}+ sweeps: ${x.why}`),
    ...(s.heldBack ? [`  ${s.heldBack} finding(s) dismissed with no reason in a compact read, held back from groups until an extended read says why`] : []),
    `  judged ${s.judged} in ${s.calls} LLM call(s), $${s.costUsd.toFixed(2)}; ${s.waiting} waiting${s.capped ? ' (call cap reached)' : ''}, ${s.unjudgeable} set aside`,
    `  ${s.meeting.length} group(s) at the threshold (${THRESHOLD.findings} findings from ${THRESHOLD.sources} tickets):`,
    ...s.meeting.map((m) => `  - ${m.group}: ${m.findings} findings from ${m.sources.join(', ')}${m.issue ? ` → #${m.issue}` : ''}. ${m.mistake}`),
  ];
  if (s.garbled) out.push(`  ${s.garbled} judge answer(s) garbled: each logged with the check it failed, none decided anything`);
  if (s.proposed.length) out.push(`  opened: ${s.proposed.map((n) => `#${n}`).join(', ')}`);
  if (s.commented.length) out.push(`  commented on: ${s.commented.map((n) => `#${n}`).join(', ')}`);
  if (s.matched.length) out.push(`  matched to an open proposal: ${s.matched.map((m) => `${m.group} → #${m.issue}`).join(', ')}`);
  if (s.queued.length) out.push(`  held in the ledger: ${s.queued.map((q) => `${q.group} (${q.why === 'capped' ? 'proposal cap' : 'matches a closed proposal'})`).join(', ')}`);
  for (const w of s.would) out.push(`  would ${w}`);
  return out;
}
