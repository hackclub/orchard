import {
  clamp,
  contrastOver,
  ensureContrastAll,
  fitBackground,
  hexToOklch,
  mixHex,
  oklch
} from './color';
import { DARK, darkLevels } from './dark';
import { composePalette, type ComposedPalette, type SimpleThemeColors } from './generate';
import { isClassic } from './legacy';
import { maxChroma, specNodes, type Scheme, type ThemeSpec } from './spec';

export const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const HUE_SCALES = ['accent', 'red', 'amber', 'green', 'blue'] as const;
export const NEUTRAL_SCALES = ['neutral'] as const;

export type HueScale = (typeof HUE_SCALES)[number];
export type NeutralScale = (typeof NEUTRAL_SCALES)[number];
export type ScaleVars = Record<string, string>;

export const TEXT_TARGET = 4.5;
export const EDGE_TARGET = 3;
export const SOLID_TARGET: Record<Scheme, number> = { light: 4.5, dark: 7 };
export const PRESS_WASH = 0.11;
export const WELL_TINT = 0.1;
const ROW_REST: Record<Scheme, string> = { light: '#e7e6e4', dark: '#2a2a2b' };

type Tone = { l: number; c: number };
type NeutralLadder = { steps: Tone[]; app: Tone; surface: Tone; raised: Tone };

const NEUTRAL: NeutralLadder = {
  app: { l: 0.972, c: 0.007 },
  surface: { l: 0.997, c: 0.003 },
  raised: { l: 0.999, c: 0.002 },
  steps: [
    { l: 0.962, c: 0.008 },
    { l: 0.942, c: 0.01 },
    { l: 0.922, c: 0.011 },
    { l: 0.902, c: 0.011 },
    { l: 0.86, c: 0.011 },
    { l: 0.78, c: 0.01 },
    { l: 0.67, c: 0.01 },
    { l: 0.51, c: 0.01 },
    { l: 0.52, c: 0.012 },
    { l: 0.23, c: 0.01 }
  ]
};

type HueLadder = { l: number[]; c: number[] };

const HUE: Record<Scheme, HueLadder> = {
  light: {
    l: [0.975, 0.955, 0.93, 0.89, 0.83, 0.76, 0.6, 0.54, 0.5, 0.3],
    c: [0.45, 0.6, 0.7, 0.75, 0.8, 0.88, 1, 1, 0.95, 0.7]
  },
  dark: {
    l: [0.235, 0.27, 0.305, 0.35, 0.415, 0.49, 0.64, 0.7, 0.8, 0.94],
    c: [0.4, 0.45, 0.5, 0.54, 0.58, 0.62, DARK.accentChroma, 0.78, 0.68, 0.34]
  }
};

const SOLID_LIGHTNESS: Partial<Record<HueScale, Record<Scheme, number>>> = {
  amber: { light: 0.8, dark: 0.8 }
};

const STATUS_HUE: Record<Exclude<HueScale, 'accent'>, number> = {
  red: 25,
  amber: 75,
  green: 152,
  blue: 255
};

function meanHue(hues: number[]): number {
  if (hues.length === 1) return hues[0];
  let sx = 0;
  let sy = 0;
  for (const h of hues) {
    sx += Math.cos((h * Math.PI) / 180);
    sy += Math.sin((h * Math.PI) / 180);
  }
  if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) return hues[0];
  return ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360;
}

const DARK_SEPARATOR = `color-mix(in oklab, var(--neutral-10) ${DARK.separator * 100}%, transparent)`;

const CHROME_MIX: Record<Scheme, string> = { light: '84%', dark: '86%' };

function darkNeutrals({ colors }: ComposedPalette): Record<string, string> {
  const levels = darkLevels(hexToOklch(colors.centerChannelBg), hexToOklch(colors.cardBg));
  return {
    ...Object.fromEntries(levels.steps.map((step, i) => [String(i + 1), step])),
    app: colors.centerChannelBg,
    surface: colors.cardBg,
    raised: levels.popover,
    '9': colors.surfaceMuted,
    '10': colors.centerChannelColor
  };
}

