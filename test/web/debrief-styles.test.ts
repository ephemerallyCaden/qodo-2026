// #213 after #305: the debrief notice (`#debrief-notice`, its own element outside every panel) follows the reading
// fonts and the accessibility settings as the mission, drill and call-chain panels do (readable-fonts R2, settings
// S5 S6 S7): the reading font, the text size, wide spacing, and high contrast's 2 px frames on it and its buttons.
// The debrief row inside the drone panel needs nothing of its own: `#drone-panel` is in every one of those rules. Since
// #440 the side-panel cards (the mission, drill and chain panels and the drone panel among them) size their own text
// by the text size's --ui-k in ui/card.css, so the notice's text-size rule is the 12 px list and the cards' is card.css.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const WEB = join(import.meta.dirname, '../../web/src');
const read = (f: string) => readFileSync(join(WEB, f), 'utf8');
const css = [read('style.css'), read('settings/settings.css')].join('\n');
const card = read('ui/card.css');
const CARDS = ['#mission', '#drill', '#chain', '#drone-panel'];
/** `text`'s rules, comments dropped. */
const rulesOf = (text: string) => text.split('}').map((r) => r.replace(/\/\*[\s\S]*?\*\//g, '').trim());
const names = (r: string, id: string) => new RegExp(`${id}[,)]`).test(r.slice(0, r.indexOf('{')));
/** The selector list of the one rule that starts with `head :is(`, names `id` and sets `decl`, as written. */
function listOf(head: string, decl: string, id = '#mission'): string[] {
  const rules = rulesOf(css).filter((r) => r.startsWith(`${head} :is(`) && names(r, id) && r.slice(r.indexOf('{')).includes(decl));
  expect(rules, `${head} … { ${decl} }`).toHaveLength(1);
  const sel = rules[0]!.slice(0, rules[0]!.indexOf('{'));
  return sel.slice(sel.indexOf(':is(') + 4, sel.lastIndexOf(')')).split(',').map((s) => s.trim());
}

describe('the debrief notice follows the reading fonts and the accessibility settings (#305)', () => {
  it('is in the reading-font, wide-spacing and high-contrast rules, as #mission, #drill and #chain are', () => {
    const rules: [string, string, string[]][] = [
      ['html[data-font]', 'font-family: var(--ui-font)', ['#debrief-notice']],
      ['html[data-spacing=wide]', 'letter-spacing: 0.12em', ['#debrief-notice']],
      ['html[data-contrast=high]', 'border-width: 2px', ['#debrief-notice', '#debrief-notice button']],
    ];
    for (const [head, decl, want] of rules) {
      const list = listOf(head, decl);
      for (const panel of ['#mission', '#drill', '#chain']) expect(list, `${head}: ${panel}`).toContain(panel);
      for (const sel of want) expect(list, `${head}: ${sel}`).toContain(sel);
      expect(list, `${head}: the drone panel, which holds the debrief row`).toContain('#drone-panel');
    }
  });

  it('grows with the text size, as the mission, drill, chain and drone cards do (card.css, #440)', () => {
    // 150% and 200% set the scale the rules below read
    for (const [size, k] of [['150', '1.5'], ['200', '2']]) expect(css, `${size}%`).toMatch(new RegExp(`html\\[data-text-size="${size}"\\] \\{ --ui-k: ${k}; \\}`));
    // the notice: the 12 px list of UI text scaled by --ui-k
    expect(listOf('html[data-text-size]', 'font-size: calc(12px * var(--ui-k))', '#debrief-notice')).toContain('#debrief-notice');
    // the cards: card.css's one base rule for them sets their text by --ui-k at every size
    const base = rulesOf(card).filter((r) => /^:is\([^)]*\)$/.test(r.slice(0, r.indexOf('{')).trim()) && CARDS.every((c) => names(r, c)) && /font-size: calc\(\d+px \* var\(--ui-k, 1\)\)/.test(r.slice(r.indexOf('{'))));
    expect(base, 'card.css :is(…cards…) { font-size: calc(Npx * var(--ui-k, 1)) }').toHaveLength(1);
  });
});
