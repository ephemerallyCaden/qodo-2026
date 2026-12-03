// What the findings sweep posts (docs/features/repeat-findings.md R6, R8): the `rule-proposal`
// issue and the comment a later finding adds, each proposal's score, and the ranked list
// `factory proposals` prints. Pure. Only Qodo finding titles, descriptions, categories, files and
// links go in, plus the judge's summary and draft; the caller redacts machine paths before posting.
import { LABELS } from './config.js';
import type { EnforceKind, EnforcedDraft, FindingText } from './judge.js';
import { oneLine, type Draft } from './ledger.js';
import { iso } from './log.js';
import { cell } from './ticket.js';

/** A finding as a post cites it; `where` is markdown: a PR link, or a local review of a ticket. */
export type ProposalFinding = FindingText & { where: string };

export interface QodoRule {
  id: number | string;
  name: string;
  content: string;
  severity?: string;
}

/** Hidden in the issue body so a lost ledger write can't open a second issue for one group. */
export const proposalMarker = (group: string) => `<!-- commet-rule-proposal ${group} -->`;

/** Hidden in a comment: the finding ids it lists, so a lost ledger write can't post them twice. */
const postedMarker = (ids: string[]) => `<!-- commet-rule-proposal-findings ${ids.join(' ')} -->`;

/** Hidden in a follow-up's body: the closed proposal it follows up, so a second group of that mistake finds it (AC2). */
export const followsMarker = (n: number) => `<!-- commet-rule-proposal-follows ${n} -->`;

/** The finding ids earlier comments say they listed. */
export function postedIds(commentBodies: string[]): Set<string> {
  const out = new Set<string>();
  for (const body of commentBodies) {
    for (const m of body.matchAll(/<!-- commet-rule-proposal-findings ([^>]*?) -->/g)) for (const id of m[1]!.split(' ')) if (id) out.add(id);
  }
  return out;
}

/**
 * Machine-local paths the redaction of this checkout and HOME can't know about: another user's
 * home, macOS temp folders (R8). Run after `redact`, which turns this machine's own into `.` and `~`.
 */
