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

function yieldRow(node: HTMLElement): TransitionConfig {
  const next = [...(node.parentElement?.children ?? [])].find(
    (other): other is HTMLElement => other instanceof HTMLElement && !other.inert
  );
  const height = Math.max(node.offsetHeight, node.scrollHeight);
  const hidden = height - node.offsetHeight;
  const goal = Math.min(height, next?.offsetHeight ?? 0);
  const { duration, at } = springProgress('glide', { distance: height });
  const fade = FADE.out * tempo();
  return {
    duration,
    css: (t) => {
      const spent = (1 - t) * duration;
      const shown = height + (goal - height) * Math.min(1, at(spent));
      return `overflow: hidden; height: ${shown}px; clip-path: inset(0 0 ${hidden}px); opacity: ${Math.max(0, 1 - spent / fade)}`;
    }
  };
}

export function relay(
  node: HTMLElement,
  _params?: undefined,
  options: Direction = {}
): TransitionConfig | (() => TransitionConfig) {
  if (motionLevel() !== 'full') return swap(node, undefined, options);
  if (options.direction !== 'out') return reveal(node, undefined, options);
  return () => yieldRow(node);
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
