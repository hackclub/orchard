import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToOklch, hexToRgb, mixHex, oklch, rgbToHex } from '../src/tokens/color';
import { DARK, darkBase, darkLevels } from '../src/tokens/dark';
import { composePalette, type SimpleThemeColors } from '../src/tokens/generate';
import { LEGACY_THEMES, classicColours } from '../src/tokens/legacy';
import { HUE_SCALES } from '../src/tokens/scales';
import {
  DEFAULT_PRESET_ID,
  PALETTE_PRESETS,
  presetById,
  sanitizeSpec,
  type Scheme,
  type ThemeSpec
} from '../src/tokens/spec';
import { paletteVars } from '../src/tokens/theme';
import { mediaRules, parseRules, readToken, resolve, scopeVars } from './css';

type Vars = Record<string, string>;

const SCHEMES: Scheme[] = ['light', 'dark'];
const sheet = readToken('semantic.css');
const semantic = parseRules(sheet);
const more = mediaRules(sheet, 'prefers-contrast: more');
const MODES = ['default', 'high contrast', 'system high contrast'] as const;
type Mode = (typeof MODES)[number];

function painted(
  spec: ThemeSpec,
  scheme: Scheme,
  mode: Mode = 'default',
  pins: Partial<SimpleThemeColors> = {}
): Vars {
  const palette = composePalette(spec, scheme, pins);
  const dark = scheme === 'dark';
  const [rules, root] = mode === 'high contrast' ? [semantic, 'html'] : [more, 'html:root'];
  const high = mode === 'high contrast' ? '.contrast-high' : '';
  return {
    ...scopeVars(semantic, ':root'),
    ...(dark ? scopeVars(semantic, ':root.dark') : {}),
    ...paletteVars(spec, scheme, palette, mode === 'default' ? 'default' : 'high'),
    ...(mode === 'default' ? {} : scopeVars(rules, `${root}${high}`)),
    ...(mode === 'default' || !dark ? {} : scopeVars(rules, `${root}.dark${high}`))
  };
}

function mix(a: string, b: string, weight: number): string {
  const [p, q] = [a, b].map((hex) => {
    const { l, c, h } = hexToOklch(hex);
    const turn = (h * Math.PI) / 180;
    return [l, c * Math.cos(turn), c * Math.sin(turn)];
  });
  const [l, x, y] = p.map((channel, i) => channel * weight + q[i] * (1 - weight));
  return oklch(l, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI);
}

