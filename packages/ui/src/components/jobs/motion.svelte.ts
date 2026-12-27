import { untrack } from 'svelte';
import { tempo } from '../../tokens/springs';
import { motionLevel, springTiming } from '../overlays/motion.svelte';

const STRIDE = 25;
const LONGEST = 200;

export function arrive(y: number, index = 0) {
  return (el: HTMLElement) =>
    untrack(() => {
      const level = motionLevel();
      if (level === 'off') return;
      const full = level === 'full';
      el.animate(
        full ? { opacity: [0, 1], transform: [`translateY(${y}px)`, 'none'] } : { opacity: [0, 1] },
        {
          ...springTiming('snap'),
          delay: full ? Math.min(index * STRIDE, LONGEST) * tempo() : 0,
          fill: 'backwards'
        }
      );
    });
}

export function popWhen(active: () => boolean) {
  return (el: HTMLElement) => {
    let last = untrack(active);
    $effect(() => {
      const next = active();
      if (next && !last && motionLevel() === 'full')
        el.animate({ transform: ['scale(0.94)', 'none'] }, springTiming('bouncy'));
      last = next;
    });
  };
}
