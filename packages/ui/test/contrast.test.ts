import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ansiParts } from '../src/components/data/ansi';
import {
  contrastRatio,
  hexToOklch,
  hexToRgb,
  luminance,
  oklch,
  rgbToHex
} from '../src/tokens/color';
import { MATERIAL_STRENGTH, materialVars, type Material } from '../src/tokens/materials';
import { generateScales } from '../src/tokens/scales';
import { PALETTE_PRESETS, type Scheme } from '../src/tokens/spec';
import { DEFAULT_THEME, accentVars, resolveTheme, themeVars } from '../src/tokens/theme';
import { mediaRules, parseRules, readToken, resolve, scopeVars, type Rule } from './css';

type Vars = Record<string, string>;
type Color = { hex: string; alpha: number };
type Theme = { name: string; scales: Record<Scheme, Vars> };

const SCHEMES: Scheme[] = ['light', 'dark'];
const MATERIALS: Material[] = ['thin', 'regular', 'thick', 'chrome'];
const TINTS = MATERIAL_STRENGTH;
const BLUR: Record<Material, string> = {
  thin: '12px',
  regular: '20px',
  thick: '32px',
  chrome: '24px'
};
const SATURATION: Record<Scheme, string> = { light: '180%', dark: '150%' };
const groundOf = (material: Material, scheme: Scheme) =>
  scheme === 'dark' && (material === 'thick' || material === 'chrome')
    ? '--bg-surface'
    : '--bg-raised';
const PRESS = 0.11;
const RINGS = ['--focus-ring', '--focus-ring-color'];

const both = (scales: (scheme: Scheme) => Vars): Record<Scheme, Vars> => ({
  light: scales('light'),
  dark: scales('dark')
});
const themed = (scales: Vars, scheme: Scheme): Vars => ({
  ...scales,
  ...materialVars(scales, scheme)
});
const PRESETS: Theme[] = PALETTE_PRESETS.map(({ name, spec }) => ({
  name,
  scales: both((scheme) => themed(generateScales(spec, scheme), scheme))
}));
const DEFAULT: Theme = {
  name: 'Default',
  scales: both((scheme) => accentVars(DEFAULT_THEME, scheme))
};
const HUES = Array.from({ length: 24 }, (_, i) => i * 15);
const sweep = (vividness: number, tint: number): Theme[] =>
  HUES.map((hue) => ({
    name: `Hue ${hue}, vividness ${vividness}, tint ${tint}`,
    scales: both((scheme) => themeVars(resolveTheme({ accent: { hue, vividness }, tint }), scheme))
  }));

const STATUSES = ['success', 'warning', 'error', 'info', 'neutral', 'progress', 'deploy'];
const TONES = ['--text-faint', '--text-link', ...STATUSES.map((kind) => `--status-${kind}`)];
const BACKDROPS = [
  '--bg-app',
  '--accent',
  '--accent-solid',
  ...STATUSES.map((kind) => `--status-${kind}-solid`)
];
const STEPS = ['00', '40', '80', 'bf', 'ff'];
const CUBE = STEPS.flatMap((r) => STEPS.flatMap((g) => STEPS.map((b) => `#${r}${g}${b}`)));

const semanticCss = readToken('semantic.css');
const materialsCss = readToken('materials.css');
const semantic = parseRules(semanticCss);
const materials = parseRules(materialsCss);
const SOLID_WHEN = [
  'prefers-reduced-transparency: reduce',
  'prefers-contrast: more',
  'forced-colors: active'
];
const solidMedia = mediaRules(materialsCss, SOLID_WHEN.join('), ('));
const unsupported = parseRules(
  materialsCss.slice(materialsCss.indexOf('@supports not (backdrop-filter: blur(1px))'))
);

function scoped(rules: Rule[], scheme: Scheme, light: string, dark: string): Vars {
  return {
    ...scopeVars(rules, light),
    ...(scheme === 'dark' ? scopeVars(rules, dark) : {})
  };
}