function lightNeutrals({ colors }: ComposedPalette): Record<string, string> {
  const ground = hexToOklch(colors.centerChannelBg);
  const card = hexToOklch(colors.cardBg);
  const tint = clamp(ground.c / NEUTRAL.app.c, 0, 4);
  const hue = ground.c < 0.002 ? card.h : ground.h;
  const lift = card.l - NEUTRAL.surface.l;
  const at = ({ l, c }: Tone, shift: number) => {
    const shifted = clamp(l + shift, 0.02, 0.999);
    return oklch(shifted, Math.min(c * tint, maxChroma(hue, shifted)), hue);
  };
  const raisedL = clamp(card.l + NEUTRAL.raised.l - NEUTRAL.surface.l, 0.02, 0.999);
  const out: Record<string, string> = {
    app: colors.centerChannelBg,
    surface: colors.cardBg,
    raised: oklch(raisedL, Math.min(card.c, maxChroma(card.h, raisedL)), card.h)
  };
  NEUTRAL.steps.forEach((tone, i) => (out[String(i + 1)] = at(tone, i < 6 ? lift : lift / 2)));
  out['9'] = colors.surfaceMuted;
  out['10'] = colors.centerChannelColor;
  return out;
}

function pinnedTone(hex: string): { hue: number; vividness: number } {
  const { l, c, h } = hexToOklch(hex);
  const ceiling = maxChroma(h, l);
  return { hue: h, vividness: ceiling > 0 ? clamp(c / ceiling, 0, 1) : 0 };
}

function hueScale(
  hue: number,
  vividness: number,
  scheme: Scheme,
  solid?: number
): Record<string, string> {
  const ladder = HUE[scheme];
  const out: Record<string, string> = {};
  ladder.l.forEach((base, i) => {
    const l = solid !== undefined && (i === 6 || i === 7) ? solid + (i === 7 ? -0.05 : 0) : base;
    out[String(i + 1)] = oklch(l, maxChroma(hue, l) * clamp(vividness * ladder.c[i], 0, 1), hue);
  });
  return out;
}

function readableOn(fill: string): string {
  const white = '#ffffff';
  const ink = oklch(0.2, 0.012, hexToOklch(fill).h);
  return contrastOver(white, fill) >= contrastOver(ink, fill) ? white : ink;
}

function fitFill(vivid: string, grounds: string[], scheme: Scheme): string {
  const { l, c, h } = hexToOklch(vivid);
  const step = scheme === 'dark' ? 1 : -1;
  let out = vivid;
  for (let i = 0; i < 60; i++) {
    const at = (Math.round(l * 100) + i * step) / 100;
    out = i ? oklch(at, Math.min(c, maxChroma(h, at)), h) : vivid;
    const fits = grounds.every(
      (ground) =>
        contrastOver(out, ground) >= EDGE_TARGET &&
        contrastOver(out, mixHex(out, ground, WELL_TINT)) >= EDGE_TARGET
    );
    if (fits) break;
  }
  return out;
}

const reachable = (grounds: string[]) =>
  grounds.filter((ground) => contrastOver('#ffffff', ground) >= TEXT_TARGET);

function enforce(
  scale: Record<string, string>,
  grounds: string[],
  pressed: string[],
  scheme: Scheme
): Record<string, string> {
  const own = [scale['1'], scale['2'], scale['3']];
  const out = { ...scale };
  out['9'] = ensureContrastAll(out['9'], [...grounds, ...pressed, ...own], TEXT_TARGET);
  out['10'] = ensureContrastAll(out['10'], [...grounds, ...own], TEXT_TARGET + 2);
  if (scheme === 'dark') out['8'] = ensureContrastAll(out['8'], grounds, EDGE_TARGET);
  return out;
}

export function paletteHues(spec: ThemeSpec): {
  accent: number;
  vividness: number;
  neutral: number;
} {
  const nodes = specNodes(spec);
  return {
    accent: nodes[0].hue,
    vividness: nodes[0].vividness,
    neutral: meanHue(nodes.map((n) => n.hue))
  };
}

const STATUS_PIN: Record<Exclude<HueScale, 'accent' | 'blue'>, keyof SimpleThemeColors> = {
  red: 'error',
  amber: 'warning',
  green: 'success'
};

