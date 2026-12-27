import patterns from '../../../../packages/ui/docs/patterns.md?raw';
import rules from '../../../../packages/ui/docs/rules.md?raw';

export type Part = { text: string; code: boolean };
export type Rule = { id: string; parts: Part[] };
export type RuleGroup = { title: string; rules: Rule[] };

const RULE = /^- \*\*(R-[A-Z]+-\d+)\*\*(?: \[tested\])? (.+)$/;
const SOURCES = / \((?:\[[^\]]+\]\([^)]+\)(?:, )?)+\)$/;

export const split = (text: string): Part[] =>
  text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .split('`')
    .map((part, i) => ({ text: part, code: i % 2 === 1 }))
    .filter((part) => part.text);

const parse = (source: string): RuleGroup[] =>
  source
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const [title, ...lines] = section.split('\n');
      const rules = lines.flatMap((line) => {
        const match = line.match(RULE);
        return match ? [{ id: match[1], parts: split(match[2].replace(SOURCES, '')) }] : [];
      });
      return { title, rules };
    })
    .filter(({ rules }) => rules.length);

export const ruleGroups = parse(rules);
export const patternGroups = parse(patterns);