function baseVars(scheme: Scheme, { scales }: Theme = DEFAULT): Vars {
  return {
    ...scales.light,
    ...scoped(semantic, scheme, ':root', ':root.dark'),
    ...scales[scheme],
    ...scoped(materials, scheme, ':root', ':root.dark')
  };
}

const FALLBACKS: Record<string, (scheme: Scheme) => Vars> = {
  'html.reduce-transparency': () => scopeVars(materials, 'html:root.reduce-transparency'),
  'html.contrast-high': (scheme) => ({
    ...scoped(semantic, scheme, 'html.contrast-high', 'html.dark.contrast-high'),
    ...scopeVars(materials, 'html:root.contrast-high')
  }),
  'prefers-reduced-transparency': () => scopeVars(solidMedia, 'html:root:root'),
  'prefers-contrast': (scheme) => ({
    ...scoped(
      mediaRules(semanticCss, 'prefers-contrast: more'),
      scheme,
      'html:root',
      'html:root.dark'
    ),
    ...scopeVars(mediaRules(materialsCss, 'prefers-contrast: more'), 'html:root:root'),
    ...scopeVars(solidMedia, 'html:root:root')
  }),
  'no backdrop-filter': () => scopeVars(unsupported, 'html:root:root')
};
const HIGH_CONTRAST = ['html.contrast-high', 'prefers-contrast'];

function splitArgs(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '(') depth++;
    else if (body[i] === ')') depth--;
    else if (body[i] === ',' && depth === 0) {
      parts.push(body.slice(start, i).trim());
      start = i + 1;
    }
  }
  return [...parts, body.slice(start).trim()];
}

function mix(a: string, b: string, weight: number): string {
  const [p, q] = [a, b].map((hex) => {
    const { l, c, h } = hexToOklch(hex);
    const rad = (h * Math.PI) / 180;
    return { l, a: c * Math.cos(rad), b: c * Math.sin(rad) };
  });
  const at = (from: number, to: number) => from * weight + to * (1 - weight);
  const [l, x, y] = [at(p.l, q.l), at(p.a, q.a), at(p.b, q.b)];
  return oklch(l, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI);
}

