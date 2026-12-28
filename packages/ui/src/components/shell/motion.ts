import { untrack } from 'svelte';
import { motionLevel, springTiming } from '../overlays/motion.svelte';
import { EASE, FADE, tempo, type SpringName } from '../../tokens/springs';

const STRIDE = 0.025;
const MAX_STAGGER = 0.2;

export function staggerDelay(index: number, stride = STRIDE) {
  return Math.min(index * stride, MAX_STAGGER) * tempo();
}

export function delayedSpring(
  name: SpringName,
  { delay = 0, ...opts }: { exit?: boolean; distance?: number; delay?: number } = {}
): KeyframeAnimationOptions {
  const timing = springTiming(name, opts);
  if (motionLevel() !== 'full') return timing;
  return { ...timing, delay: Math.min(delay, MAX_STAGGER) * 1000 };
}

export function fadeTiming(direction: 'in' | 'out' | 'long', delay = 0): KeyframeAnimationOptions {
  if (motionLevel() === 'off') return { duration: 0 };
  return {
    duration: FADE[direction] * tempo(),
    easing: direction === 'out' ? EASE.in : EASE.out,
    delay: delay * 1000
  };
}

const entered = new WeakSet<Element>();

export function enter({ index = 0, y = 8 }: { index?: number; y?: number } = {}) {
  return (el: Element) =>
    untrack(() => {
      if (entered.has(el)) return;
      entered.add(el);
      const level = motionLevel();
      if (level === 'off') return;
      const from = level === 'full' ? `translateY(${y}px)` : 'none';
      el.animate(
        [
          { opacity: 0, transform: from },
          { opacity: 1, transform: 'none' }
        ],
        { ...delayedSpring('glide', { delay: index * STRIDE }), fill: 'backwards' }
      );
    });
}

export function fadeAdded(el: Element) {
  const added = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes)
        if (node instanceof HTMLElement && node.parentElement === el)
          node.animate({ opacity: [0, 1] }, fadeTiming('in'));
  });
  added.observe(el, { childList: true });
  return () => added.disconnect();
}

let heldUntil = 0;

export function holdAmbient(ms: number) {
  heldUntil = Math.max(heldUntil, performance.now() + ms);
}

export const ambientHeld = () => performance.now() < heldUntil;
