import { clamp, hexToOklch, oklch, type Oklch } from './color';
import { maxChroma } from './spec';

export type DarkLevels = {
  base: string;
  sunken: string;
  elevated: string;
  popover: string;
  hover: string;
  active: string;
  steps: string[];
  label: string;
  secondary: string;
  tertiary: string;
  separator: string;
};

export const DARK = {
  base: 0.165,
  elevated: 0.053,
  popover: 0.05,
  rise: { hover: 0.077, active: 0.102, fill: 0.132, edge: 0.187, soft: 0.28, line: 0.4 },
  label: { l: 0.948, tint: 0.35 },
  secondary: { l: 0.785, tint: 0.7 },
  tertiary: { l: 0.7, tint: 0.8 },
  separator: 0.12,
  tint: 0.034,
  tintLimit: 0.045,
  accentChroma: 0.8,
  ceiling: 0.55
} as const;

export function darkBase(hue: number, vividness: number, blend: number): Oklch {
  const strength = Math.pow(clamp(vividness, 0, 1), 0.6) * Math.pow(clamp(blend, 0, 1), 0.6);
  return { l: DARK.base, c: DARK.tint * strength, h: hue };
}

const roomFor = (l: number, rise: number) => clamp((DARK.ceiling - l) / rise, 0, 1);

export function darkLevels(base: Oklch, card?: Oklch): DarkLevels {
  const floor = Math.max(base.l, DARK.base);
  const lift = DARK.elevated * roomFor(floor, DARK.elevated + DARK.rise.active);
  const top = Math.max(base.l, card?.l ?? floor + lift);
  const room = roomFor(top, DARK.rise.active);
  const chroma = Math.min(base.c, DARK.tintLimit);
  const at = (l: number, tint = 1) => {
    const level = clamp(l, 0.02, 0.999);
    return oklch(level, Math.min(chroma * tint, maxChroma(base.h, level)), base.h);
  };
  const elevated = card ? oklch(card.l, card.c, card.h) : at(top);
  const popover = at(top + DARK.popover * room);
  const label = at(DARK.label.l, DARK.label.tint);
  const secondary = at(DARK.secondary.l, DARK.secondary.tint);
  const tertiary = at(DARK.tertiary.l, DARK.tertiary.tint);
  const sunken = at((base.l + top) / 2);
  const hover = at(top + DARK.rise.hover * room);
  const active = at(top + DARK.rise.active * room);
  const mark = hexToOklch(elevated);
  const line = hexToOklch(label);
  return {
    base: oklch(base.l, base.c, base.h),
    sunken,
    elevated,
    popover,
    hover,
    active,
    label,
    secondary,
    tertiary,
    separator: at(mark.l + (line.l - mark.l) * DARK.separator),
    steps: [
      sunken,
      hover,
      active,
      at(top + DARK.rise.fill),
      at(top + DARK.rise.edge),
      at(top + DARK.rise.soft),
      at(top + DARK.rise.line),
      tertiary,
      secondary,
      label
    ]
  };
}