function parseColor(value: string): Color {
  if (value === 'black') return { hex: '#000000', alpha: 1 };
  if (/^#[0-9a-f]{6}$/.test(value)) return { hex: value, alpha: 1 };
  const lch = value.match(/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/);
  if (lch) return { hex: oklch(Number(lch[1]), Number(lch[2]), Number(lch[3])), alpha: 1 };
  const mixed = value.match(/^color-mix\(\s*in (oklab|srgb), (.+?)\s*\)$/);
  if (!mixed) throw new Error(`Can't read the color ${value}`);
  const [first, second] = splitArgs(mixed[2]);
  const [, inner, percent] = first.match(/^(.+) ([\d.]+)%$/) ?? [];
  if (!inner) throw new Error(`Can't read the color ${value}`);
  const from = parseColor(inner);
  if (second === 'transparent') return { ...from, alpha: from.alpha * (Number(percent) / 100) };
  const under = parseColor(second).hex;
  const weight = Number(percent) / 100;
  return {
    hex:
      mixed[1] === 'srgb' ? over({ ...from, alpha: weight }, under) : mix(from.hex, under, weight),
    alpha: 1
  };
}

const token = (name: string, vars: Vars) => parseColor(resolve(`var(${name})`, vars));

function over({ hex, alpha }: Color, backdrop: string): string {
  const [top, under] = [hexToRgb(hex), hexToRgb(backdrop)];
  return rgbToHex({
    r: top.r * alpha + under.r * (1 - alpha),
    g: top.g * alpha + under.g * (1 - alpha),
    b: top.b * alpha + under.b * (1 - alpha)
  });
}

function backdrops(vars: Vars): [string, string][] {
  return [
    ['white', '#ffffff'],
    ['black', '#000000'],
    ...BACKDROPS.map((name): [string, string] => [name, token(name, vars).hex]),
    ...CUBE.map((hex): [string, string] => [hex, hex])
  ];
}

const halfWay = (tone: string) => `color-mix(in oklab, var(${tone}) 50%, var(--text-default))`;

function textTones(material: Material, pressed: boolean): Record<string, string> {
  const own = {
    default: `var(--material-${material}-text)`,
    muted: `var(--material-${pressed && material === 'thick' ? 'regular' : material}-text-muted)`
  };
  if (material === 'thin') return own;
  const mixed = pressed || material !== 'thick';
  return {
    ...own,
    ...Object.fromEntries(TONES.map((tone) => [tone, mixed ? halfWay(tone) : `var(${tone})`]))
  };
}

const glassRule = scopeVars(materials, "[data-material='chrome']");
const thinRule = scopeVars(materials, "[data-material='thin']");

function iconTones(material: Material): Record<string, string> {
  const own: Record<string, string> = { default: `var(--material-${material}-text)` };
  if (material === 'thin')
    return {
      ...own,
      ...Object.fromEntries(RINGS.map((name) => [name, thinRule[name] ?? `var(${name})`]))
    };
  const ring = glassRule['--focus-ring'];
  if (material !== 'thick') own.ring = ring;
  const marks = [
    ...(material === 'thick' ? ['--focus-ring-color'] : []),
    ...STATUSES.map((kind) => `--status-${kind}`)
  ];
  return { ...own, ...Object.fromEntries(marks.map((name) => [name, `var(${name})`])) };
}

function grounds(material: Material, vars: Vars, wash: number) {
  const tint = token(`--material-${material}-tint`, vars);
  const ink = { ...token('--ink', vars), alpha: wash };
  return backdrops(vars).map(([backdrop, under]) => {
    const ground = over(tint, under);
    return { backdrop, light: luminance(wash ? over(ink, ground) : ground) };
  });
}

function failures(
  label: string,
  material: Material,
  vars: Vars,
  tones: Record<string, string>,
  need: number,
  wash = 0
): string[] {
  const under = grounds(material, vars, wash);
  return Object.entries(tones).flatMap(([tone, value]) => {
    const color = parseColor(resolve(value, vars));
    expect(color.alpha, `${label}, ${material}, ${tone} is opaque`).toBe(1);
    const light = luminance(color.hex);
    let worst = { ratio: Infinity, backdrop: '' };
    for (const ground of under) {
      const ratio = (Math.max(light, ground.light) + 0.05) / (Math.min(light, ground.light) + 0.05);
      if (ratio < worst.ratio) worst = { ratio, backdrop: ground.backdrop };
    }
    if (worst.ratio >= need) return [];
    const state = wash ? ' pressed' : '';
    const ratio = Math.floor(worst.ratio * 100) / 100;
    return [
      `${label}, ${material}${state}, ${tone.replace(/^--/, '')}, ${ratio}:1 of ${need}:1 over ${worst.backdrop}`
    ];
  });
}

function textFailures(label: string, material: Material, vars: Vars): string[] {
  return [
    ...failures(label, material, vars, textTones(material, false), 4.5),
    ...failures(label, material, vars, textTones(material, true), 4.5, PRESS)
  ];
}

function allFailures(label: string, vars: Vars): string[] {
  return MATERIALS.flatMap((material) => [
    ...textFailures(label, material, vars),
    ...failures(label, material, vars, iconTones(material), 3)
  ]);
}

function withTint(vars: Vars, material: Material, percent: number): Vars {
  const { hex } = token(`--material-${material}-tint`, vars);
  return {
    ...vars,
    [`--material-${material}-tint`]: `color-mix(in oklab, ${hex} ${percent}%, transparent)`
  };
}

describe('materials', () => {
  it('ships the blur, saturation, tint and edge from DESIGN.md', () => {
    for (const scheme of SCHEMES) {
      const vars = baseVars(scheme);
      for (const material of MATERIALS) {
        const name = `${material} (${scheme})`;
        expect(resolve(`var(--material-${material}-filter)`, vars), name).toBe(
          `blur(${BLUR[material]}) saturate(${SATURATION[scheme]})`
        );
        const tint = token(`--material-${material}-tint`, vars);
        expect(tint.hex, name).toBe(token(groundOf(material, scheme), vars).hex);
        expect(tint.alpha, name).toBeCloseTo(TINTS[scheme][material] / 100);
        expect(resolve(`var(--material-${material}-border)`, vars), name).toBe(
          material === 'chrome' ? resolve('var(--border-default)', vars) : 'transparent'
        );
      }
    }
  });

  const groups: Record<string, Theme[]> = {
    'the default theme': [DEFAULT],
    'every preset': PRESETS
  };
  for (const vividness of [DEFAULT_THEME.accent.vividness, 0, 1]) {
    for (const tint of [0, 1]) {
      groups[`every hue at vividness ${vividness}, tint ${tint}`] = sweep(vividness, tint);
    }
  }
  for (const [group, themes] of Object.entries(groups)) {
    it(`keeps text at 4.5:1 and icons at 3:1 over any backdrop: ${group}`, () => {
      expect(
        themes.flatMap((theme) =>
          SCHEMES.flatMap((scheme) =>
            allFailures(`${theme.name}, ${scheme}`, baseVars(scheme, theme))
          )
        )
      ).toEqual([]);
    });
  }

  it('raises the tint only for a theme that needs it, and no further', () => {
    const raised: Record<string, string> = {};
    for (const theme of [DEFAULT, ...PRESETS]) {
      for (const scheme of SCHEMES) {
        const vars = {
          ...baseVars(scheme, theme),
          ...materialVars(theme.scales[scheme], scheme)
        };
        for (const material of MATERIALS) {
          const strength = parseFloat(vars[`--material-${material}-strength`]);
          const lowest = TINTS[scheme][material];
          if (strength === lowest) continue;
          const name = `${theme.name}, ${scheme}, ${material}`;
          raised[name] = `${lowest} to ${strength}`;
          const weaker = withTint(vars, material, strength - 2);
          expect(textFailures(name, material, weaker), name).not.toEqual([]);
        }
      }
    }
    expect(raised).toEqual({ 'Sunset, light, thin': '60 to 62' });
  });

  it('draws both focus rings in the default text color on thin', () => {
    for (const ring of RINGS) expect(thinRule[ring], ring).toBe('var(--text-default)');
  });

  it('catches a tint that is lowered too far', () => {
    for (const scheme of SCHEMES) {
      for (const material of MATERIALS) {
        const weak = withTint(baseVars(scheme), material, TINTS[scheme][material] - 8);
        expect(textFailures(scheme, material, weak), `${material} (${scheme})`).not.toEqual([]);
      }
    }
  });
});

const cases = [DEFAULT, ...PRESETS].flatMap((theme) =>
  SCHEMES.map((scheme): [Theme, Scheme] => [theme, scheme])
);

describe('solid fallback', () => {
  for (const [when, fallback] of Object.entries(FALLBACKS)) {
    it(`is opaque with no blur: ${when}`, () => {
      for (const [theme, scheme] of cases) {
        const vars = { ...baseVars(scheme, theme), ...fallback(scheme) };
        expect(allFailures(`${theme.name}, ${scheme}`, vars)).toEqual([]);
        for (const material of MATERIALS) {
          const name = `${theme.name}, ${scheme}, ${material}`;
          expect(resolve(`var(--material-${material}-filter)`, vars), name).toBe('none');
          expect(token(`--material-${material}-tint`, vars), name).toEqual({
            hex: token(groundOf(material, scheme), vars).hex,
            alpha: 1
          });
        }
      }
    });
  }

  it('uses system colors in forced colors', () => {
    const forced = scopeVars(mediaRules(semanticCss, 'forced-colors: active'), 'html:root:root');
    const vars = { ...baseVars('dark'), ...forced, ...scopeVars(solidMedia, 'html:root:root') };
    for (const material of MATERIALS) {
      const read = (part: string) => resolve(`var(--material-${material}-${part})`, vars);
      expect([read('filter'), read('tint'), read('border'), read('text')]).toEqual([
        'none',
        'Canvas',
        'CanvasText',
        'CanvasText'
      ]);
    }
  });

  it('reaches a nested scheme too', () => {
    for (const [rules, root] of [
      [materials, 'html:root.reduce-transparency'],
      [semantic, 'html:root.reduce-transparency'],
      [materials, 'html:root.contrast-high'],
      [solidMedia, 'html:root:root'],
      [mediaRules(materialsCss, 'prefers-contrast: more'), 'html:root:root'],
      [unsupported, 'html:root:root']
    ] as const) {
      const own = scopeVars(rules, root);
      expect(own, root).not.toEqual({});
      expect(scopeVars(rules, `${root} [data-scheme]`), root).toEqual(own);
    }
  });
});

describe('high contrast', () => {
  for (const when of HIGH_CONTRAST) {
    it(`keeps text at 7:1 and the border at 3:1: ${when}`, () => {
      for (const [theme, scheme] of cases) {
        const vars = { ...baseVars(scheme, theme), ...FALLBACKS[when](scheme) };
        const label = `${theme.name}, ${scheme}`;
        for (const material of MATERIALS) {
          const own = {
            default: `var(--material-${material}-text)`,
            muted: `var(--material-${material}-text-muted)`
          };
          const border = { border: `var(--material-${material}-border)` };
          expect(failures(label, material, vars, own, 7)).toEqual([]);
          expect(failures(label, material, vars, border, 3)).toEqual([]);
        }
      }
    });
  }
});

const SYNTAX = [
  'keyword',
  'string',
  'number',
  'literal',
  'key',
  'tag',
  'heading',
  'comment',
  'punct'
].map((kind) => `--syntax-${kind}`);
const LINE_TINTS = ['marked', 'added', 'removed', 'warn', 'error'].map((kind) => `--tint-${kind}`);
const LEVELS: Record<string, { text: string; rows: string[] }> = {
  debug: { text: '--console-dim', rows: ['--console-quiet'] },
  info: { text: '--on-level-info', rows: ['--console-quiet'] },
  warn: { text: '--on-level-warn', rows: ['--tint-warn'] },
  error: { text: '--on-level-error', rows: ['--tint-error'] }
};

function codeFailures(label: string, vars: Vars): string[] {
  const ground = token('--console-bg', vars).hex;
  const low: string[] = [];
  const check = (tone: string, under: string, where: string) => {
    const [a, b] = [token(tone, vars).hex, under].map(luminance);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) low.push(`${label}, ${tone} on ${where}, ${ratio.toFixed(2)}:1`);
  };
  const tones = ['--console-text', '--console-dim', ...SYNTAX];
  for (const tone of tones) check(tone, ground, 'the code');
  for (const tint of LINE_TINTS)
    for (const tone of tones) check(tone, over(token(tint, vars), ground), tint);
  for (const [level, { text, rows }] of Object.entries(LEVELS))
    for (const row of [null, ...rows]) {
      const line = row ? over(token(row, vars), ground) : ground;
      check(text, over(token(`--level-${level}`, vars), line), `a ${level} badge`);
    }
  return low;
}

