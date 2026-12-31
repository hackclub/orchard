import {
  contrastRatio,
  ensureContrastAll,
  fitBackground,
  hexToOklch,
  luminance,
  mixHex,
  oklch
} from './color';
import { HUE_SCALES, type ScaleVars } from './scales';

const HIGH = { text: 7, soft: 4.5, edge: 3 };
const SOFT_SHARE = 0.7;
const HOVER_STEP = 0.045;
const GROUNDS = ['app', 'surface', 'raised', '1', '2', '3'];

const weakest = (color: string, grounds: string[]) =>
  Math.min(...grounds.map((ground) => contrastRatio(color, ground)));

function accentFill(scales: ScaleVars): ScaleVars {
  const text = scales['--accent-contrast'];
  const fill = fitBackground(scales['--accent-7'], [{ hex: text }], HIGH.soft);
  if (fill === scales['--accent-7']) return {};
  const { l, c, h } = hexToOklch(fill);
  const away = luminance(text) > luminance(fill) ? -HOVER_STEP : HOVER_STEP;
  return { '--accent-7': fill, '--accent-8': oklch(l + away, c, h) };
}

export function sharpenScales(scales: ScaleVars): ScaleVars {
  const grounds = GROUNDS.map((step) => scales[`--neutral-${step}`]);
  const ink = ensureContrastAll(scales['--neutral-10'], grounds, HIGH.text);
  const softened = (step: string, target: number) => {
    const color = scales[step];
    return weakest(mixHex(color, ink, SOFT_SHARE), grounds) >= target
      ? color
      : ensureContrastAll(color, grounds, target);
  };
  const hues = HUE_SCALES.map((hue) => {
    const own = [1, 2, 3].map((step) => scales[`--${hue}-${step}`]);
    return [`--${hue}-9`, ensureContrastAll(scales[`--${hue}-9`], [...grounds, ...own], HIGH.soft)];
  });
  return {
    ...scales,
    ...Object.fromEntries(hues),
    ...accentFill(scales),
    '--neutral-10': ink,
    '--neutral-9': softened('--neutral-9', HIGH.text),
    '--neutral-8': ensureContrastAll(softened('--neutral-8', HIGH.soft), grounds, HIGH.edge),
    '--neutral-7': ensureContrastAll(scales['--neutral-7'], grounds, HIGH.edge)
  };
}
