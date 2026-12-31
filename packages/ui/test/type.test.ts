import { describe, expect, it } from 'vitest';
import { TYPE_ROLES } from '../src/tokens/type';
import { parseRules, readToken, resolve, scopeVars } from './css';

const rules = parseRules(readToken('semantic.css'));
const regular = scopeVars(rules, ':root');
const compact = { ...regular, ...scopeVars(rules, "[data-density='compact']") };
const scales = Object.entries({ regular, compact });
const number = (name: string, vars: Record<string, string>) =>
  parseFloat(resolve(`var(${name})`, vars));

describe('type', () => {
  it('takes the tracking of another typeface in a compact box', () => {
    const wide = { ...compact, '--track-at-20': '0.5em' };
    expect(number('--track-title-1', wide)).toBe(0.5);
    const own = Object.keys(scopeVars(rules, '[data-density]'));
    expect(own.length).toBeGreaterThan(50);
    expect(own.filter((name) => name.startsWith('--track-at-'))).toEqual([]);
  });

  it.each(scales)('gives every role a size, line, tracking and weight, %s', (_, vars) => {
    for (const { step } of TYPE_ROLES)
      for (const part of ['text', 'lh', 'track'])
        expect(number(`--${part}-${step}`, vars), `--${part}-${step}`).not.toBeNaN();
    const css = readToken('semantic.css');
    for (const { step } of TYPE_ROLES) expect(css).toContain(`--wt-${step}: var(--w`);
  });
});

describe('Allo', () => {
  const faces = [...readToken('fonts.css').matchAll(/@font-face \{([^}]+)\}/g)].map(([, body]) =>
    Object.fromEntries(
      body
        .split(';')
        .filter((line) => line.includes(':'))
        .map((line) => {
          const [name, ...value] = line.split(':');
          return [name.trim(), value.join(':').replace(/\s+/g, ' ').trim()];
        })
    )
  );
  const ranges = (file: string) => {
    const face = faces.find(({ src }) => src.includes(file));
    return (face?.['unicode-range'] ?? '').split(', ').flatMap((range) => {
      const [from, to = from] = range.slice(2).split('-');
      const start = parseInt(from, 16);
      return Array.from({ length: parseInt(to, 16) - start + 1 }, (_, i) => start + i);
    });
  };

  it('splits its characters over two files, with none in both', () => {
    const core = ranges('Allo-Core');
    const extended = new Set(ranges('Allo-Extended'));
    expect([core.length, extended.size]).toEqual([116, 444]);
    expect(core.filter((code) => extended.has(code))).toEqual([]);
    for (const char of 'azAZ09 →⌘·…–') expect(core, char).toContain(char.codePointAt(0));
  });

  it('has a fallback of the same height for every weight', () => {
    const fallbacks = faces.filter((face) => face['font-family'] === "'Allo Fallback'");
    expect(fallbacks.map((face) => face['font-weight'])).toEqual(['100 499', '500 599', '600 900']);
    for (const face of fallbacks) {
      const scale = parseFloat(face['size-adjust']) / 100;
      expect(parseFloat(face['ascent-override']) * scale).toBeCloseTo((1984 / 2048) * 100, 0);
      expect(parseFloat(face['descent-override']) * scale).toBeCloseTo((494 / 2048) * 100, 0);
    }
  });
});
