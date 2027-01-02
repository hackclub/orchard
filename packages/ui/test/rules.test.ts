import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rawStyles } from '../../../apps/frontend/scripts/design-scan.mjs';
import { CORNER, TILE_RATIO, cornerRadius, tileRadius } from '../src/tokens/corner';
import { contrastOver, hexToOklch, oklch } from '../src/tokens/color';
import { composePalette, type SimpleThemeColors } from '../src/tokens/generate';
import { generateScales } from '../src/tokens/scales';
import {
  hueToAngle,
  radiusFor,
  sanitizeSpec,
  type Scheme,
  type ThemeSpec
} from '../src/tokens/spec';
import {
  LIFT,
  PACE,
  SPRINGS,
  exitSpec,
  sampleSpring,
  type SpringSpec
} from '../src/tokens/springs';
import { resolveTheme, themeVars } from '../src/tokens/theme';
import { mediaRules, parseRules, readToken, resolve, scopeVars } from './css';

type Vars = Record<string, string>;

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const written = readFileSync(join(import.meta.dirname, '../docs/rules.md'), 'utf8');
const rule = (id: string) => written.split('\n').find((line) => line.startsWith(`- **${id}**`))!;

const SCHEMES: Scheme[] = ['light', 'dark'];
const GROUNDS = [
  '--bg-app',
  '--bg-surface',
  '--bg-raised',
  '--bg-sunken',
  '--bg-hover',
  '--bg-active'
];
const RESTING = GROUNDS.slice(0, 3);
const STATUSES = ['success', 'warning', 'error', 'info', 'neutral'];
const HUES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
const pinnedSpec = (hue: number, vividness: number) =>
  sanitizeSpec({
    angle: hueToAngle(hue),
    radius: radiusFor(vividness),
    count: 1,
    blend: 0,
    grain: 0
  });
const PINNED: Record<'cream' | 'light', { spec: ThemeSpec; colors: SimpleThemeColors }> = {
  cream: {
    spec: pinnedSpec(70, 0.5),
    colors: {
      accent: '#d53044',
      accentForeground: '#ffffff',
      background: '#f8f3e9',
      foreground: '#372e22',
      muted: '#8a7c68',
      border: '#e9deca',
      card: '#fffcf5',
      sidebarBackground: '#f2ecdd',
      sidebarForeground: '#372e22',
      error: '#d53044',
      success: '#33d6a6',
      warning: '#ff8c37'
    }
  },
  light: {
    spec: pinnedSpec(20, 0.864),
    colors: {
      accent: '#d53044',
      accentForeground: '#ffffff',
      background: '#f6f5f6',
      foreground: '#241d1e',
      muted: '#7a6f70',
      border: '#e6e2e3',
      card: '#ffffff',
      sidebarBackground: '#f6f5f6',
      sidebarForeground: '#241d1e',
      error: '#d53044',
      success: '#12b886',
      warning: '#e8820c'
    }
  }
};
const REDUCED_MEDIA = '@media (prefers-reduced-motion: reduce)';

function splitReduced(css: string): { base: string; reduced: string } {
  let base = css;
  let reduced = '';
  for (let at = base.indexOf(REDUCED_MEDIA); at >= 0; at = base.indexOf(REDUCED_MEDIA)) {
    const open = base.indexOf('{', at);
    let end = open + 1;
    for (let depth = 1; depth > 0; end++) {
      if (base[end] === '{') depth++;
      if (base[end] === '}') depth--;
    }
    reduced += base.slice(open + 1, end - 1);
    base = base.slice(0, at) + base.slice(end);
  }
  return { base, reduced };
}

const files = ['semantic.css', 'springs.css'].map((file) => splitReduced(readToken(file)));
const base = files.flatMap((file) => parseRules(file.base));
const reducedMedia = scopeVars(
  files.flatMap((file) => parseRules(file.reduced)),
  ':root:where(:not(.motion-full))'
);
const reducedClass = scopeVars(base, 'html.motion-reduce');
const root = scopeVars(base, ':root');

