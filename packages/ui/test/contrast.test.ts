import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToOklch, hexToRgb, oklch, rgbToHex } from '../src/tokens/color';
import type { Scheme } from '../src/tokens/spec';
import { resolveTheme, themeVars, type UiThemeOverrides } from '../src/tokens/theme';
import { mediaRules, parseRules, readToken, resolve, scopeVars, type Rule } from './css';

type Vars = Record<string, string>;
type Color = { hex: string; alpha: number };
type Failure = { on: string; tone: string; backdrop: string; ratio: number };

const SCHEMES: Scheme[] = ['light', 'dark'];
const MATERIALS = ['thin', 'regular', 'thick', 'chrome'] as const;
type Material = (typeof MATERIALS)[number];

const TINTS: Record<Scheme, Record<Material, number>> = {
  light: { thin: 60, regular: 78, thick: 92, chrome: 78 },
  dark: { thin: 74, regular: 88, thick: 96, chrome: 88 }
};
const BLUR: Record<Material, string> = {
  thin: '12px',
  regular: '20px',
  thick: '32px',
  chrome: '24px'
};
const EDGE: Record<Material, number> = { thin: 0.1, regular: 0.1, thick: 0.1, chrome: 0.09 };
const PRESS = 0.11;

const THEMES: Record<string, UiThemeOverrides> = {
  Orchard: {},
  Plain: { tint: 0 },
  Amber: { accent: { hue: 70 } },
  Green: { accent: { hue: 150 } },
  Blue: { accent: { hue: 250 } },
  Violet: { accent: { hue: 300 } }
};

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

