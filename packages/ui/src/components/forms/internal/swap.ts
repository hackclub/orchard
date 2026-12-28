import type { TransitionConfig } from 'svelte/transition';
import { cubicIn, cubicOut } from 'svelte/easing';
import { motionLevel, reveal, springProgress } from '../../../motion/index';
import { FADE, tempo } from '../../../tokens/springs';

type Direction = { direction?: 'in' | 'out' | 'both' };

export function swap(
  _node: HTMLElement,
  _params?: undefined,
  options: Direction = {}
): TransitionConfig {
  if (motionLevel() === 'off') return { duration: 0 };
  const entering = options.direction !== 'out';
  return {
    duration: (entering ? FADE.in : FADE.out) * tempo(),
    easing: entering ? cubicOut : cubicIn,
    css: (t) => `opacity: ${t}`
  };
}

export function relay(
  node: HTMLElement,
  _params?: undefined,
  options: Direction = {}
): TransitionConfig {
  if (options.direction !== 'out' || motionLevel() !== 'full')
    return reveal(node, undefined, options);
  const height = node.offsetHeight;
  const { duration, at } = springProgress('glide', { distance: height });
  return {
    duration,
    css: (t) => `overflow: hidden; height: ${Math.max(0, height * (1 - at((1 - t) * duration)))}px`
  };
}

export function collapse(
  node: HTMLElement,
  instant: () => boolean,
  options: Direction = {}
): TransitionConfig {
  if (instant()) return { duration: 0 };
  const shape = reveal(node, undefined, options);
  return { ...shape, css: (t, u) => `${shape.css?.(t, u) ?? ''}; opacity: ${Math.min(1, t)}` };
}
