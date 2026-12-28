import { cubicInOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, springProgress } from '../../motion';
import { REDUCED } from '../../tokens/springs';

export function pop(
  _node: Element,
  _params?: undefined,
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  if (level === 'reduced')
    return { duration: REDUCED.spring, easing: cubicInOut, css: (t) => `opacity: ${t}` };
  const entering = options.direction !== 'out';
  const curve = springProgress(entering ? 'pop' : 'settle', { exit: !entering });
  return {
    duration: curve.duration,
    css: (t) => {
      const moved = curve.at((entering ? t : 1 - t) * curve.duration);
      const shown = entering ? moved : 1 - moved;
      return `opacity: ${Math.min(1, Math.max(0, shown))}; transform: translateY(${(1 - shown) * 4}px) scale(${0.96 + 0.04 * shown})`;
    }
  };
}
