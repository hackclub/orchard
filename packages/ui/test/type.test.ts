import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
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

describe('type tokens in use', () => {
  const ROOT = join(import.meta.dirname, '../../..');
  const DIRS = ['packages/ui/src', 'apps/ui-docs/src', 'apps/frontend/src'];
  const TYPE = /var\(\s*(--(?:text|lh|track|wt|weight|rond|font-features)-[a-z0-9-]+)\s*\)/g;

  it('are all tokens that exist', () => {
    const defined = new Set(
      ['semantic.css', 'theme.css'].flatMap((file) =>
        [...readToken(file).matchAll(/(--[a-z0-9-]+)\s*:/g)].map(([, name]) => name)
      )
    );
    const files = DIRS.flatMap((dir) =>
      globSync('**/*.{svelte,css}', { cwd: join(ROOT, dir) }).map((name) => join(ROOT, dir, name))
    ).filter((file) => !file.includes('/tokens/'));
    expect(files.length).toBeGreaterThan(300);
    const sources = files.map((file) => readFileSync(file, 'utf8'));
    for (const source of sources)
      for (const [, name] of source.matchAll(/(--[a-z0-9-]+)\s*[:=]/g)) defined.add(name);
    const gone = new Set<string>();
    for (const source of sources)
      for (const [, name] of source.matchAll(TYPE)) if (!defined.has(name)) gone.add(name);
    expect([...gone].sort()).toEqual([]);
  });
});

describe('fonts', () => {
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
  const of = (family: string) => faces.filter((face) => face['font-family'] === `'${family}'`);
  const file = (face: Record<string, string>) => face.src.match(/url\('\.\/([^']+)'\)/)![1];

  it("draws Allo from one variable file, with an italic for each of main's five weights", () => {
    const upright = of('Allo').filter((face) => face['font-style'] === 'normal');
    expect(upright.map((face) => [file(face), face['font-weight']])).toEqual([
      ['fonts/Allo/Allo-Variable.woff2', '100 900']
    ]);
    const oblique = of('Allo').filter((face) => face['font-style'] === 'italic');
    expect(oblique.map((face) => face['font-weight'])).toEqual([
      '100 399',
      '400 499',
      '500 599',
      '600 699',
      '700 900'
    ]);
  });

  it('has the families of main, each swapped in when it arrives and none cut by range', () => {
    expect([...new Set(faces.map((face) => face['font-family'].replaceAll("'", '')))]).toEqual([
      'Allo',
      'Plus Jakarta Sans',
      'Orchard Logotype',
      'Space Mono',
      'JetBrains Mono',
      'Source Serif 4',
      'Atkinson Hyperlegible Next',
      'OpenDyslexic'
    ]);
    for (const face of faces) {
      expect(face['font-display'], face.src).toBe('swap');
      expect(face['unicode-range'], face.src).toBeUndefined();
      expect(existsSync(join(import.meta.dirname, '../src/tokens', file(face))), face.src).toBe(
        true
      );
    }
    expect(of('JetBrains Mono').map((face) => face['font-weight'])).toEqual([
      '400',
      '700',
      '400',
      '700'
    ]);
  });

  it('names no fallback face in the stacks', () => {
    const theme = readToken('theme.css');
    expect(theme).toContain("--font-sans: 'Allo', ui-sans-serif, system-ui, sans-serif;");
    expect(theme).toContain(
      "--font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace;"
    );
    expect(readToken('fonts.css')).not.toMatch(/Fallback|local\(/);
    expect(of('Allo').every((face) => face['size-adjust'] === undefined)).toBe(true);
  });
});
