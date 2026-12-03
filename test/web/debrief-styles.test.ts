// #213 after #305: the debrief notice (`#debrief-notice`, its own element outside every panel) follows the reading
// fonts and the accessibility settings as the mission, drill and call-chain panels do (readable-fonts R2, settings
// S5 S6 S7): the reading font, the text size, wide spacing, and high contrast's 2 px frames on it and its buttons.
// The debrief row inside the drone panel needs nothing of its own: `#drone-panel` is in every one of those rules.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const WEB = join(import.meta.dirname, '../../web/src');
const css = [readFileSync(join(WEB, 'style.css'), 'utf8'), readFileSync(join(WEB, 'settings/settings.css'), 'utf8')].join('\n');
/** The selector list of the one rule that starts with `head :is(`, names the mission panel and sets `decl`, as written. */
function listOf(head: string, decl: string): string[] {
  const rules = css.split('}').map((r) => r.replace(/\/\*[\s\S]*?\*\//g, '').trim())
    .filter((r) => r.startsWith(`${head} :is(`) && /#mission[,)]/.test(r.slice(0, r.indexOf('{'))) && r.slice(r.indexOf('{')).includes(decl));
  expect(rules, `${head} … { ${decl} }`).toHaveLength(1);
  const sel = rules[0]!.slice(0, rules[0]!.indexOf('{'));
  return sel.slice(sel.indexOf(':is(') + 4, sel.lastIndexOf(')')).split(',').map((s) => s.trim());
}

describe('the debrief notice follows the reading fonts and the accessibility settings (#305)', () => {
  it('is in the reading-font, text-size, wide-spacing and high-contrast rules, as #mission, #drill and #chain are', () => {
    const rules: [string, string, string[]][] = [
      ['html[data-font]', 'font-family: var(--ui-font)', ['#debrief-notice']],
      ['html[data-text-size]', 'font-size: calc(12px', ['#debrief-notice']],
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
});
