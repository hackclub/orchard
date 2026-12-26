import { cubicInOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { FADE, SPRINGS, exitSpec, springEasing } from '../../../tokens/springs';

export type MotionLevel = 'full' | 'reduced' | 'off';

export function motionLevel(): MotionLevel {
  const root = document.documentElement.classList;
  if (root.contains('motion-off')) return 'off';
  if (root.contains('motion-reduce')) return 'reduced';
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
}

export function reveal(
  node: HTMLElement,
  _params?: undefined,
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  const height = node.offsetHeight;
  const parent = node.parentElement;
  const gap =
    parent && node.previousElementSibling ? parseFloat(getComputedStyle(parent).rowGap) || 0 : 0;
  const css = (t: number) =>
    `overflow: clip; height: ${height * t}px; margin-top: ${gap * (t - 1)}px`;
  if (level === 'reduced') return { duration: FADE.long, easing: cubicInOut, css };
  const spring = springEasing(
    options.direction === 'out' ? exitSpec(SPRINGS.settle) : SPRINGS.glide
  );
  return { ...spring, css: (t) => css(Math.max(0, t)) };
}