const ROWS = [
  '--console-quiet',
  '--tint-warn',
  '--tint-warn-hover',
  '--tint-error',
  '--tint-error-hover',
  '--tint-selected'
];
const CODES = [
  ...Array.from({ length: 256 }, (_, i) => `5;${i}`),
  ...['255;135;0', '1;2;3', '0;0;139', '255;255;224', '46;160;67', '128;128;129'].map(
    (rgb) => `2;${rgb}`
  )
];
const ansi = (code: string) => ansiParts(`${String.fromCharCode(27)}[${code}mtext`)[0];
const FRONTS = [
  ...new Set(
    CODES.map((code) => {
      const { color, tone } = ansi(`38;${code}`);
      if (color) return color;
      return tone === 'dim' ? 'var(--console-dim)' : `var(--ansi-${tone})`;
    }).filter((color) => color !== 'var(--ansi-undefined)')
  )
];
const ANSI_FILLS = [...new Set(CODES.map((code) => ansi(`48;${code}`).fill!))];

function ansiFailures(label: string, vars: Vars): string[] {
  const read = (value: string) => parseColor(resolve(value, vars));
  const ground = token('--console-bg', vars).hex;
  const rows = [ground, ...ROWS.map((row) => over(token(row, vars), ground))];
  const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const text = luminance(token('--console-text', vars).hex);
  const lights = rows.map(luminance);
  return [
    ...FRONTS.filter((front) => {
      const light = luminance(read(front).hex);
      return lights.some((row) => ratio(light, row) < 4.5);
    }),
    ...ANSI_FILLS.filter((fill) => {
      const tint = read(fill);
      return rows.some((row) => ratio(text, luminance(over(tint, row))) < 4.5);
    })
  ].map((color) => `${label}: ${color}`);
}