function vars(
  scheme: Scheme,
  {
    hue,
    pinned,
    highContrast
  }: { hue?: number; pinned?: keyof typeof PINNED; highContrast?: boolean } = {}
) {
  const theme = resolveTheme({ accent: hue === undefined ? {} : { hue } });
  const colors = (at: Scheme) => {
    if (!pinned) return themeVars(theme, at);
    const { spec, colors: overrides } = PINNED[pinned];
    return {
      ...themeVars(theme, at),
      ...generateScales(spec, at, composePalette(spec, at, overrides))
    };
  };
  const out: Vars = { ...root, ...colors('light') };
  if (highContrast) Object.assign(out, scopeVars(base, 'html.contrast-high'));
  if (scheme === 'light') return out;
  Object.assign(out, scopeVars(base, ':root.dark'), colors('dark'));
  if (highContrast) {
    Object.assign(
      out,
      scopeVars(base, 'html.contrast-high'),
      scopeVars(base, 'html.dark.contrast-high')
    );
  }
  return out;
}

function mixOklab(a: string, b: string, weight: number): string {
  const [x, y] = [a, b].map((hex) => {
    const { l, c, h } = hexToOklch(hex);
    const angle = (h * Math.PI) / 180;
    return [l, c * Math.cos(angle), c * Math.sin(angle)];
  });
  const [l, u, v] = x.map((value, i) => value * weight + y[i] * (1 - weight));
  return oklch(l, Math.hypot(u, v), (Math.atan2(v, u) * 180) / Math.PI);
}