export const scrubLocalPaths = (s: string) => s
  .replace(/(?:\/private)?\/var\/folders\/[^\s`'")\]]*/g, '<tmp>')
  .replace(/\/(?:Users|home)\/[^/\s`'")\]]+/g, '<home>');

/** No `@name` in a post pings anyone (a Qodo description can quote `@param` or `@types/node`). */
const noMentions = (s: string) => s.replace(/@(?=[A-Za-z0-9_-])/g, '@\u200b');

/** One line, no mentions, and no HTML comment: quoted text can't hide in a post or pose as a marker (PR #99 28f6b127). */
const line = (s: string) => noMentions(oneLine(s)).replace(/<!--/g, '&lt;!--');

export function proposalTitle(d: Draft): string {
  const name = line(d.rule.name);
  return `Rule proposal: ${name.length > 90 ? name.slice(0, 89) + '…' : name}`;
}

function findingRows(fs: ProposalFinding[]): string[] {
  return [
    '| # | Seen in | Finding | Title | Category | File |',
    '|---|---|---|---|---|---|',
    // `where` is markdown the sweep builds (links, a sanitised file name); it still gets the table cell's escaping and no mentions (#386).
    ...fs.map((f, i) => `| ${i + 1} | ${cell(noMentions(oneLine(f.where)))} | \`${f.id.slice(0, 8)}\` | ${cell(line(f.title))} | ${cell(line(f.category) || '?')} | ${f.file ? `\`${cell(f.file)}\`` : '—'} |`),
    '',
    'What Qodo said:',
    ...fs.map((f) => `- \`${f.id.slice(0, 8)}\`: ${line(f.description) || '_no description_'}`),
  ];
}

const DAY_MS = 24 * 60 * 60_000;

/**
 * A proposal's rank (AC3): its findings weighted for recency, times its distinct tickets. A
 * finding's weight halves every `halfLifeDays` after its review; one of unknown time weighs nothing.
 */
export interface Score {
  score: number;
  /** Counted findings, and their recency-weighted sum. */
  findings: number;
  weighted: number;
  sources: number;
  /** The newest finding's review time, if any is known. */
  newest: string | null;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function proposalScore(members: readonly { reviewedAt: string | null }[], sources: number, nowMs: number, halfLifeDays: number): Score {
  let weighted = 0;
  let newest: string | null = null;
  for (const f of members) {
    const t = f.reviewedAt ? Date.parse(f.reviewedAt) : NaN;
    if (!Number.isFinite(t)) continue;
    weighted += 0.5 ** (Math.max(0, nowMs - t) / DAY_MS / halfLifeDays);
    if (newest === null || f.reviewedAt! > newest) newest = f.reviewedAt;
  }
  return { score: round1(weighted * sources), findings: members.length, weighted: round1(weighted), sources, newest };
}

/** Hidden in the body: the score when it was filed, for `factory proposals` when the ledger has no group for it. */
const scoreMarker = (s: Score, nowMs: number) => `<!-- commet-rule-proposal-score ${s.score} ${s.findings} ${s.weighted} ${s.sources} ${iso(nowMs).slice(0, 10)} -->`;

/** The score a body was filed with, or null. */
export function bodyScore(body: string): (Score & { at: string }) | null {
  const m = /<!-- commet-rule-proposal-score (\d+(?:\.\d+)?) (\d+) (\d+(?:\.\d+)?) (\d+) (\d{4}-\d{2}-\d{2}) -->/.exec(body);
  return m ? { score: Number(m[1]), findings: Number(m[2]), weighted: Number(m[3]), sources: Number(m[4]), newest: null, at: m[5]! } : null;
}

export const ENFORCE_NAMES: Record<EnforceKind, string> = { eslint: 'ESLint rule', test: 'Test', hook: 'Hook', none: 'No check' };

/** The kind of check a body drafted (AC4), or null for a proposal filed before enforce-as-code-first. */
export function bodyEnforce(body: string): string | null {
  return /^## Enforce as code first: (.+)$/m.exec(body)?.[1]?.trim() ?? null;
}

/** A closed proposal of the same mistake this one follows up (AC2). */
export interface Reproposal {
  issue: number;
  closedAt: string;
  /** GitHub's state reason: NOT_PLANNED reads as rejected. */
  stateReason: string;
  /** Findings reviewed after it was closed. */
  since: number;
  /** The `reproposeAfter` threshold it met. */
  after: number;
}

function enforceSection(d: EnforcedDraft): string[] {
  const e = d.enforce;
  const head = `## Enforce as code first: ${ENFORCE_NAMES[e.kind]}`;
  if (e.kind === 'none') return [head, `${line(e.why)} So the prose rule below is the only guard.`];
  return [head, `**Why this check:** ${line(e.why)}`, '', `**The check:** ${line(e.check)}`, '',
    'This lands first; the prose rule below names it and covers only what it cannot.'];
}

export function proposalBody(o: {
  group: string; draft: EnforcedDraft; findings: ProposalFinding[]; sources: number; rules: QodoRule[];
  score: Score; nowMs: number; halfLifeDays: number; reopens?: Reproposal;
}): string {
  const { draft: d, score: sc } = o;
  const rules = o.rules.length
    ? [
      '`qodo read rules search` ranked these closest to the draft. If one already covers the mistake, strengthening it may beat adding a rule:',
      ...o.rules.map((r) => `- **${line(r.name)}** (rule ${line(String(r.id))}${r.severity ? `, ${line(r.severity)}` : ''}): ${line(r.content)}`),
    ]
    : ['`qodo read rules search` found no related rule.'];
  const reopens = o.reopens
    ? [`> Follows up #${o.reopens.issue}, closed on ${o.reopens.closedAt.slice(0, 10)} (${o.reopens.stateReason === 'NOT_PLANNED' ? 'rejected' : 'closed'}): ` +
      `${o.reopens.since} finding(s) of this mistake arrived after it was closed, at least the ${o.reopens.after} the runner waits for before proposing it again.`, '']
    : [];
  const last = d.enforce.kind === 'none'
    ? 'Only AGENTS.md changes: no code, tests or other docs.'
    : `The check above (${ENFORCE_NAMES[d.enforce.kind]}) lands first, with a test that fails without it, and the AGENTS.md rule names it; no other code or docs change.`;
  return [
    ...reopens,
    `The agent runner found one mistake in **${o.findings.length} Qodo findings from ${o.sources} different tickets** ` +
      '(AGENTS.md "Working with Qodo": a repeat becomes a proposed rule, and the human decides).',
    '',
    `**Score ${sc.score}**: ${sc.weighted} recency-weighted findings × ${sc.sources} tickets (a finding's weight halves every ${o.halfLifeDays} days; ` +
      `scored ${iso(o.nowMs).slice(0, 10)}). \`npm run factory -- proposals\` ranks the open proposals by it.`,
    '',
    `**The shared mistake:** ${line(d.mistake)}`,
    '',
    ...enforceSection(d),
    '',
    '## Findings',
    ...findingRows(o.findings),
    '',
    `## Draft rule: ${line(d.rule.name)}`,
    `- **What:** ${line(d.rule.what)}`,
    `- **Where:** ${line(d.rule.where)}`,
    `- **Why:** ${line(d.rule.why)}`,
    '',
    '## Existing Qodo rules',
    ...rules,
    '',
    '## How to decide',
    `- **Adopt:** label this issue \`${LABELS.ready}\`. The agent runner then writes the check above (if any) and the AGENTS.md change as a PR against the session branch; Qodo reviews it and you merge, or not.`,
    '- **Reject:** close it.',
    '- The runner never edits AGENTS.md or Qodo rules, and never labels or closes this issue. Later findings of the same mistake are added here as comments.',
    '',
    '## Acceptance criteria',
    ...d.criteria.map((c, i) => `${i + 1}. ${line(c)}`),
    `${d.criteria.length + 1}. ${last}`,
    '',
    ...(o.reopens ? [followsMarker(o.reopens.issue)] : []),
    scoreMarker(sc, o.nowMs),
    postedMarker(o.findings.map((f) => f.id)),
    proposalMarker(o.group),
    '',
  ].join('\n');
}

/**
 * A later sighting. `matched` is the mistake of a group the judge grouped on its own and then
 * matched to this proposal (AC2), so its findings come here instead of a new issue.
 */
export function proposalComment(o: { findings: ProposalFinding[]; total: number; sources: number; score?: Score; matched?: string }): string {
  const intro = o.matched
    ? `**Same mistake, found separately.** The agent runner grouped ${o.findings.length} Qodo finding(s) as "${line(o.matched)}", ` +
      'and the judge matched that to this proposal, so they are added here instead of a new issue.'
    : `**Seen again.** The agent runner found ${o.findings.length} more Qodo finding(s) of this mistake.`;
  return [
    `${intro} The proposal now has ${o.total} findings from ${o.sources} different tickets${o.score ? `, score ${o.score.score}` : ''}.`,
    '',
    ...findingRows(o.findings),
    '',
    postedMarker(o.findings.map((f) => f.id)),
    '',
  ].join('\n');
}

// ----- the ranked list (`factory proposals`, AC3) -----

export interface RankedProposal {
  issue: number;
  title: string;
  /** From the ledger's groups on this issue, else the score its body was filed with, else null (unscored). */
  score: Score | null;
  scoreFrom: 'ledger' | 'body' | null;
  /** The check its draft chose (AC4), when the body says. */
  enforce: string | null;
}

const byRank = (a: RankedProposal, b: RankedProposal) => (b.score?.score ?? -1) - (a.score?.score ?? -1) || a.issue - b.issue;

/** The open proposals, highest score first (ties and unscored ones by number), as a markdown table. */
export function proposalsTable(list: readonly RankedProposal[], o: { slug: string; cap: number; nowMs: number; halfLifeDays: number }): string {
  const ranked = [...list].sort(byRank);
  const rows = ranked.map((p, i) => {
    const s = p.score;
    const findings = s ? `${s.findings}${p.scoreFrom === 'body' ? ' (when filed)' : ''}` : '?';
    return `| ${i + 1} | [#${p.issue}](https://github.com/${o.slug}/issues/${p.issue}) | ${s ? s.score : 'unscored'} | ${findings} | ${s ? s.sources : '?'} | ` +
      `${s?.newest?.slice(0, 10) ?? '—'} | ${p.enforce ? cell(p.enforce) : '—'} | ${cell(line(p.title.replace(/^Rule proposal: /, '')))} |`;
  });
  const unscored = ranked.filter((p) => !p.score).length;
  return [
    `## Open rule proposals, ranked (${ranked.length} open; the sweep opens no more at ${o.cap})`,
    '',
    `Score = recency-weighted findings × distinct tickets; a finding's weight halves every ${o.halfLifeDays} days. Scored ${iso(o.nowMs).slice(0, 16)}Z from the findings ledger` +
      `${unscored ? `; ${unscored} unscored (no ledger group and no score in the body)` : ''}.`,
    '',
    '| Rank | Issue | Score | Findings | Tickets | Newest finding | Check | Rule |',
    '|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}
