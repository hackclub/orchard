import type { SVGAttributes } from 'svelte/elements';
import type { IconComponent } from '../../contracts';

export const ICON_PX = {
  micro: 12,
  caption: 14,
  footnote: 14,
  callout: 14,
  body: 16,
  headline: 18,
  'title-3': 20,
  'title-2': 24,
  'title-1': 28,
  display: 36,
  hero: 64
} as const;

export type IconText = keyof typeof ICON_PX;
export type IconWeight = 'regular' | 'medium' | 'semibold' | 'display';

const STROKE: Record<IconWeight, number> = {
  regular: 2,
  medium: 2.25,
  semibold: 2.5,
  display: 2.875
};

const OWN_WEIGHT: Partial<Record<IconText, IconWeight>> = {
  micro: 'medium',
  headline: 'semibold',
  'title-3': 'semibold',
  'title-2': 'semibold',
  'title-1': 'semibold',
  display: 'semibold',
  hero: 'semibold'
};

export const iconWeight = (text?: IconText, weight?: IconWeight): IconWeight =>
  weight ?? (text && OWN_WEIGHT[text]) ?? 'regular';

export const iconStroke = (weight: IconWeight): number => STROKE[weight];

export interface IconProps extends Omit<SVGAttributes<SVGSVGElement>, 'color' | 'stroke-width'> {
  icon: IconComponent;
  text?: IconText;
  weight?: IconWeight;
  size?: number;
  inline?: boolean;
}