function paint(name: string, all: Vars): { hex: string; alpha: number } {
  const value = resolve(`var(${name})`, all);
  if (value.startsWith('max(')) {
    const sum = value
      .replace(/\bcalc\(/g, '(')
      .replace(/([\d.]+)rem\b/g, (_, n: string) => String(Number(n) * 16))
      .replace(/\bround\(\s*up,/g, 'up(');
    return new Function('max', 'up', `return ${sum}`)(
      Math.max,
      (n: number, step: number) => Math.ceil(n / step) * step
    );
  }
  if (value === 'oklch(1 0 0)') return { hex: '#ffffff', alpha: 1 };
  const blend = value.match(/^color-mix\(in oklab, (#[0-9a-f]{6}) (\d+)%, (#[0-9a-f]{6})\)$/);
  if (blend) return { hex: mixOklab(blend[1], blend[3], Number(blend[2]) / 100), alpha: 1 };
  const mix = value.match(/^color-mix\(in oklab, (#[0-9a-f]{6}) (\d+)%, transparent\)$/);
  if (mix) return { hex: mix[1], alpha: Number(mix[2]) / 100 };
  expect(value, name).toMatch(/^#[0-9a-f]{6}$/);
  return { hex: value, alpha: 1 };
}

function low(names: string[], grounds: string[], target: number, all: Vars, label: string) {
  return names.flatMap((name) =>
    grounds.flatMap((ground) => {
      const { hex, alpha } = paint(name, all);
      const ratio = contrastOver(hex, paint(ground, all).hex, alpha);
      return ratio < target ? [`${name} on ${ground} (${label}): ${ratio.toFixed(2)}`] : [];
    })
  );
}

function px(name: string, all: Vars = root): number {
  const value = resolve(`var(${name})`, all);
  if (value.startsWith('max(')) {
    const sum = value
      .replace(/\bcalc\(/g, '(')
      .replace(/([\d.]+)rem\b/g, (_, n: string) => String(Number(n) * 16))
      .replace(/\bround\(\s*up,/g, 'up(');
    return new Function('max', 'up', `return ${sum}`)(
      Math.max,
      (n: number, step: number) => Math.ceil(n / step) * step
    );
  }
  const match = value.match(/^(?:calc\()?([\d.]+)(rem|px)(?: \* ([\d.]+)\))?$/);
  expect(match, `${name}: ${value}`).not.toBeNull();
  return Number(match![1]) * (match![2] === 'rem' ? 16 : 1) * Number(match![3] ?? 1);
}

function ms(value: string | undefined): number | null {
  const match = value?.match(/^(?:calc\()?([\d.]+)ms(?: \* var\(--tempo\)\))?$/);
  return match ? Number(match[1]) : null;
}

function token(name: string): number {
  const value = ms(root[name]);
  expect(value, name).not.toBeNull();
  return value!;
}

function visible(spec: SpringSpec, scale = 1): number {
  const step = 1;
  const { points } = sampleSpring(spec, step, scale);
  return (points.findLastIndex((x) => Math.abs(x - 1) > 0.05) + 1) * step;
}

function overshoot(spec: SpringSpec): number {
  return Math.max(...sampleSpring(spec, 1, 1).points) - 1;
}

function expectBetween(values: Record<string, number>, min: number, max: number) {
  const out = Object.entries(values).filter(([, value]) => value < min || value > max);
  expect(Object.fromEntries(out)).toEqual({});
}

describe('color rules', () => {
  it('R-COLOR-1: text has 4.5:1 on every ground', () => {
    const names = ['--text-default', '--text-muted', '--text-faint', '--text-link'];
    expect(SCHEMES.flatMap((scheme) => low(names, GROUNDS, 4.5, vars(scheme), scheme))).toEqual([]);
  });

  it('R-COLOR-2: status text has 4.5:1 on its tint and the resting grounds', () => {
    expect(
      SCHEMES.flatMap((scheme) =>
        STATUSES.flatMap((kind) =>
          low([`--status-${kind}`], [`--status-${kind}-bg`, ...RESTING], 4.5, vars(scheme), scheme)
        )
      )
    ).toEqual([]);
  });

  it('R-COLOR-3: status fills have 3:1 on the resting grounds', () => {
    const names = STATUSES.map((kind) => `--status-${kind}-solid`);
    expect(SCHEMES.flatMap((scheme) => low(names, RESTING, 3, vars(scheme), scheme))).toEqual([]);
  });

  it('R-COLOR-4: white text has 4.5:1 on the solid fills', () => {
    const fills = ['accent', 'red', 'amber', 'green', 'blue'].flatMap((hue) => [
      `--${hue}-solid`,
      `--${hue}-solid-hover`
    ]);
    expect(
      SCHEMES.flatMap((scheme) => low(['--on-solid'], fills, 4.5, vars(scheme), scheme))
    ).toEqual([]);
  });

  it('R-COLOR-5: borders have 3:1 with high contrast on', () => {
    expect(
      SCHEMES.flatMap((scheme) =>
        low(
          ['--border-default', '--border-strong'],
          GROUNDS,
          3,
          vars(scheme, { highContrast: true }),
          scheme
        )
      )
    ).toEqual([]);
  });

  it('R-COLOR-12: an unchecked control and the focus ring have 3:1 on every ground', () => {
    expect(
      SCHEMES.flatMap((scheme) =>
        [undefined, ...HUES].flatMap((hue) =>
          low(
            [
              '--control-well',
              '--control-well-hover',
              '--control-ring',
              '--control-ring-hover',
              '--focus-ring'
            ],
            GROUNDS,
            3,
            vars(scheme, { hue }),
            `${scheme}, hue ${hue ?? 'default'}`
          )
        )
      )
    ).toEqual([]);
    expect(root['--mark-edge']).toBe('0 0 #0000');
    for (const scheme of SCHEMES)
      expect(vars(scheme, { highContrast: true })['--mark-edge']).toBe(
        'inset 0 0 0 1px var(--border-strong)'
      );
    expect(vars('light', { highContrast: true })['--nav-active-shadow']).toBe('var(--mark-edge)');
    expect(vars('dark', { highContrast: true })['--nav-active-shadow']).toBe('var(--mark-edge)');
    expect(root['--ring-open']).toContain('inset 0 0 0 1.5px var(--control-ring)');
  });

  it('R-COLOR-7: neutral text steps get stronger in order', () => {
    for (const scheme of SCHEMES) {
      const all = vars(scheme);
      const steps = ['--neutral-7', '--neutral-8', '--neutral-9', '--neutral-10'].map((name) =>
        contrastOver(paint(name, all).hex, paint('--bg-app', all).hex)
      );
      expect(steps, scheme).toEqual([...steps].sort((a, b) => a - b));
      expect(new Set(steps).size, scheme).toBe(steps.length);
    }
  });

  it('R-COLOR-9: high contrast keeps faint text at 4.5:1 and never weakens it', () => {
    const themes: { scheme: Scheme; pinned?: keyof typeof PINNED }[] = [
      { scheme: 'light' },
      { scheme: 'dark' },
      { scheme: 'light', pinned: 'cream' },
      { scheme: 'light', pinned: 'light' }
    ];
    const out = themes.flatMap(({ scheme, pinned }) => {
      const label = pinned ?? `default ${scheme}`;
      const off = vars(scheme, { pinned });
      const on = vars(scheme, { pinned, highContrast: true });
      const ratio = (all: Vars, ground: string) =>
        contrastOver(paint('--text-faint', all).hex, paint(ground, all).hex);
      return [
        ...low(['--text-faint'], GROUNDS, 4.5, on, label),
        ...GROUNDS.filter((ground) => ratio(on, ground) < ratio(off, ground)).map(
          (ground) => `weaker on ${ground} (${label})`
        )
      ];
    });
    expect(out).toEqual([]);
  });
});

describe('focus rules', () => {
  it('R-FOCUS-1: the ring is 2px wide at a 2px offset', () => {
    expect(px('--focus-ring-width')).toBe(2);
    expect(px('--focus-ring-offset')).toBe(2);
  });

  it('R-FOCUS-2: the ring has 3:1 on every ground for any accent', () => {
    const names = ['--focus-ring', '--focus-ring-color'];
    expect(
      SCHEMES.flatMap((scheme) =>
        [undefined, ...HUES].flatMap((hue) =>
          low(names, GROUNDS, 3, vars(scheme, { hue }), `${scheme}, hue ${hue ?? 'default'}`)
        )
      )
    ).toEqual([]);
    for (const scheme of SCHEMES) {
      const set = vars(scheme);
      const strong = vars(scheme, { highContrast: true });
      expect(RESTING.filter((ground) => !low(names, [ground], 5, set, scheme).length)).toEqual([]);
      expect(low(names, RESTING, 7, strong, scheme)).toEqual([]);
    }
  });
});

describe('size rules', () => {
  const sizes = [
    ['--control-sm', '--radius-control-sm'],
    ['--control-md', '--radius-control'],
    ['--control-lg', '--radius-control-lg']
  ];

  it('R-SIZE-1: controls are 28, 32 and 40px high', () => {
    expect(sizes.map(([height]) => px(height))).toEqual([28, 32, 40]);
  });

  it('R-RADIUS-1: the role gives the radius', () => {
    const grows = (names: string[]) => {
      const values = names.map((name) => px(`--radius-${name}`));
      expect(values).toEqual([...new Set(values)].sort((a, b) => a - b));
      return values;
    };
    const [markSm, mark, sm, md, lg] = grows([
      'mark-sm',
      'mark',
      'control-sm',
      'control',
      'control-lg'
    ]);
    const [row, data, card, panel, sheet] = grows(['row', 'data', 'card', 'panel', 'sheet']);
    expect(px('--radius-field')).toBe(data);
    expect(px('--radius-strip')).toBe(card);
    expect(px('--radius-floor')).toBe(row);
    const text = rule('R-RADIUS-1');
    expect(text).toContain(`mark ${markSm} and ${mark}, control ${sm}, ${md} and ${lg}`);
    expect(text).toContain(
      `row ${row}, field and data ${data}, card and strip ${card}, panel ${panel}, sheet ${sheet}px`
    );
  });

  it('a radius comes from the height, by one curve', () => {
    for (const [height, radius] of [
      ...sizes,
      ['--control-sm', '--radius-switch-sm'],
      ['--control-lg', '--radius-switch-lg']
    ])
      expect(px(radius), radius).toBeGreaterThanOrEqual(cornerRadius(px(height)));
    expect(root['--radius-tile']).toBe(`${TILE_RATIO * 100}%`);
    for (const size of ['sm', 'md', 'lg'])
      expect(px(`--radius-tile-${size}`), size).toBe(tileRadius(px(`--tile-${size}`)));
    expect(px('--radius-card')).toBe(CORNER.card);
    expect(px('--radius-data')).toBe(CORNER.data);
    expect(px('--radius-row')).toBe(CORNER.row);
  });

  it('R-RADIUS-4: surfaces are nearly round squircles, and capsules are round', () => {
    const css = readToken('semantic.css').split('@supports (corner-shape: superellipse(2))')[1];
    const [, corner] = css.match(/--corner: (.+);/)!;
    const capsule = root['--corner-capsule'];
    expect([corner, capsule]).toEqual([CORNER.shape, 'round']);
    const text = rule('R-RADIUS-4');
    expect(text).toContain(`\`${corner}\``);
    expect(text).toContain(`\`${capsule}\``);
  });

  it('R-RADIUS-5: the sizes it gives are the tokens', () => {
    const text = rule('R-RADIUS-5');
    const list = (names: string[]) => names.map((name) => px(name));
    const [mark, small, ...controls] = list([
      '--radius-mark-sm',
      '--radius-mark',
      '--radius-control-sm',
      '--radius-control',
      '--radius-control-lg'
    ]);
    const [sm, md, lg] = list(['--radius-switch-sm', '--radius-switch', '--radius-switch-lg']);
    expect(text).toContain(
      `16px mark has ${mark}, a 20 to 24px mark ${small}, a checkbox ${px('--radius-check')}`
    );
    expect(text).toContain(
      `28px control ${controls[0]}, a 32 to 40px control ${controls[1]} and a 44px control ${controls[2]}`
    );
    expect(text).toContain(`of 28, 32 or 40px has ${sm}, ${md} or ${lg}`);
    expect(text).toMatch(new RegExp(`a strip of 44 to 46px.* has ${px('--radius-strip')}\\.`));
  });

  it('R-RADIUS-3: a control has fully round ends', () => {
    for (const [height, radius] of sizes) expect(px(radius)).toBeGreaterThanOrEqual(px(height) / 2);
  });
});

describe('type rules', () => {
  const steps = {
    hero: 56,
    display: 32,
    'title-1': 24,
    'title-2': 20,
    'title-3': 17,
    headline: 15,
    body: 14,
    callout: 13,
    subhead: 13,
    footnote: 13,
    caption: 12,
    micro: 11
  };
  const names = Object.keys(steps);

  it('R-TYPE-1: the steps are fixed', () => {
    expect(Object.fromEntries(names.map((name) => [name, px(`--text-${name}`)]))).toEqual(steps);
  });

  it('R-TYPE-2: no step is under 11px', () => {
    const sizes = Object.keys(root).filter(
      (name) => name.startsWith('--text-') && resolve(root[name], root).endsWith('rem')
    );
    expect(sizes.length).toBeGreaterThanOrEqual(names.length);
    for (const name of sizes) expect(px(name), name).toBeGreaterThanOrEqual(11);
  });

  it('R-TYPE-3: line height fits the size', () => {
    const out = names.flatMap((name) => {
      const size = px(`--text-${name}`);
      const ratio = px(`--lh-${name}`) / size;
      const [min, max] = size <= 15 ? [1.27, 1.55] : [1.18, 1.42];
      return ratio < min || ratio > max ? [`${name}: ${ratio.toFixed(2)}`] : [];
    });
    expect(out).toEqual([]);
  });

  it('R-TYPE-4: the Tailwind steps match the tokens', () => {
    const shipped = scopeVars(parseRules(readToken('semantic.css')), ':root');
    const theme = readToken('theme.css');
    for (const name of names) {
      expect(theme).toContain(`--text-${name}: ${shipped[`--text-${name}`]};`);
      expect(theme).toContain(`--text-${name}--line-height: var(--lh-${name});`);
    }
  });

  const semantic = parseRules(readToken('semantic.css'));
  const regular = scopeVars(semantic, ':root');
  const compact = { ...regular, ...scopeVars(semantic, "[data-density='compact']") };
  const number = (name: string, vars: Record<string, string>) =>
    parseFloat(resolve(`var(${name})`, vars));
  const FITTED = [
    'packages/ui/src/components/content/Avatar.svelte: font-size: max(40cqi, 0.5625rem)',
    'packages/ui/src/components/shell/AuthShell.svelte: font-size: clamp(calc(var(--text-display) * 0.875), 2.7vw, calc(var(--text-display) * 1.3125))',
    'packages/ui/src/components/shell/SetupScene.svelte: font-size: 96px',
    'packages/ui/src/components/shell/SetupScene.svelte: letter-spacing: -0.05em',
    'packages/ui/src/components/shell/SpotlightSearch.svelte: font-size: 1em'
  ];
  const STEPS = [
    'display',
    'title-1',
    'title-2',
    'title-3',
    'headline',
    'body',
    'callout',
    'footnote',
    'micro'
  ];

  it('R-TYPE-7: no size, weight or tracking is a number', () => {
    const files = globSync(
      ['packages/ui/src/**/*.{svelte,css}', 'apps/ui-docs/src/**/*.{svelte,css}'],
      {
        cwd: ROOT
      }
    ).filter((file) => !file.startsWith('packages/ui/src/tokens/'));
    expect(files.length).toBeGreaterThan(200);
    const found = files.flatMap((file) =>
      rawStyles(readFileSync(ROOT + file, 'utf8'), file)
        .filter((raw) => raw.key === 'rawType')
        .map((raw) => `${file}: ${raw.prop}: ${raw.value}`)
    );
    expect(found.sort()).toEqual(FITTED);
  });

  it('R-TYPE-8: tracking tightens as the size grows', () => {
    for (const vars of [regular, compact]) {
      const tracks = STEPS.map((step) => number(`--track-${step}`, vars));
      const titles = tracks.slice(0, STEPS.indexOf('headline'));
      expect(titles).toEqual([...titles].sort((a, b) => a - b));
      expect(Math.max(...tracks)).toBeLessThanOrEqual(0);
      expect(tracks[0]).toBeLessThan(0);
    }
  });

  it('R-TYPE-9: compact is one step down, and never under 11px', () => {
    for (const step of STEPS) {
      const size = number(`--text-${step}`, compact) * 16;
      const ratio = number(`--lh-${step}`, compact) / number(`--text-${step}`, compact);
      expect(size, step).toBeGreaterThanOrEqual(11);
      if (step !== 'micro') expect(size, step).toBeLessThan(number(`--text-${step}`, regular) * 16);
      expect(ratio, step).toBeGreaterThanOrEqual(1.27);
      expect(ratio, step).toBeLessThanOrEqual(1.55);
    }
  });
});

describe('spacing rules', () => {
  const WIDE = [768, 1280].map((width) =>
    scopeVars(mediaRules(readToken('semantic.css'), `width >= ${width / 16}rem`), 'html:root')
  );
  const [tablet, desktop] = WIDE.map((_, i) => Object.assign({}, root, ...WIDE.slice(0, i + 1)));

  it('R-SPACE-1: the spacing steps are the ten it lists', () => {
    const steps = Object.keys(root).filter((name) => /^--space-\d+$/.test(name));
    const sizes = steps.map((name) => px(name)).sort((a, b) => a - b);
    expect(sizes).toEqual([4, 8, 12, 16, 20, 24, 32, 40, 48, 64]);
    for (const name of steps) expect(px(name), name).toBe(Number(name.slice(8)) * 4);
    expect(rule('R-SPACE-1')).toContain(
      `one of ten steps: ${sizes.slice(0, -1).join(', ')} and ${sizes.at(-1)}px`
    );
  });

  it('R-SPACE-3: the row heights it gives are the tokens', () => {
    const names = ['--row-menu', '--row-table', '--row-list', '--row-list-lg'];
    const [menu, table, list, large] = names.map((name) => px(name));
    const text = rule('R-SPACE-3');
    expect(text).toContain(
      `${menu}px high in menus and sidebars, ${table} in tables, ${list} in lists and ${large} with`
    );
    expect(text).toContain(names.map((name) => `\`${name}\``).join(', '));
    const touch = {
      ...root,
      ...scopeVars(mediaRules(readToken('semantic.css'), 'pointer: coarse'), 'html:root')
    };
    const least = Number(text.match(/On touch it's (\d+) or more/)![1]);
    for (const name of names) expect(px(name, touch), name).toBeGreaterThanOrEqual(least);
  });

  it('R-SPACE-5: every named gap has the size it gives', () => {
    const written = [...rule('R-SPACE-5').matchAll(/`(--gap-[\w-]+)` (\d+)/g)];
    const gaps = Object.keys(root).filter((name) => name.startsWith('--gap-'));
    expect(Object.fromEntries(written.map(([, name, size]) => [name, Number(size)]))).toEqual(
      Object.fromEntries(gaps.map((name) => [name, px(name)]))
    );
  });

  it('R-SPACE-6: the page edges it gives are the tokens', () => {
    const text = rule('R-SPACE-6');
    const [small, medium, large] = [root, tablet, desktop].map((all) => px('--page-gutter', all));
    expect(text).toContain(
      `\`--page-gutter\`: ${small}px, ${medium} from 768 and ${large} from 1280`
    );
    for (const name of ['--nav-width', '--nav-width-collapsed', '--nav-pad', '--bar-height'])
      expect(text).toContain(`\`${name}\` ${px(name)}`);
  });

  it('R-LAYOUT-3: the card padding it gives is the tokens', () => {
    const text = rule('R-LAYOUT-3');
    for (const all of [root, tablet, desktop])
      expect(text).toContain(`\`--card-pad\` ${px('--card-pad', all)} for every card`);
    for (const all of [root, tablet, desktop])
      expect(text).toContain(
        `\`--card-pad-lg\` ${px('--card-pad-lg', all)} for dialogs and sheets`
      );
    expect(text).toContain(`radius x ${root['--inset-ratio']}`);
  });
});

describe('motion rules', () => {
  it('R-MOTION-1: feedback takes at most 160ms', () => {
    expectBetween(
      {
        press: visible(SPRINGS.press),
        '--dur-fast': token('--dur-fast'),
        '--fade-in': token('--fade-in'),
        '--fade-out': token('--fade-out')
      },
      50,
      160
    );
  });

  it('R-MOTION-2: small moves take 120 to 250ms', () => {
    const { settle, track, pop, snap, lift, bounce, morph, glide } = SPRINGS;
    expectBetween(
      {
        settle: visible(settle),
        track: visible(track),
        pop: visible(pop),
        snap: visible(snap),
        lift: visible(lift),
        bounce: visible(bounce),
        morph: visible(morph),
        glide: visible(glide),
        '--dur-base': token('--dur-base')
      },
      120,
      250
    );
  });

  it('R-MOTION-3: panels take 180 to 320ms', () => {
    expectBetween(
      {
        sheet: visible(SPRINGS.sheet),
        'sheet, longest': visible(SPRINGS.sheet, PACE.max),
        '--fade-long': token('--fade-long')
      },
      180,
      320
    );
  });

  it('R-MOTION-4: nothing takes more than 500ms', () => {
    expectBetween(
      Object.fromEntries(Object.entries(SPRINGS).map(([name, spec]) => [name, visible(spec)])),
      0,
      500
    );
  });

  it('R-MOTION-5: leaving is faster than entering', () => {
    const slow = Object.entries(SPRINGS).flatMap(([name, spec]) => [
      ...(visible(exitSpec(spec)) < visible(spec) ? [] : [`${name} to the eye`]),
      ...(token(`--spring-${name}-exit-duration`) < token(`--spring-${name}-duration`)
        ? []
        : [`--spring-${name}`])
    ]);
    if (token('--fade-out') >= token('--fade-in')) slow.push('--fade-out');
    expect(slow).toEqual([]);
  });

  it('R-MOTION-6: springs barely overshoot, and exits never do', () => {
    for (const [name, spec] of Object.entries(SPRINGS)) {
      expect(overshoot(spec), name).toBeLessThanOrEqual(name === 'bouncy' ? 0.05 : 0.03);
      expect(overshoot(exitSpec(spec)), `${name} exit`).toBeLessThanOrEqual(0.001);
    }
  });

  it('R-MOTION-17: the press scales it gives are the ones used', () => {
    const { control, text, row, tile, card } = LIFT;
    expect(rule('R-MOTION-17')).toContain(
      `scales a control to ${control.press}, a row to ${row.press} and a card to ${card.press}`
    );
    expect([text.press, tile.press]).toEqual([control.press, card.press]);
  });
});

describe('reduced motion rules', () => {
  const durations = Object.keys(root).filter((name) => ms(root[name]) !== null);
  const scopes = { class: reducedClass, media: reducedMedia };

  it('R-REDUCED-1: every duration has a reduced value', () => {
    for (const name of ['--dur-fast', '--fade-in', '--spring-snap-duration']) {
      expect(durations).toContain(name);
    }
    for (const [scope, reduced] of Object.entries(scopes)) {
      expect(
        durations.filter((name) => ms(reduced[name]) === null),
        scope
      ).toEqual([]);
    }
  });

  it('R-REDUCED-2: reduced durations are short and never longer than the full ones', () => {
    for (const [scope, reduced] of Object.entries(scopes)) {
      const long = durations.filter((name) => {
        const value = ms(reduced[name]);
        return value !== null && value > Math.min(150, token(name));
      });
      expect(long, scope).toEqual([]);
    }
  });

  it('R-REDUCED-3: reduced springs use a plain ease', () => {
    for (const reduced of Object.values(scopes)) {
      for (const name of Object.keys(SPRINGS)) {
        expect(reduced[`--spring-${name}`]).toBe('ease');
        expect(reduced[`--spring-${name}-exit`]).toBe('ease');
      }
    }
  });
});

describe('docs/rules.md', () => {
  const here = import.meta.dirname;
  const doc = readFileSync(join(here, '..', 'docs', 'rules.md'), 'utf8');
  const ids = [...doc.matchAll(/^- \*\*(R-[A-Z]+-\d+)\*\*( \[tested\])?/gm)];

  it('gives every rule its own ID', () => {
    const all = ids.map((match) => match[1]);
    expect(all.length).toBeGreaterThan(0);
    expect(new Set(all).size).toBe(all.length);
  });

  it('marks exactly the rules this file tests', () => {
    const source = readFileSync(join(here, 'rules.test.ts'), 'utf8');
    const tested = [...source.matchAll(/it\('(R-[A-Z]+-\d+):/g)].map((match) => match[1]);
    expect(
      ids
        .filter((match) => match[2])
        .map((match) => match[1])
        .sort()
    ).toEqual(tested.sort());
  });
});