describe('code and logs', () => {
  it('keeps every syntax color, line tint and level badge at 4.5:1', () => {
    const themes = [DEFAULT, ...PRESETS, ...sweep(1, 1)];
    const low = SCHEMES.flatMap((scheme) =>
      themes.flatMap((theme) => {
        const vars = baseVars(scheme, theme);
        return [
          ...codeFailures(`${theme.name}, ${scheme}`, vars),
          ...HIGH_CONTRAST.flatMap((name) =>
            codeFailures(`${theme.name}, ${scheme}, ${name}`, {
              ...vars,
              ...FALLBACKS[name](scheme)
            })
          )
        ];
      })
    );
    expect(low).toEqual([]);
  });

  it('keeps every terminal color at 4.5:1 on every log row, and text on every fill', () => {
    const themes = [DEFAULT, ...PRESETS, ...sweep(1, 1)];
    const low = SCHEMES.flatMap((scheme) =>
      themes.flatMap((theme) =>
        ['', ...HIGH_CONTRAST].flatMap((name) =>
          ansiFailures(`${theme.name}, ${scheme}, ${name}`, {
            ...baseVars(scheme, theme),
            ...(name ? FALLBACKS[name](scheme) : {})
          })
        )
      )
    );
    expect(low.slice(0, 20)).toEqual([]);
  });
});