export function generateScales(
  spec: ThemeSpec,
  scheme: Scheme,
  palette?: ComposedPalette
): ScaleVars {
  const { accent, vividness } = paletteHues(spec);
  const composed = palette ?? composePalette(spec, scheme);
  const { simple, colors, pinned } = composed;
  const classic = isClassic(simple, scheme);

  const neutrals: Record<NeutralScale, Record<string, string>> = {
    neutral: scheme === 'dark' ? darkNeutrals(composed) : lightNeutrals(composed)
  };

  const vars: ScaleVars = {};

  for (const name of NEUTRAL_SCALES) {
    const scale = neutrals[name];
    const grounds = [scale.app, scale.surface, scale.raised];
    const press = (ground: string) => mixHex(scale['10'], ground, PRESS_WASH);
    const washed = grounds.map(press);
    const pressed = scheme === 'dark' ? reachable(washed) : washed;
    const raised =
      scheme === 'dark' ? reachable([mixHex(scale['10'], scale['3'], PRESS_WASH * 1.5)]) : [];
    const fitted = { ...scale };
    if (!pinned.has('muted') || classic) {
      fitted['9'] = ensureContrastAll(
        scale['9'],
        [...grounds, ...pressed, ...raised, scale['1'], scale['2'], scale['3']],
        TEXT_TARGET
      );
    }
    if (!pinned.has('foreground')) {
      fitted['10'] = ensureContrastAll(
        scale['10'],
        [...grounds, scale['1'], scale['2'], scale['3']],
        TEXT_TARGET + 3
      );
    }
    fitted['7'] = ensureContrastAll(scale['7'], grounds, EDGE_TARGET);
    fitted['8'] = ensureContrastAll(
      scale['8'],
      [...grounds, ...pressed, scale['1'], scale['2'], scale['3']],
      TEXT_TARGET
    );
    for (const [step, value] of Object.entries(fitted)) vars[`--${name}-${step}`] = value;
  }

  vars['--neutral-solid'] = fitBackground(vars['--neutral-7'], [{ hex: '#ffffff' }], TEXT_TARGET);
  vars['--neutral-border'] =
    scheme === 'dark' && !pinned.has('border') ? DARK_SEPARATOR : colors.surfaceBorder;
  const sidebarPinned = pinned.has('sidebarBackground');
  vars['--neutral-chrome'] = sidebarPinned ? colors.sidebarBg : neutrals.neutral.surface;
  vars['--neutral-chrome-mix'] = sidebarPinned ? '100%' : CHROME_MIX[scheme];

  const grounds = NEUTRAL_SCALES.flatMap((n) => [
    neutrals[n].app,
    neutrals[n].surface,
    neutrals[n].raised
  ]);
  const washed = grounds.map((ground) => mixHex(vars['--neutral-10'], ground, PRESS_WASH));
  const pressed =
    scheme === 'dark' ? reachable([...washed, vars['--neutral-2'], vars['--neutral-3']]) : washed;

  for (const name of HUE_SCALES) {
    const pin = name === 'accent' ? 'accent' : name === 'blue' ? null : STATUS_PIN[name];
    const pinnedHex = pin && pinned.has(pin) ? simple[pin] : null;
    const base = pinnedHex
      ? pinnedTone(pinnedHex)
      : name === 'accent'
        ? { hue: accent, vividness }
        : { hue: STATUS_HUE[name], vividness: 0.9 };
    const scale = enforce(
      hueScale(base.hue, base.vividness, scheme, SOLID_LIGHTNESS[name]?.[scheme]),
      grounds,
      pressed,
      scheme
    );
    if (pinnedHex && name === 'accent') scale['7'] = pinnedHex;
    if (pinnedHex && name !== 'accent' && classic) {
      scale['6'] = pinnedHex;
      scale['7'] = fitBackground(
        ensureContrastAll(pinnedHex, grounds, EDGE_TARGET),
        [{ hex: '#ffffff' }],
        EDGE_TARGET
      );
    } else if (pinnedHex && name !== 'accent') scale['9'] = pinnedHex;
    const contrast =
      name === 'accent' && pinned.has('accentForeground')
        ? simple.accentForeground
        : readableOn(scale['7']);
    if (!(pinnedHex && name === 'accent')) {
      scale['7'] = fitBackground(scale['7'], [{ hex: contrast }], TEXT_TARGET);
    }
    scale['8'] = fitBackground(scale['8'], [{ hex: contrast }], TEXT_TARGET);
    for (const [step, value] of Object.entries(scale)) vars[`--${name}-${step}`] = value;
    vars[`--${name}-contrast`] = contrast;
    const solid = fitBackground(
      scale['7'],
      [{ hex: '#ffffff' }],
      classic && name === 'accent' ? TEXT_TARGET + 0.1 : SOLID_TARGET[scheme]
    );
    const { l, c, h } = hexToOklch(solid);
    vars[`--${name}-fill`] = fitFill(
      pinnedHex ?? scale['7'],
      [...grounds, vars['--neutral-1'], ROW_REST[scheme]],
      scheme
    );
    vars[`--${name}-solid`] = solid;
    vars[`--${name}-solid-hover`] = oklch(Math.max(0.05, l - 0.045), c, h);
  }

  return vars;
}
