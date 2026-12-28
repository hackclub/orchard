import type { TransitionConfig } from 'svelte/transition';
import { cubicInOut } from 'svelte/easing';
import { motionLevel, springProgress } from '../../../motion/index';
import { FADE, tempo } from '../../../tokens/springs';

export function widen(
  node: HTMLElement,
  _params?: undefined,
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  const entering = options.direction !== 'out';
  if (level === 'reduced')
    return {
      duration: (entering ? FADE.in : FADE.out) * tempo(),
      easing: cubicInOut,
      css: (t) => `opacity: ${t}`
    };
  const style = getComputedStyle(node);
  const width = parseFloat(style.width) || 0;
  const row = node.parentElement ? getComputedStyle(node.parentElement) : null;
  const gap = row?.display.includes('flex') ? parseFloat(row.columnGap) || 0 : 0;
  const side = node.previousElementSibling ? 'margin-inline-start' : 'margin-inline-end';
  const shape = springProgress(entering ? 'glide' : 'settle', { exit: !entering, distance: width });
  return {
    duration: shape.duration,
    css: (t) => {
      const progress = shape.at((entering ? t : 1 - t) * shape.duration);
      const shown = Math.max(0, entering ? progress : 1 - progress);
      return [
        'min-width: 0',
        `width: ${width * shown}px`,
        `${side}: ${gap * (shown - 1)}px`,
        `opacity: ${Math.min(1, shown)}`
      ].join('; ');
    }
  };
}