function baseVars(scheme: Scheme, theme: UiThemeOverrides = {}): Vars {
  return {
    ...themeVars(resolveTheme(theme), 'light'),
    ...scoped(semantic, scheme, ':root', ':root.dark'),
    ...themeVars(resolveTheme(theme), scheme),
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
  if (/^#[0-9a-f]{6}$/.test(value)) return { hex: value, alpha: 1 };
  const lch = value.match(/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/);
  if (lch) return { hex: oklch(Number(lch[1]), Number(lch[2]), Number(lch[3])), alpha: 1 };
  const mixed = value.match(/^color-mix\(in oklab, (.+)\)$/);
  if (!mixed) throw new Error(`Can't read the color ${value}`);
  const [first, second] = splitArgs(mixed[1]);
  const [, inner, percent] = first.match(/^(.+) ([\d.]+)%$/) ?? [];
  if (!inner) throw new Error(`Can't read the color ${value}`);
  const from = parseColor(inner);
  if (second === 'transparent') return { ...from, alpha: from.alpha * (Number(percent) / 100) };
  return { hex: mix(from.hex, parseColor(second).hex, Number(percent) / 100), alpha: 1 };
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

function iconTones(material: Material): Record<string, string> {
  const own = { default: `var(--material-${material}-text)` };
  if (material === 'thin') return own;
  const marks = ['--focus-ring-color', ...STATUSES.map((kind) => `--status-${kind}`)];
  return { ...own, ...Object.fromEntries(marks.map((name) => [name, `var(${name})`])) };
}

function failures(
  material: Material,
  vars: Vars,
  tones: Record<string, string>,
  need: number,
  wash = 0
): Failure[] {
  const tint = token(`--material-${material}-tint`, vars);
  const ink = token('--ink', vars);
  return Object.entries(tones).flatMap(([tone, value]) => {
    const { hex } = parseColor(resolve(value, vars));
    return backdrops(vars).flatMap(([backdrop, under]) => {
      const ground = over({ ...ink, alpha: wash }, over(tint, under));
      const ratio = contrastRatio(hex, ground);
      return ratio < need ? [{ on: material, tone, backdrop, ratio }] : [];
    });
  });
}

function textFailures(material: Material, vars: Vars): Failure[] {
  return [
    ...failures(material, vars, textTones(material, false), 4.5),
    ...failures(material, vars, textTones(material, true), 4.5, PRESS)
  ];
}

function withTint(vars: Vars, material: Material, percent: number): Vars {
  return {
    ...vars,
    [`--material-${material}-tint`]: `color-mix(in oklab, var(--neutral-raised) ${percent}%, transparent)`
  };
}

describe('materials', () => {
  it('ships the blur, saturation, tint and edge from DESIGN.md', () => {
    for (const scheme of SCHEMES) {
      const vars = baseVars(scheme);
      for (const material of MATERIALS) {
        const name = `${material} (${scheme})`;
        expect(resolve(`var(--material-${material}-filter)`, vars), name).toBe(
          `blur(${BLUR[material]}) saturate(180%)`
        );
        const tint = token(`--material-${material}-tint`, vars);
        expect(tint.hex, name).toBe(token('--neutral-raised', vars).hex);
        expect(tint.alpha, name).toBeCloseTo(TINTS[scheme][material] / 100);
        const edge = token(`--material-${material}-border`, vars);
        expect(edge.hex, name).toBe(token('--ink', vars).hex);
        expect(edge.alpha, name).toBeCloseTo(EDGE[material]);
      }
    }
  });

  for (const [theme, overrides] of Object.entries(THEMES)) {
    for (const scheme of SCHEMES) {
      it(`keeps text at 4.5:1 and icons at 3:1 over any backdrop: ${theme}, ${scheme}`, () => {
        const vars = baseVars(scheme, overrides);
        for (const material of MATERIALS) {
          expect(textFailures(material, vars)).toEqual([]);
          expect(failures(material, vars, iconTones(material), 3)).toEqual([]);
        }
      });
    }
  }

  it('catches a tint that is lowered too far', () => {
    for (const scheme of SCHEMES) {
      for (const material of MATERIALS) {
        const weak = withTint(baseVars(scheme), material, TINTS[scheme][material] - 4);
        expect(textFailures(material, weak), `${material} (${scheme})`).not.toEqual([]);
      }
    }
  });
});

describe('solid fallback', () => {
  for (const [when, fallback] of Object.entries(FALLBACKS)) {
    it(`is opaque with no blur: ${when}`, () => {
      for (const scheme of SCHEMES) {
        const vars = { ...baseVars(scheme), ...fallback(scheme) };
        for (const material of MATERIALS) {
          const name = `${material} (${scheme})`;
          expect(resolve(`var(--material-${material}-filter)`, vars), name).toBe('none');
          expect(token(`--material-${material}-tint`, vars), name).toEqual({
            hex: token('--bg-raised', vars).hex,
            alpha: 1
          });
          expect(textFailures(material, vars), name).toEqual([]);
          expect(failures(material, vars, iconTones(material), 3), name).toEqual([]);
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
      [materials, 'html:root.contrast-high'],
      [solidMedia, 'html:root:root'],
      [unsupported, 'html:root:root']
    ] as const) {
      const own = scopeVars(rules, root);
      expect(Object.keys(own).length, root).toBeGreaterThanOrEqual(MATERIALS.length * 2);
      expect(scopeVars(rules, `${root} [data-scheme]`), root).toEqual(own);
    }
  });
});

describe('high contrast', () => {
  for (const when of HIGH_CONTRAST) {
    it(`keeps text at 7:1 and the border at 3:1: ${when}`, () => {
      for (const [theme, overrides] of Object.entries(THEMES)) {
        for (const scheme of SCHEMES) {
          const vars = { ...baseVars(scheme, overrides), ...FALLBACKS[when](scheme) };
          for (const material of MATERIALS) {
            const own = {
              default: `var(--material-${material}-text)`,
              muted: `var(--material-${material}-text-muted)`
            };
            const border = { border: `var(--material-${material}-border)` };
            expect(failures(material, vars, own, 7), `${theme} (${scheme})`).toEqual([]);
            expect(failures(material, vars, border, 3), `${theme} (${scheme})`).toEqual([]);
          }
        }
      }
    });
  }
});