function paint(value: string): { hex: string; alpha: number } {
  if (/^#[0-9a-f]{6}$/.test(value)) return { hex: value, alpha: 1 };
  const parts = value.match(
    /^color-mix\(\s*in oklab, (#\w{6}) ([\d.]+)%, (#\w{6}|transparent)\s*\)$/
  );
  if (!parts) throw new Error(`Can't read the color ${value}`);
  const share = Number(parts[2]) / 100;
  return parts[3] === 'transparent'
    ? { hex: parts[1], alpha: share }
    : { hex: mix(parts[1], parts[3], share), alpha: 1 };
}

function on(name: string, ground: string, vars: Vars): string {
  const { hex, alpha } = paint(resolve(`var(${name})`, vars));
  return alpha === 1 ? hex : mixHex(hex, ground, alpha);
}

const read = (name: string, vars: Vars) => paint(resolve(`var(${name})`, vars)).hex;

type Combination = [string, Scheme, Mode, ThemeSpec, Partial<SimpleThemeColors>];

const generated = PALETTE_PRESETS.flatMap(({ name, spec }) =>
  SCHEMES.flatMap((scheme) => MODES.map((mode): Combination => [name, scheme, mode, spec, {}]))
);
const classic = LEGACY_THEMES.flatMap(({ name, spec, mode: scheme, colours }) =>
  MODES.map((mode): Combination => [`Classic ${name}`, scheme, mode, spec, colours])
);
const combinations = [...generated, ...classic];

const LIGHT_PINS = ['--text-muted', 'success', 'warning', 'error', 'neutral', 'progress'];
const EXACT_PINS: Record<string, string[]> = {
  'Classic Cream': LIGHT_PINS,
  'Classic, dark': ['the accent'],
  'Classic Dark': ['the accent'],
  'Classic Midnight': ['the accent']
};

const GROUNDS = ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sunken', '--bg-hover'];
const STATUSES = ['success', 'warning', 'error', 'info', 'neutral', 'progress'];
const TEXT = [
  '--text-default',
  '--text-muted',
  '--text-faint',
  '--text-link',
  ...STATUSES.map((kind) => `--status-${kind}`)
];

describe('every theme in every mode', () => {
  it('covers all the palettes in light and dark, with and without high contrast', () => {
    expect(generated).toHaveLength(PALETTE_PRESETS.length * 2 * 3);
    expect(classic).toHaveLength(LEGACY_THEMES.length * 3);
    const drawn = combinations.map(([, scheme, mode, spec, pins]) =>
      JSON.stringify(painted(spec, scheme, mode, pins))
    );
    const shared = LEGACY_THEMES.filter(({ id }) => SCHEMES.some((scheme) => scheme === id));
    expect(shared).toHaveLength(2);
    expect(new Set(drawn).size).toBe(
      (PALETTE_PRESETS.length * 2 + LEGACY_THEMES.length - shared.length) * 2
    );
  });

  it.each(combinations)(
    '%s, %s, %s: text, fills and tints read',
    (name, scheme, mode, spec, pins) => {
      const vars = painted(spec, scheme, mode, pins);
      const low: string[] = [];
      const exact =
        (mode === 'default' && (EXACT_PINS[`${name}, ${scheme}`] ?? EXACT_PINS[name])) || [];
      const used = new Set<string>();
      const check = (fg: string, bg: string, need: number, label: string, tone = '') => {
        const ratio = contrastRatio(fg, bg);
        if (ratio >= need) return;
        if (exact.includes(tone)) used.add(tone);
        else low.push(`${label}: ${ratio.toFixed(2)}:1 of ${need}:1`);
      };
      const strong = mode !== 'default';
      for (const place of [...GROUNDS, '--bg-active'])
        check(read('--status-neutral-dot', vars), read(place, vars), 3, `a quiet dot on ${place}`);
      for (const place of GROUNDS) {
        const ground = read(place, vars);
        for (const text of TEXT) {
          const need = text === '--text-default' || (strong && text === '--text-muted') ? 7 : 4.5;
          check(
            read(text, vars),
            ground,
            need,
            `${text} on ${place}`,
            text.replace('--status-', '')
          );
        }
        check(read('--focus-ring-color', vars), ground, 3, `the ring on ${place}`);
        if (!strong) continue;
        for (const edge of ['--border-default', '--border-strong'])
          check(on(edge, ground, vars), ground, 3, `${edge} on ${place}`);
      }
      for (const kind of STATUSES) {
        const tint = read(`--status-${kind}-bg`, vars);
        check(read(`--status-${kind}`, vars), tint, 4.5, `${kind} on its tint`, kind);
        check(read('--text-default', vars), tint, 4.5, `text on the ${kind} tint`);
      }
      check(
        read('--text-on-accent', vars),
        read('--accent', vars),
        4.5,
        'text on the accent',
        'the accent'
      );
      check(read('--text-on-accent', vars), read('--accent-hover', vars), 4.5, 'text on its hover');
      for (const hue of HUE_SCALES) {
        check('#ffffff', read(`--${hue}-solid`, vars), 4.5, `white on ${hue}`);
        check('#ffffff', read(`--${hue}-solid-hover`, vars), 4.5, `white on ${hue}, hovered`);
      }
      expect(low).toEqual([]);
      expect([...used].sort()).toEqual([...exact].sort());
    }
  );
});

const anywhere = [0, 45, 90, 135, 180, 225, 270, 315].flatMap((angle) =>
  [0, 0.4, 1].flatMap((radius) =>
    [0, 0.5, 1].flatMap((blend) =>
      [1, 2, 3].map((count) => sanitizeSpec({ angle, radius, blend, count, grain: 0 }))
    )
  )
);
const lightness = (hex: string) => hexToOklch(hex).l;

describe('dark mode', () => {
  const derived = PALETTE_PRESETS.filter(({ id }) => id !== DEFAULT_PRESET_ID);
  const specs = [...derived.map(({ spec }) => spec), ...anywhere];

  it('lifts the page, a card and a popover by one even step in every theme', () => {
    for (const spec of specs) {
      const vars = painted(spec, 'dark');
      const [page, card, popover] = ['--bg-app', '--bg-surface', '--bg-raised'].map((name) =>
        lightness(read(name, vars))
      );
      const label = JSON.stringify(spec);
      expect(card - page, label).toBeGreaterThan(0.045);
      expect(card - page, label).toBeLessThan(0.06);
      expect(popover - card, label).toBeGreaterThan(0.044);
      expect(popover - card, label).toBeLessThan(0.058);
      expect(lightness(read('--bg-hover', vars)), label).toBeGreaterThan(popover);
      expect(lightness(read('--bg-sunken', vars)), label).toBeLessThan(card);
    }
  });

  it('keeps grounds quiet however far the palette is dragged', () => {
    for (const spec of specs) {
      const vars = painted(spec, 'dark');
      for (const name of GROUNDS)
        expect(hexToOklch(read(name, vars)).c, JSON.stringify(spec)).toBeLessThan(0.04);
    }
    const tint = (blend: number) => darkBase(20, 1, blend).c;
    expect(tint(0)).toBe(0);
    expect(tint(0.5)).toBeGreaterThan(tint(0.2));
    expect(tint(1)).toBeGreaterThan(tint(0.5));
  });

  it('sets text in three steps, each one quieter', () => {
    for (const spec of specs) {
      const vars = painted(spec, 'dark');
      const [label, secondary, tertiary] = ['default', 'muted', 'faint'].map((name) =>
        lightness(read(`--text-${name}`, vars))
      );
      expect(label - secondary, JSON.stringify(spec)).toBeGreaterThan(0.1);
      expect(secondary - tertiary, JSON.stringify(spec)).toBeGreaterThan(0.06);
    }
  });

  it('draws a separator that shows on every level and never as a line of text', () => {
    for (const spec of specs) {
      const vars = painted(spec, 'dark');
      for (const name of ['--bg-app', '--bg-surface', '--bg-raised']) {
        const ground = read(name, vars);
        const ratio = contrastRatio(on('--border-default', ground, vars), ground);
        expect(ratio, name).toBeGreaterThan(1.15);
        expect(ratio, name).toBeLessThan(1.6);
      }
    }
  });

  it('has a calmer accent than light at the same share of its gamut', () => {
    for (const { name, spec } of PALETTE_PRESETS) {
      const [light, dark] = SCHEMES.map((scheme) => read('--accent', painted(spec, scheme)));
      expect(hexToOklch(dark).c, name).toBeLessThanOrEqual(hexToOklch(light).c + 0.001);
      expect(lightness(dark), name).toBeGreaterThan(lightness(light));
    }
  });

  it.each(['#000000', '#1f1f1f', '#2a2a2a', '#333333', '#123456'])(
    'steps up from the page %s when only the page is picked',
    (background) => {
      for (const { name, spec } of PALETTE_PRESETS) {
        const vars = painted(spec, 'dark', 'default', { background });
        const [page, card, popover] = ['--bg-app', '--bg-surface', '--bg-raised'].map((token) =>
          read(token, vars)
        );
        expect(page, name).toBe(background);
        expect(lightness(card) - lightness(page), name).toBeGreaterThan(0.045);
        expect(lightness(popover) - lightness(card), name).toBeGreaterThan(0.04);
        const { sidebarBackground } = composePalette(spec, 'dark', { background }).simple;
        expect(sidebarBackground, name).toBe(card);
        const tint = Math.min(hexToOklch(background).c, DARK.tintLimit);
        for (const ground of [card, popover])
          expect(hexToOklch(ground).c, name).toBeLessThanOrEqual(tint + 0.003);
        for (const text of ['--text-default', '--text-muted', '--text-faint', '--text-link'])
          for (const ground of [page, card, popover])
            expect(contrastRatio(read(text, vars), ground), name).toBeGreaterThanOrEqual(4.5);
      }
    }
  );

  it.each(['#4b4b4b', '#5e5e5e', '#636363', '#8a3b52', '#00677e'])(
    'keeps text readable above the page %s, near the lightest dark one',
    (background) => {
      expect(lightness(background)).toBeLessThanOrEqual(0.5);
      for (const { name, spec } of PALETTE_PRESETS) {
        const vars = painted(spec, 'dark', 'default', { background });
        const [page, card, popover, hover, active] = [
          '--bg-app',
          '--bg-surface',
          '--bg-raised',
          '--bg-hover',
          '--bg-active'
        ].map((token) => read(token, vars));
        const rises = [page, card, popover, hover, active].map(lightness);
        expect(page, name).toBe(background);
        expect(rises, name).toEqual([...rises].sort((a, b) => a - b));
        expect(new Set(rises).size, name).toBe(rises.length);
        for (const text of ['--text-default', '--text-muted', '--text-faint', '--text-link'])
          for (const ground of [page, card, popover, hover, active])
            expect(
              contrastRatio(read(text, vars), ground),
              `${name}: ${text}`
            ).toBeGreaterThanOrEqual(4.5);
      }
    }
  );

  it('keeps a picked card exact and lifts a popover from it', () => {
    const pins = { background: '#1f1f1f', card: '#303030' };
    const vars = painted(PALETTE_PRESETS[0].spec, 'dark', 'default', pins);
    expect([read('--bg-app', vars), read('--bg-surface', vars)]).toEqual(Object.values(pins));
    expect(lightness(read('--bg-raised', vars))).toBeGreaterThan(lightness(pins.card));
  });

  it('starts from a page or a card somebody picked', () => {
    const levels = darkLevels(hexToOklch('#000000'), hexToOklch('#1c1c1e'));
    expect([levels.base, levels.elevated]).toEqual(['#000000', '#1c1c1e']);
    expect(lightness(levels.popover) - lightness(levels.elevated)).toBeCloseTo(DARK.popover, 2);
  });
});

describe('text over an aura in dark', () => {
  const over = (top: { hex: string; alpha: number }, under: string) => {
    const [a, b] = [hexToRgb(top.hex), hexToRgb(under)];
    const at = (channel: 'r' | 'g' | 'b') => a[channel] * top.alpha + b[channel] * (1 - top.alpha);
    return rgbToHex({ r: at('r'), g: at('g'), b: at('b') });
  };

  it('reads over the brightest and the darkest picture, at every stop of the veil', () => {
    for (const { name, spec } of PALETTE_PRESETS) {
      const vars = painted(spec, 'dark');
      const shade = paint(resolve('var(--aura-shade)', vars));
      const veil = resolve('var(--backdrop-veil)', vars);
      const stops = [...veil.matchAll(/color-mix\(in oklab, #\w{6} [\d.]+%, transparent\)/g)];
      expect(stops, name).toHaveLength(3);
      for (const picture of ['#ffffff', '#ffff00', '#00ffff', '#000000']) {
        for (const [stop] of stops) {
          const ground = over(paint(stop), over(shade, picture));
          for (const text of ['--text-default', '--text-muted', '--text-faint'])
            expect(
              contrastRatio(read(text, vars), ground),
              `${name}: ${text} over ${picture}`
            ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});

describe('the default theme', () => {
  it.each(SCHEMES)('is the Classic theme in %s, color for color', (scheme) => {
    expect(DEFAULT_PRESET_ID).toBe('classic');
    const { spec } = presetById(DEFAULT_PRESET_ID)!;
    const colours = classicColours(scheme);
    expect(composePalette(spec, scheme).simple).toEqual(colours);
    const shipped = scopeVars(
      parseRules(readToken('scales.css')),
      scheme === 'dark' ? ':root.dark' : ':root'
    );
    expect(shipped).toMatchObject({
      '--accent-7': colours.accent,
      '--neutral-app': colours.background,
      '--neutral-surface': colours.card,
      '--neutral-border': colours.border,
      '--neutral-10': colours.foreground,
      '--red-6': colours.error,
      '--green-6': colours.success,
      '--amber-6': colours.warning
    });
  });

  it('keeps Orchard one color with the least tint of the colored palettes', () => {
    const { spec } = presetById('orchard')!;
    expect(spec).toMatchObject({ count: 1, grain: 0 });
    const colored = PALETTE_PRESETS.filter(
      ({ id, spec }) => id !== DEFAULT_PRESET_ID && spec.radius > 0
    );
    expect(Math.min(...colored.map((preset) => preset.spec.blend))).toBe(spec.blend);
  });
});
