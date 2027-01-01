import { describe, expect, it } from 'vitest';
import { contrastOver, hexToOklch, oklch } from '../src/tokens/color';
import { presetById, type Scheme } from '../src/tokens/spec';
import {
  DEFAULT_THEME,
  accentVars,
  applyTheme,
  paletteVars,
  resolveTheme,
  themeCss,
  themeVars,
  type UiThemeOverrides
} from '../src/tokens/theme';
import { mediaRules, parseRules, readToken, references, resolve, scopeVars } from './css';

const SCHEMES: Scheme[] = ['light', 'dark'];
const semantic = parseRules(readToken('semantic.css'));
const shipped = parseRules(readToken('scales.css'));

function allVars(scheme: Scheme, overrides: UiThemeOverrides = {}): Record<string, string> {
  const scales = themeVars(resolveTheme(overrides), scheme);
  const light = { ...scopeVars(semantic, ':root'), ...themeVars(resolveTheme(overrides), 'light') };
  if (scheme === 'light') return light;
  return { ...light, ...scopeVars(semantic, ':root.dark'), ...scales };
}

const WHITE_ON_SOLID = 'oklch(1 0 0)';

function color(name: string, scheme: Scheme, overrides?: UiThemeOverrides): string {
  const value = resolve(`var(${name})`, allVars(scheme, overrides));
  if (value === WHITE_ON_SOLID) return '#ffffff';
  expect(value, `${name} in ${scheme}`).toMatch(/^#[0-9a-f]{6}$/);
  return value;
}

describe('color tokens', () => {
  it('ships scales.css in step with the generator', () => {
    expect(scopeVars(shipped, ':root')).toEqual(accentVars(DEFAULT_THEME, 'light'));
    expect(scopeVars(shipped, ':root.dark')).toEqual(accentVars(DEFAULT_THEME, 'dark'));
  });

  it('defines every scale token in light and dark', () => {
    const light = Object.keys(accentVars(DEFAULT_THEME, 'light')).sort();
    const dark = Object.keys(accentVars(DEFAULT_THEME, 'dark')).sort();
    expect(dark).toEqual(light);
    for (const scale of ['neutral', 'accent', 'red', 'amber', 'green', 'blue']) {
      for (let step = 1; step <= 10; step++) expect(light).toContain(`--${scale}-${step}`);
    }
  });

  it('resolves every var() the semantic tokens use in both schemes', () => {
    const runtime = new Set(['--theme-grain']);
    for (const scheme of SCHEMES) {
      const all = allVars(scheme);
      const selectors = scheme === 'light' ? [':root'] : [':root', ':root.dark'];
      const missing = new Set<string>();
      for (const rule of semantic.filter((r) => selectors.includes(r.selector))) {
        for (const value of Object.values(rule.decls)) {
          for (const name of references(value, all)) {
            if (all[name] === undefined && !runtime.has(name)) missing.add(name);
          }
        }
      }
      expect([...missing], scheme).toEqual([]);
    }
  });

  it('keeps the semantic color tokens as concrete colors in both schemes', () => {
    const names = [
      '--bg-app',
      '--bg-sheet',
      '--bg-surface',
      '--bg-raised',
      '--bg-sunken',
      '--bg-hover',
      '--bg-active',
      '--bg-overlay',
      '--text-default',
      '--text-muted',
      '--text-faint',
      '--text-link',
      '--text-on-accent',
      '--border-default',
      '--border-strong',
      '--accent',
      '--accent-hover',
      '--accent-subtle',
      '--status-success',
      '--status-warning',
      '--status-error',
      '--status-info',
      '--status-neutral',
      '--status-success-bg',
      '--status-warning-bg',
      '--status-error-bg',
      '--status-info-bg',
      '--status-neutral-bg'
    ];
    for (const scheme of SCHEMES) for (const name of names) color(name, scheme);
    const tinted = allVars('dark', { tint: 1 });
    expect(resolve('var(--border-default)', tinted)).toBe(
      `color-mix(in oklab, ${color('--text-default', 'dark', { tint: 1 })} 12%, transparent)`
    );
  });
});

describe('contrast', () => {
  const grounds = ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sheet'];
  const AA = 4.5;

  it('keeps body and muted text AA on every ground', () => {
    for (const scheme of SCHEMES) {
      for (const fg of ['--text-default', '--text-muted']) {
        for (const bg of grounds) {
          const ratio = contrastOver(color(fg, scheme), color(bg, scheme));
          expect(ratio, `${fg} on ${bg} (${scheme})`).toBeGreaterThanOrEqual(AA);
        }
      }
    }
  });

  it('keeps faint text AA on every ground', () => {
    for (const scheme of SCHEMES) {
      for (const bg of grounds) {
        const ratio = contrastOver(color('--text-faint', scheme), color(bg, scheme));
        expect(ratio, `--text-faint on ${bg} (${scheme})`).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('keeps links and accent fills AA', () => {
    for (const scheme of SCHEMES) {
      expect(
        contrastOver(color('--text-link', scheme), color('--bg-surface', scheme)),
        `link (${scheme})`
      ).toBeGreaterThanOrEqual(AA);
      for (const fill of ['--accent-solid', '--accent-solid-hover', '--accent-hover']) {
        expect(
          contrastOver(color('--text-on-accent', scheme), color(fill, scheme)),
          `on-accent on ${fill} (${scheme})`
        ).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('keeps status text AA on its own tint', () => {
    for (const scheme of SCHEMES) {
      for (const kind of ['success', 'warning', 'error', 'info']) {
        expect(
          contrastOver(color(`--status-${kind}`, scheme), color(`--status-${kind}-bg`, scheme)),
          `${kind} (${scheme})`
        ).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('keeps white icons at 3:1 on solid status fills', () => {
    for (const scheme of SCHEMES) {
      for (const kind of ['success', 'error', 'info']) {
        expect(
          contrastOver(color('--on-solid', scheme), color(`--status-${kind}-solid`, scheme)),
          `${kind} solid (${scheme})`
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('radius', () => {
  const rem = (value: string) => {
    const match = value.match(/^(?:min\()?calc\(([\d.]+)rem \* ([\d.]+)\)(?:, ([\d.]+)rem\))?$/);
    expect(match, value).not.toBeNull();
    return Math.min(Number(match![1]) * Number(match![2]), Number(match![3] ?? Infinity));
  };
  const radius = (name: string, scale = 1) =>
    rem(resolve(`var(${name})`, { ...allVars('light'), '--radius-scale': String(scale) }));

  it('grows with size', () => {
    for (const ladder of [
      ['--radius-xs', '--radius-sm', '--radius-md', '--radius-lg', '--radius-xl', '--radius-2xl'],
      [
        '--radius-floor',
        '--radius-mark-sm',
        '--radius-mark',
        '--radius-control-sm',
        '--radius-control',
        '--radius-control-lg'
      ],
      ['--radius-row', '--radius-data', '--radius-card', '--radius-panel', '--radius-sheet']
    ]) {
      const values = ladder.map((name) => radius(name));
      expect(values).toEqual([...values].sort((a, b) => a - b));
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('follows the radius scale override', () => {
    for (const name of ['--radius-control', '--radius-card', '--radius-sheet']) {
      expect(radius(name, 2)).toBeCloseTo(radius(name, 1) * 2);
      expect(radius(name, 0)).toBe(0);
    }
  });

  it('keeps a mark round and a checkbox clear of a circle at any radius scale', () => {
    expect(['mark-sm', 'mark', 'check'].map((name) => radius(`--radius-${name}`) * 16)).toEqual([
      8, 12, 5
    ]);
    for (const scale of [1, 1.25, 1.5, 2]) {
      for (const [name, size] of [
        ['--radius-mark-sm', 16],
        ['--radius-mark', 24]
      ] as const)
        expect(radius(name, scale) * 16, `${name} at ${scale}`).toBeGreaterThanOrEqual(size / 2);
      expect(radius('--radius-check', scale), `check at ${scale}`).toBeLessThanOrEqual(0.35);
      const ladder = ['floor', 'mark-sm', 'mark', 'control-sm'].map((name) =>
        radius(`--radius-${name}`, scale)
      );
      expect(ladder, `order at ${scale}`).toEqual([...new Set(ladder)].sort((a, b) => a - b));
    }
  });
});

describe('theme contract', () => {
  const other: UiThemeOverrides = { accent: { hue: 250 }, tint: 1 };
  const orchard: UiThemeOverrides = { tint: 1 };
  const tinted = (name: string) =>
    name === '--accent' || name.startsWith('--accent-') || name.startsWith('--neutral-');
  const accentRefs = (value: string, all: Record<string, string>) =>
    [...references(value, all)].some(tinted);

  it('recolors every accent or neutral derived token from the accent override alone', () => {
    for (const scheme of SCHEMES) {
      const before = allVars(scheme, orchard);
      const after = allVars(scheme, other);
      const rules = semantic.filter((r) =>
        scheme === 'light' ? r.selector === ':root' : [':root', ':root.dark'].includes(r.selector)
      );
      const derived: string[] = [];
      for (const rule of rules) {
        for (const [name, value] of Object.entries(rule.decls)) {
          if (before[name] !== value) continue;
          const was = resolve(`var(${name})`, before);
          const now = resolve(`var(${name})`, after);
          if (accentRefs(value, before)) {
            derived.push(name);
            expect(now, `${name} (${scheme}) should follow the accent`).not.toBe(was);
          } else {
            expect(now, `${name} (${scheme}) should not move`).toBe(was);
          }
        }
      }
      for (const name of ['--accent', '--accent-hover', '--accent-subtle', '--text-link']) {
        expect(derived).toContain(name);
      }
      expect(derived.length).toBeGreaterThan(8);
    }
  });

  it('keeps status colors fixed when the accent changes', () => {
    for (const scheme of SCHEMES) {
      for (const kind of ['red', 'amber', 'green', 'blue']) {
        for (let step = 1; step <= 10; step++) {
          expect(accentVars(resolveTheme(other), scheme)[`--${kind}-${step}`]).toBe(
            accentVars(resolveTheme(orchard), scheme)[`--${kind}-${step}`]
          );
        }
      }
    }
  });

  it('keeps accent text readable for any hue', () => {
    for (const hue of [0, 60, 120, 180, 240, 300]) {
      for (const scheme of SCHEMES) {
        const overrides = { accent: { hue } };
        expect(
          contrastOver(
            color('--text-on-accent', scheme, overrides),
            color('--accent', scheme, overrides)
          ),
          `hue ${hue} (${scheme})`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('drains the accent from the neutrals at tint 0 and leaves the accent alone', () => {
    const grey = (hex: string) =>
      Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))) -
      Math.min(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
    for (const scheme of SCHEMES) {
      const plain: UiThemeOverrides = { tint: 0 };
      expect(grey(color('--bg-app', scheme, orchard))).toBeGreaterThan(1);
      const calm = { accent: { hue: 250 }, tint: 0 };
      const edge = scheme === 'light' ? '--border-default' : '--border-strong';
      for (const name of ['--bg-app', '--bg-surface', '--bg-raised', edge]) {
        expect(grey(color(name, scheme, calm)), `${name} (${scheme})`).toBeLessThanOrEqual(1);
      }
      expect(color('--accent', scheme, plain)).toBe(color('--accent', scheme));
      for (const fg of ['--text-default', '--text-muted', '--text-faint']) {
        for (const bg of ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sunken']) {
          expect(
            contrastOver(color(fg, scheme, plain), color(bg, scheme, plain)),
            `${fg} on ${bg} (${scheme})`
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('emits radius scale and fonts with the accent in the generated css', () => {
    const css = themeCss(resolveTheme({ radiusScale: 1.5, fonts: { sans: 'Inter, sans-serif' } }));
    expect(css).toContain('--radius-scale: 1.5;');
    expect(css).toContain('--font-sans: Inter, sans-serif;');
    expect(css).toContain(":root.dark,\n[data-scheme='dark'] {");
  });
});

const sheet = readToken('semantic.css');
const theme = readToken('theme.css');

function pixels(value: string): number {
  const sum = value
    .replace(/\bcalc\(/g, '(')
    .replace(/\b(min|max)\(/g, 'Math.$1(')
    .replace(/\bround\(\s*up,/g, 'up(')
    .replace(/([\d.]+)rem\b/g, (_, n: string) => String(Number(n) * 16))
    .replace(/([\d.]+)px\b/g, '$1');
  expect(sum, value).toMatch(/^(?:Math\.(?:min|max)|up\(|[\d.\s()+*,/-])+$/);
  return Number(
    new Function('up', `return ${sum}`)((n: number, step: number) => Math.ceil(n / step) * step)
  );
}

const size = (name: string, vars = allVars('light')) => pixels(resolve(`var(${name})`, vars));

describe('spacing', () => {
  const SPACING =
    /^--(space-\d+|gap-.+|control-(pad.*|sm|md|lg)|card-pad.*|inset-(?!ratio).+|row-.+|page-.+|nav-(width.*|pad)|bar-height|float-(pad|item-(h|px|gap)))$/;
  const OFF_GRID = {
    '--gap-control-sm': 6,
    '--gap-label': 6,
    '--control-pad-sm': 10,
    '--control-pad': 13,
    '--control-pad-lg': 18,
    '--inset-strip': 14,
    '--float-pad': 6,
    '--float-item-gap': 10
  };
  const screens = {
    phone: {},
    tablet: scopeVars(mediaRules(sheet, 'width >= 48rem'), 'html:root'),
    desktop: scopeVars(mediaRules(sheet, 'width >= 80rem'), 'html:root'),
    touch: scopeVars(mediaRules(sheet, 'pointer: coarse'), 'html:root')
  };

  it('puts every spacing token on the 4px grid, but for the names that hold a size from main', () => {
    for (const [screen, overrides] of Object.entries(screens)) {
      const vars = { ...allVars('light'), ...overrides };
      const names = Object.keys(vars).filter((name) => SPACING.test(name));
      expect(names.length).toBeGreaterThan(40);
      const off = names.filter((name) => size(name, vars) % 4 !== 0);
      expect(Object.fromEntries(off.map((name) => [name, size(name, vars)])), screen).toEqual(
        OFF_GRID
      );
    }
  });

  it('has the ten steps of R-GAP-1', () => {
    const steps = Object.keys(allVars('light')).filter((name) => name.startsWith('--space-'));
    expect(steps.map((name) => size(name))).toEqual([4, 8, 12, 16, 20, 24, 32, 40, 48, 64]);
  });

  it('gives each relationship and size the number in DESIGN.md', () => {
    const expected = {
      '--gap-hint': 4,
      '--gap-control': 8,
      '--gap-label': 6,
      '--gap-related': 8,
      '--gap-row': 12,
      '--gap-touch': 12,
      '--gap-field': 16,
      '--gap-card': 16,
      '--gap-group': 24,
      '--gap-page-title': 32,
      '--gap-section': 48,
      '--gap-page-end': 64,
      '--control-pad-sm': 10,
      '--control-pad': 13,
      '--control-pad-lg': 18,
      '--card-pad-sm': 12,
      '--card-pad': 16,
      '--inset-strip': 14,
      '--inset-panel': 12,
      '--inset-card': 16,
      '--inset-sheet': 24,
      '--row-menu': 36,
      '--row-table': 44,
      '--row-list': 52,
      '--row-list-lg': 56,
      '--nav-width': 256,
      '--nav-width-collapsed': 52,
      '--nav-pad': 8,
      '--bar-height': 48,
      '--float-item-h': 36,
      '--float-item-px': 8,
      '--page-narrow': 768,
      '--page-default': 1024,
      '--page-wide': 1344
    };
    expect(Object.fromEntries(Object.keys(expected).map((name) => [name, size(name)]))).toEqual(
      expected
    );
    expect(allVars('light')['--measure']).toBe('65ch');
  });

  it('widens the gutter and dialog padding with the window, and rows on touch', () => {
    const at = (name: string, ...sets: Record<string, string>[]) =>
      size(name, Object.assign({}, allVars('light'), ...sets));
    const { tablet, desktop, touch } = screens;
    expect([
      at('--page-gutter'),
      at('--page-gutter', tablet),
      at('--page-gutter', tablet, desktop)
    ]).toEqual([16, 24, 32]);
    expect([at('--card-pad-lg'), at('--card-pad-lg', tablet)]).toEqual([24, 24]);
    for (const name of ['--row-menu', '--row-table', '--row-list', '--row-list-lg']) {
      expect(at(name, touch), name).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('corners', () => {
  it('draws every radius token with the continuous corner', () => {
    const names = Object.keys(allVars('light'))
      .filter((name) => /^--radius-(?!scale$|pill$)/.test(name))
      .map((name) => name.slice('--radius-'.length));
    expect(names.length).toBeGreaterThanOrEqual(16);
    for (const name of [...names, 'inner']) {
      const [, body] = theme.split(`@utility rounded-${name} {`);
      expect(body, name).toBeDefined();
      const rule = body.slice(0, body.indexOf('\n}'));
      const capsule = /^(?:mark|control|switch)/.test(name);
      expect(rule, name).toContain(
        capsule
          ? `border-radius: var(--radius-${name});`
          : `calc(var(--radius-${name}) * var(--corner-scale, 1))`
      );
      expect(rule, name).toContain(`corner-shape: var(--corner${capsule ? '-capsule' : ''});`);
    }
  });

  it('keeps the continuous corner inside a light or dark frame', () => {
    const [, supported] = sheet.split('@supports (corner-shape: superellipse(2)) {');
    const rules = parseRules(supported.slice(0, supported.indexOf('\n}')));
    for (const selector of [':root', '[data-scheme]']) {
      expect(scopeVars(rules, selector)).toEqual({
        '--corner': 'superellipse(1.8)',
        '--corner-scale': '1.58'
      });
    }
  });

  it('derives a nested corner as outer minus padding, with a floor', () => {
    const inner = (outer: string, gap: string) =>
      size('--radius-inner', {
        ...allVars('light'),
        ...scopeVars(semantic, '.concentric'),
        '--concentric-radius': outer,
        '--concentric-gap': gap
      });
    expect(inner('var(--radius-panel)', 'var(--float-pad)')).toBe(8);
    expect(inner('var(--radius-control)', '2px')).toBe(18);
    expect(inner('var(--radius-sheet)', 'var(--space-2)')).toBe(12);
    expect(inner('var(--radius-control)', 'var(--space-2)')).toBe(12);
    expect(inner('2px', '0px')).toBe(2);
    expect(inner('var(--radius-control)', 'var(--space-4)')).toBe(6);
  });
});

describe('type styles', () => {
  const styles = {
    display: [32, 38, '-0.012em', 'semibold'],
    'title-1': [24, 30, '-0.01em', 'semibold'],
    'title-2': [20, 26, '-0.008em', 'semibold'],
    'title-3': [17, 22, '-0.006em', 'semibold'],
    headline: [15, 20, '-0.012em', 'semibold'],
    body: [14, 20, '-0.006em', 'regular'],
    callout: [13, 18, '0em', 'regular'],
    subhead: [13, 18, '0em', 'medium'],
    footnote: [13, 18, '0em', 'regular'],
    caption: [12, 16, '0em', 'regular'],
    micro: [11, 14, '0em', 'regular']
  };
  const UNTRACKED = ['headline', 'body'];
  const roles = {
    button: [14, 20, '-0.005em', 'medium'],
    'button-sm': [13, 18, '-0.005em', 'medium'],
    'button-lg': [15, 20, '-0.005em', 'medium'],
    label: [13, 18, '0em', 'medium'],
    nav: [14, 20, '-0.006em', 'medium'],
    section: [12, 18, '0em', 'semibold'],
    table: [14, 20, '0em', 'regular'],
    'table-head': [12, 16, '0em', 'medium'],
    metric: [20, 26, '-0.014em', 'semibold'],
    ident: [13, 18, '0em', 'regular'],
    badge: [12, 16, '0em', 'medium'],
    kbd: [12, 16, '0em', 'medium']
  };

  it('sets size, line height, tracking and weight for every style', () => {
    const vars = allVars('light');
    const found = Object.fromEntries(
      Object.keys({ ...styles, ...roles }).map((name) => {
        const weight = Object.keys(vars).find(
          (key) =>
            /^--weight-(regular|small|medium|semibold)$/.test(key) &&
            vars[key] === resolve(`var(--wt-${name})`, vars)
        );
        return [
          name,
          [
            size(`--text-${name}`),
            size(`--lh-${name}`),
            resolve(`var(--track-${name})`, vars),
            weight?.slice('--weight-'.length)
          ]
        ];
      })
    );
    expect(found).toEqual({ ...styles, ...roles });
    expect(vars['--weight-code']).toBe('400');
    expect(size('--code-size')).toBe(12);
  });

  it('carries all four into the Tailwind step', () => {
    const vars = allVars('light');
    for (const name of [...Object.keys(styles), 'hero']) {
      const step = (part: string) =>
        theme.match(new RegExp(`--text-${name}--${part}: ([^;]+);`))?.[1] ?? '';
      expect(resolve(step('line-height'), vars), name).toBe(resolve(`var(--lh-${name})`, vars));
      expect(resolve(step('letter-spacing'), vars), name).toBe(
        UNTRACKED.includes(name) ? '0em' : resolve(`var(--track-${name})`, vars)
      );
      expect(step('font-weight'), name).toBe(`var(--wt-${name})`);
    }
  });
});

describe('elevation', () => {
  const alphas = (level: number, scheme: Scheme) =>
    [
      ...resolve(`var(--elev-${level})`, allVars(scheme))
        .replace(/0 0 1px rgb\([^)]*\)/g, '')
        .matchAll(/rgb\(0 0 0 \/ ([\d.]+)\)/g)
    ].map(([, alpha]) => Number(alpha));

  const drops = (level: number, scheme: Scheme) =>
    [
      ...resolve(`var(--elev-${level})`, allVars(scheme)).matchAll(
        /(?<!inset )0 (\d+)px (\d+)px (?:-\d+px )?rgb\(0 0 0/g
      )
    ].map(([, y, blur]) => [Number(y), Number(blur)]);

  it('has the shadows of main at every level, darker in dark', () => {
    expect([0, 1, 2, 3, 4].map((level) => alphas(level, 'light'))).toEqual([
      [],
      [0.04],
      [0.04, 0.04],
      [0.06, 0.08],
      [0.1, 0.14]
    ]);
    expect([0, 1, 2, 3, 4].map((level) => alphas(level, 'dark'))).toEqual([
      [],
      [0.3],
      [0.04, 0.04],
      [0.3, 0.4],
      [0.4, 0.5]
    ]);
  });

  it('floats further with each level', () => {
    const reach = (scheme: Scheme) =>
      [1, 2, 3, 4].map((level) => Math.max(0, ...drops(level, scheme).map(([y]) => y)));
    expect(reach('light')).toEqual([1, 4, 12, 32]);
    expect(reach('dark')).toEqual([1, 4, 12, 32]);
  });

  it('rings every level with one hairline and lights nothing', () => {
    for (const scheme of SCHEMES) {
      for (const level of [1, 2, 3, 4]) {
        const drawn = resolve(`var(--elev-${level})`, allVars(scheme));
        expect(drawn.match(/0 0 0 1px/g) ?? [], `${scheme} ${level}`).toEqual(['0 0 0 1px']);
        const contact = drawn.match(/0 0 1px rgb/g) ?? [];
        expect(contact.length, `${scheme} ${level}`).toBe(0);
        const inner = drawn.match(/inset [^,]+/g) ?? [];
        expect(inner, `${scheme} ${level}`).toEqual([]);
      }
    }
  });

  it('gets lighter with each level in dark (R-ELEV-6)', () => {
    const vars = allVars('dark');
    expect([1, 2, 3, 4].map((level) => vars[`--elev-bg-${level}`])).toEqual([
      'var(--bg-surface)',
      'color-mix(in oklab, var(--bg-surface) 96%, var(--neutral-10))',
      'var(--bg-raised)',
      'color-mix(in oklab, var(--bg-raised) 96%, var(--neutral-10))'
    ]);
  });

  it('keeps the older shadow names on their level', () => {
    for (const scheme of SCHEMES) {
      const vars = allVars(scheme);
      for (const [name, level] of [
        ['raised', 1],
        ['lifted', 2],
        ['floating', 3],
        ['overlay', 4]
      ]) {
        expect(resolve(`var(--shadow-${name})`, vars), `${name} in ${scheme}`).toBe(
          resolve(`var(--elev-${level})`, vars)
        );
      }
    }
  });
});

describe('contrast modes', () => {
  const GROUNDS = ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sunken'];
  const media = mediaRules(sheet, 'prefers-contrast: more');
  const strong = (scheme: Scheme, from: 'class' | 'media') => {
    const scope = (selector: string) => scopeVars(from === 'class' ? semantic : media, selector);
    const [any, dark] =
      from === 'class'
        ? ['html.contrast-high', 'html.dark.contrast-high']
        : ['html:root', 'html:root.dark'];
    return { ...allVars(scheme), ...scope(any), ...(scheme === 'dark' ? scope(dark) : {}) };
  };
  const hex = (name: string, vars: Record<string, string>) => {
    const value = resolve(`var(${name})`, vars);
    const mix = value.match(/^color-mix\(in oklab, (#\w{6}) (\d+)%, (#\w{6})\)$/);
    if (!mix) {
      expect(value, name).toMatch(/^#[0-9a-f]{6}$/);
      return value;
    }
    const [a, b] = [mix[1], mix[3]].map((color) => {
      const { l, c, h } = hexToOklch(color);
      const angle = (h * Math.PI) / 180;
      return [l, c * Math.cos(angle), c * Math.sin(angle)];
    });
    const share = Number(mix[2]) / 100;
    const [l, u, v] = a.map((channel, i) => channel * share + b[i] * (1 - share));
    return oklch(l, Math.hypot(u, v), (Math.atan2(v, u) * 180) / Math.PI);
  };
  const low = (names: string[], target: number, vars: Record<string, string>) =>
    names.flatMap((name) =>
      GROUNDS.flatMap((ground) => {
        const ratio = contrastOver(hex(name, vars), hex(ground, vars));
        return ratio < target ? [`${name} on ${ground}: ${ratio.toFixed(2)}`] : [];
      })
    );
  const TEXT = [
    '--text-default',
    '--text-muted',
    '--text-faint',
    '--text-link',
    '--status-success',
    '--status-warning',
    '--status-error',
    '--status-info',
    '--status-neutral',
    '--status-progress'
  ];

  it('keeps every text token at 4.5:1 on every ground in light, dark and high contrast', () => {
    for (const scheme of SCHEMES) {
      expect(low(TEXT, 4.5, allVars(scheme)), scheme).toEqual([]);
      for (const from of ['class', 'media'] as const) {
        expect(low(TEXT, 4.5, strong(scheme, from)), `${scheme}, ${from}`).toEqual([]);
      }
    }
  });

  it('raises muted text to 7:1 and borders to 3:1 in high contrast', () => {
    for (const scheme of SCHEMES) {
      expect(low(['--text-default'], 7, allVars(scheme)), scheme).toEqual([]);
      for (const from of ['class', 'media'] as const) {
        const vars = strong(scheme, from);
        expect(low(['--text-default', '--text-muted'], 7, vars), scheme).toEqual([]);
        expect(
          low(['--border-default', '--border-strong', '--elev-edge'], 3, vars),
          scheme
        ).toEqual([]);
      }
    }
  });

  it('gives the system setting the same colors as the class, in frames too', () => {
    for (const [own, system] of [
      ['html.contrast-high', 'html:root'],
      ['html.dark.contrast-high', 'html:root.dark'],
      ['html.contrast-high [data-scheme]', 'html:root [data-scheme]'],
      ["html.contrast-high [data-scheme='dark']", "html:root [data-scheme='dark']"]
    ]) {
      const vars = scopeVars(semantic, own);
      expect(Object.keys(vars).length, own).toBeGreaterThan(0);
      expect(scopeVars(media, system), system).toEqual(vars);
    }
  });

  it('uses only system colors under forced colors', () => {
    const forced = mediaRules(sheet, 'forced-colors: active');
    const vars = scopeVars(forced, 'html:root:root');
    expect(scopeVars(forced, 'html:root:root [data-scheme]')).toEqual(vars);
    for (const name of [...GROUNDS, ...TEXT, '--border-default', '--focus-ring-color']) {
      expect(vars[name], name).toBeDefined();
    }
    for (const [name, value] of Object.entries(vars)) {
      expect(value, name).toMatch(/^(Canvas|CanvasText|LinkText|Highlight|HighlightText)$/);
    }
  });
});

describe('applyTheme', () => {
  class Sheet {
    css = '';
    replaceSync(css: string) {
      this.css = css;
    }
  }
  const element = (page: object) => {
    const set: Record<string, string> = {};
    const style = {
      setProperty: (name: string, value: string) => {
        set[name] = value;
      },
      removeProperty: (name: string) => {
        delete set[name];
      }
    };
    return { set, root: { ownerDocument: page, style } as unknown as HTMLElement };
  };
  const makePage = () => {
    const page = {
      adoptedStyleSheets: [] as Sheet[],
      defaultView: { CSSStyleSheet: Sheet },
      documentElement: undefined as unknown
    };
    const { set, root } = element(page);
    page.documentElement = root;
    return { page, set, root };
  };
  const pink = { accent: { hue: 340 } };

  it("themes a page's areas with that page's own style sheet", () => {
    const { page, set, root } = makePage();
    applyTheme(root, pink, 'dark');
    expect(set).toEqual(themeVars(resolveTheme(pink), 'dark'));
    expect(page.adoptedStyleSheets).toHaveLength(1);
    expect(page.adoptedStyleSheets[0]).toBeInstanceOf(Sheet);
    expect(page.adoptedStyleSheets[0].css).toContain("html:root [data-scheme='light']");
    applyTheme(root, null, 'dark');
    expect(set).toEqual({});
    expect(page.adoptedStyleSheets[0].css).toBe('');
  });

  it('leaves the rest of the page alone when it themes one element', () => {
    const { page } = makePage();
    const part = element(page);
    applyTheme(part.root, pink, 'light');
    expect(part.set).toEqual(themeVars(resolveTheme(pink), 'light'));
    expect(page.adoptedStyleSheets).toEqual([]);
  });
});

describe('kept from the redesign', () => {
  const lightVars = scopeVars(semantic, ':root');
  const darkVars = { ...lightVars, ...scopeVars(semantic, ':root.dark') };
  const scaleLight = scopeVars(shipped, ':root');
  const springs = readToken('springs.css');

  it('rounds by role with the values of today', () => {
    const radius = (name: string) => theme.match(new RegExp(`--radius-${name}: ([^;]+);`))?.[1];
    expect(
      Object.fromEntries(
        [
          'check',
          'mark-sm',
          'mark',
          'control-sm',
          'control',
          'control-lg',
          'strip',
          'switch',
          'card',
          'panel',
          'sheet',
          'floor'
        ].map((name) => [name, radius(name)])
      )
    ).toEqual({
      check: '0.3125rem',
      'mark-sm': '0.5rem',
      mark: '0.75rem',
      'control-sm': '0.875rem',
      control: '1.25rem',
      'control-lg': '1.375rem',
      strip: '0.75rem',
      switch: '1.125rem',
      card: '0.75rem',
      panel: '0.875rem',
      sheet: '1.25rem',
      floor: '0.375rem'
    });
    expect(theme).toContain('corner-shape: var(--corner);');
    expect(theme).toContain('corner-shape: var(--corner-capsule);');
  });

  it('fills a status with the vivid Classic Light colors', () => {
    expect(scaleLight['--red-fill']).toBe('#d53044');
    expect(scaleLight['--amber-fill']).toBe('#b86500');
    expect(scaleLight['--green-fill']).toBe('#008d65');
    expect(scaleLight['--blue-fill']).toBe('#1979e0');
    expect(lightVars['--status-success-solid']).toBe('var(--green-fill)');
    expect(lightVars['--status-warning-solid']).toBe('var(--amber-fill)');
    expect(lightVars['--status-error-solid']).toBe('var(--red-7)');
    expect(lightVars['--status-info-solid']).toBe('var(--blue-7)');
  });

  it('keeps the dark solid fills, in the default theme and in the palettes', () => {
    const solids = (vars: Record<string, string>) =>
      Object.fromEntries(
        Object.entries(vars).filter(([name]) => /^--[a-z]+-solid(-hover)?$/.test(name))
      );
    const classic = {
      '--neutral-solid': '#777677',
      '--accent-solid': '#d7374f',
      '--accent-solid-hover': '#c72442',
      '--red-solid': '#ad193c',
      '--red-solid-hover': '#9c0031',
      '--amber-solid': '#785100',
      '--amber-solid-hover': '#684600',
      '--green-solid': '#00654c',
      '--green-solid-hover': '#005741',
      '--blue-solid': '#1058a6',
      '--blue-solid-hover': '#004b95'
    };
    const status = {
      '--red-solid': '#ad1f25',
      '--red-solid-hover': '#9d0417',
      '--amber-solid': '#7a5000',
      '--amber-solid-hover': '#6a4500',
      '--green-solid': '#006732',
      '--green-solid-hover': '#00592a',
      '--blue-solid': '#1058a6',
      '--blue-solid-hover': '#004b95'
    };
    expect(solids(scopeVars(shipped, ':root.dark'))).toEqual(classic);
    expect(solids(themeVars(resolveTheme(), 'dark'))).toEqual(classic);
    expect(solids(paletteVars(presetById('orchard')!.spec, 'dark'))).toEqual({
      '--neutral-solid': '#7c7576',
      '--accent-solid': '#aa2234',
      '--accent-solid-hover': '#9a0b28',
      ...status
    });
    expect(solids(paletteVars(presetById('midnight')!.spec, 'dark'))).toEqual({
      '--neutral-solid': '#70777f',
      '--accent-solid': '#205b96',
      '--accent-solid-hover': '#104e88',
      ...status
    });
    expect(scaleLight['--red-solid']).toBe('#d53044');
    expect(scaleLight['--blue-solid']).toBe('#1476dd');
  });

  it('bands latency in four colors, in light and in dark', () => {
    const bands = (vars: Record<string, string>) =>
      [1, 2, 3, 4].map((step) => vars[`--latency-${step}`]);
    expect(bands(lightVars)).toEqual(['#c76800', '#b54812', '#982b16', '#691712']);
    expect(bands(darkVars)).toEqual(['#a3661c', '#d2701f', '#ff8450', '#ffb59c']);
  });

  it('rings keyboard focus in neutral ink and borders in the neutral scale', () => {
    expect(lightVars['--focus-ring']).toBe(
      'color-mix(in oklab, var(--ink) 56%, var(--bg-surface))'
    );
    expect(darkVars['--focus-ring']).toBe('color-mix(in oklab, var(--ink) 52%, var(--bg-surface))');
    expect(lightVars['--focus-ring-color']).toBe('var(--focus-ring)');
    expect(lightVars['--focus-ring-width']).toBe('2px');
    expect(lightVars['--focus-ring-offset']).toBe('2px');
    expect(lightVars['--border-default']).toBe('var(--neutral-border)');
    expect(lightVars['--border-strong']).toBe('var(--neutral-5)');
  });

  it('opens and closes a menu in 200ms or less', () => {
    const ms = (name: string) =>
      Number(springs.match(new RegExp(`--spring-${name}-duration: calc\\((\\d+)ms`))?.[1]);
    expect(ms('snap')).toBe(192);
    expect(ms('snap-exit')).toBe(167);
    expect(ms('snap')).toBeLessThanOrEqual(200);
    expect(ms('snap-exit')).toBeLessThanOrEqual(200);
    expect(lightVars['--dur-fast']).toBe('140ms');
    expect(lightVars['--dur-base']).toBe('220ms');
  });

  it('draws every skeleton from one shimmer', () => {
    expect(lightVars['--shimmer-base']).toBe('color-mix(in oklab, var(--ink) 9%, transparent)');
    expect(lightVars['--shimmer-sheen']).toBe(
      'color-mix(in oklab, var(--bg-surface) 55%, transparent)'
    );
    expect(darkVars['--shimmer-sheen']).toBe('color-mix(in oklab, var(--ink) 6%, transparent)');
    expect(lightVars['--shimmer-duration']).toBe('2800ms');
    expect(lightVars['--skeleton-base']).toBe('var(--shimmer-base)');
    expect(lightVars['--skeleton-sheen']).toBe('var(--shimmer-sheen)');
    expect(lightVars['--skullet-base']).toBe('var(--skeleton-base)');
    expect(lightVars['--skullet-highlight']).toBe('var(--skeleton-sheen)');
  });
});
