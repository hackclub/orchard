import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import { springProgress } from '../../motion/index';
import { ARRIVE, EASE, FADE, MORPH_BLUR, STAGGER, tempo } from '../../tokens/springs';
import { motionLevel, springTiming } from '../overlays/motion.svelte';
import { shareRoom } from '../overlays/room.svelte';

const SWEEP = 340;
const LEAVE = 'leave';
const SWAP_CLEAR = 32;

function fade(el: HTMLElement) {
  el.animate({ opacity: [0, 1] }, { ...springTiming('glide'), fill: 'backwards' });
}

export function sweepIn(bar: HTMLElement) {
  untrack(() => {
    const level = motionLevel();
    if (level === 'off') return;
    [...bar.children].forEach((segment, i) => {
      if (level === 'reduced') return fade(segment as HTMLElement);
      segment.animate(
        { transform: ['scaleX(0)', 'scaleX(1)'] },
        {
          duration: SWEEP * tempo(),
          easing: EASE.out,
          delay: Math.min(i, STAGGER.cap) * STAGGER.step * tempo(),
          fill: 'backwards'
        }
      );
    });
  });
}

function riseIn(el: HTMLElement) {
  const level = motionLevel();
  if (level === 'off') return;
  if (level === 'reduced') return fade(el);
  el.animate(
    {
      opacity: [0, 1],
      scale: [String(ARRIVE.start), '1']
    },
    springTiming('pop')
  );
}

export function arrivals() {
  let armed = false;
  $effect(() => {
    const id = requestAnimationFrame(() => (armed = true));
    return () => cancelAnimationFrame(id);
  });
  return (held: () => boolean = () => false) =>
    (el: HTMLElement) => {
      let waiting = untrack(held);
      if (armed && !waiting) riseIn(el);
      $effect(() => {
        const next = held();
        if (waiting && !next) untrack(() => riseIn(el));
        waiting = next;
      });
    };
}

export function swapOut(node: HTMLElement): TransitionConfig {
  const level = motionLevel();
  node.ariaHidden = 'true';
  if (level === 'off') return { duration: 0 };
  const { opacity, filter } = getComputedStyle(node);
  const duration = FADE.out * tempo();
  const frames: PropertyIndexedKeyframes = { opacity: [opacity, '0'] };
  if (level === 'full') frames.filter = [filter, `blur(${MORPH_BLUR}px)`];
  const gone = node.animate(frames, { duration, fill: 'forwards' });
  gone.startTime = document.timeline.currentTime;
  return { duration };
}

export function swapIn(_node: HTMLElement): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  const delay = (FADE.out + SWAP_CLEAR) * tempo();
  if (level === 'reduced')
    return { delay, duration: FADE.in * tempo(), css: (t) => `opacity: ${t.toFixed(4)}` };
  const { duration, at } = springProgress('pop');
  return {
    delay,
    duration,
    css: (t) => {
      const seen = Math.min(1, Math.max(0, at(t * duration)));
      return `opacity: ${seen.toFixed(4)}; filter: blur(${((1 - seen) * MORPH_BLUR).toFixed(2)}px)`;
    }
  };
}

export function fold(
  node: HTMLElement,
  _params?: undefined,
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  const leaves = options.direction === 'out';
  const { height, marginBottom } = getComputedStyle(node);
  const gap = node.parentElement ? parseFloat(getComputedStyle(node.parentElement).rowGap) : 0;
  const tall = parseFloat(height) || 0;
  const below = parseFloat(marginBottom) || 0;
  const pull = Number.isFinite(gap) ? gap : 0;
  const curve = springProgress(leaves ? 'settle' : 'glide', { exit: leaves });
  return {
    duration: curve.duration,
    css: (t) => {
      const opacity = `opacity: ${t.toFixed(4)}`;
      if (level === 'reduced') return opacity;
      const moved = curve.at((leaves ? 1 - t : t) * curve.duration);
      const share = Math.max(0, leaves ? 1 - moved : moved);
      return `${opacity}; height: ${(tall * share).toFixed(2)}px; margin-bottom: ${(below * share - pull * (1 - share)).toFixed(2)}px`;
    }
  };
}

const leaving = (el: HTMLElement) => el.getAnimations().find(({ id }) => id === LEAVE);

export function leave(el: HTMLElement, frames: PropertyIndexedKeyframes, done: () => void) {
  if (leaving(el)) return;
  const exit = el.animate(frames, { ...springTiming('settle'), fill: 'forwards' });
  exit.id = LEAVE;
  exit.onfinish = done;
}

export function stay(el: HTMLElement) {
  const exit = leaving(el);
  if (!exit) return;
  exit.onfinish = null;
  exit.cancel();
}

export function islandRoom(height: () => number) {
  const owner = Symbol('island');
  $effect(() => {
    shareRoom(owner, height());
    return () => shareRoom(owner, 0);
  });
}
