import type { TransitionConfig } from 'svelte/transition';
import { reveal } from '../../../motion/index';

export type Direction = { direction?: 'in' | 'out' | 'both' };

export function collapse(
  node: HTMLElement,
  instant: () => boolean,
  options: Direction = {}
): TransitionConfig {
  if (instant()) return { duration: 0 };
  const shape = reveal(node, undefined, options);
  return { ...shape, css: (t, u) => `${shape.css?.(t, u) ?? ''}; opacity: ${Math.min(1, t)}` };
}