const GROUNDS = ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sunken'];
const FILLS = [
  'neutral',
  'accent',
  'success',
  'warning',
  'error',
  'info',
  'violet',
  'idle',
  'success-soft',
  'warning-soft'
];

function ratioOf(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const trackCss = readFileSync(
  new URL('../src/components/content/ProgressTrack.svelte', import.meta.url),
  'utf8'
);
const progressTracks = [...trackCss.matchAll(/--progress-track: ([^;]+);/g)].map(
  ([, value]) => value
);

const progressPlain = trackCss.match(/--progress-neutral: ([^;]+);/)![1];

function progressFailures(label: string, vars: Vars): string[] {
  return GROUNDS.flatMap((name) => {
    const ground = token(name, vars).hex;
    const well = over(parseColor(resolve(progressTracks[0], vars)), ground);
    const mark = token('--progress-mark', vars).hex;
    const pairs: [string, string, string][] = [
      ['threshold on the page', mark, ground],
      ['threshold on the track', mark, well],
      ...FILLS.flatMap((tone): [string, string, string][] => {
        const fill =
          tone === 'neutral'
            ? parseColor(resolve(progressPlain, vars)).hex
            : token(`--progress-${tone}`, vars).hex;
        return [
          [`${tone} on the page`, fill, ground],
          [`${tone} on its track`, fill, well]
        ];
      })
    ];
    return pairs
      .map(([pair, a, b]) => ({ pair, ratio: ratioOf(a, b) }))
      .filter(({ ratio }) => ratio < 3)
      .map(({ pair, ratio }) => `${label}, ${pair}, ${ratio.toFixed(2)}:1 over ${name}`);
  });
}

const islandCss = readFileSync(
  new URL('../src/components/activity/LiveIsland.svelte', import.meta.url),
  'utf8'
);
const islandWell = islandCss.match(/--progress-well: ([^;]+);/)![1];
const islandTones = [
  ...islandCss.matchAll(/--(progress-(?!well|ground|mark)[\w-]+|island-ok|island-bad): ([^;]+);/g)
];

describe('progress', () => {
  it("draws the bar and the ring on one track, main's pressed grey", () => {
    expect(progressTracks).toHaveLength(2);
    expect(new Set(progressTracks).size).toBe(1);
    expect(progressTracks[0]).toContain('var(--bg-active) 90%');
    expect(trackCss).not.toContain('--progress-tint');
    expect(trackCss.match(/var\(--progress-well, var\(--progress-track\)\)/g)).toHaveLength(2);
    expect(progressPlain).toBe('var(--neutral-8)');
  });

  it('keeps every state at 3:1 on each material', () => {
    const low = cases.flatMap(([theme, scheme]) =>
      MATERIALS.flatMap((material) => {
        const outer = baseVars(scheme, theme);
        const base = Object.fromEntries(
          Object.entries(outer).map(([name, value]) => [name, resolve(value, outer)])
        );
        const vars = { ...base, ...scopeVars(materials, `[data-material='${material}']`) };
        const tones = Object.fromEntries(FILLS.map((tone) => [tone, `var(--progress-${tone})`]));
        const label = `${theme.name}, ${scheme}`;
        return failures(label, material, vars, tones, 3);
      })
    );
    expect(low).toEqual([]);
  });

  it('keeps every fill on the island at 3:1 on its track', () => {
    expect(islandTones.length).toBeGreaterThan(8);
    for (const [theme, scheme] of cases) {
      const vars = {
        ...baseVars(scheme, theme),
        ...Object.fromEntries(islandTones.map(([, name, value]) => [`--${name}`, value]))
      };
      const ground = token('--island-fill', vars).hex;
      const track = over(parseColor(resolve(islandWell, vars)), ground);
      for (const [, name] of islandTones) {
        const ratio = ratioOf(token(`--${name}`, vars).hex, track);
        expect(ratio, `${theme.name}, ${scheme}, ${name}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('keeps the bar over a picture at 3:1 on its track', () => {
    const low: string[] = [];
    for (const scheme of SCHEMES) {
      const vars = baseVars(scheme, DEFAULT);
      for (const picture of CUBE) {
        const track = over(token('--on-media-track', vars), picture);
        const fill = token('--on-media', vars).hex;
        if (contrastRatio(fill, track) < 3) low.push(`${scheme}, fill over ${picture}`);
      }
    }
    expect(low).toEqual([]);
  });

  it('keeps the bar shape and every state color at 3:1 on the page and the track', () => {
    expect(
      cases.flatMap(([theme, scheme]) =>
        progressFailures(`${theme.name}, ${scheme}`, baseVars(scheme, theme))
      )
    ).toEqual([]);
  });

  it('keeps them at 3:1 for every accent hue', () => {
    expect(
      sweep(DEFAULT_THEME.accent.vividness, 0).flatMap((theme) =>
        SCHEMES.flatMap((scheme) =>
          progressFailures(`${theme.name}, ${scheme}`, baseVars(scheme, theme))
        )
      )
    ).toEqual([]);
  });

  it('keeps them at 3:1 in high contrast', () => {
    expect(
      HIGH_CONTRAST.flatMap((when) =>
        cases.flatMap(([theme, scheme]) =>
          progressFailures(`${when}, ${theme.name}, ${scheme}`, {
            ...baseVars(scheme, theme),
            ...FALLBACKS[when](scheme)
          })
        )
      )
    ).toEqual([]);
  });

  it('catches a fill as weak as the one it replaced', () => {
    const vars = baseVars('dark');
    const weak = {
      ...vars,
      '--progress-warning': 'color-mix(in oklab, var(--status-warning-solid) 30%, var(--bg-app))'
    };
    expect(progressFailures('dark', weak)).not.toEqual([]);
  });
});
