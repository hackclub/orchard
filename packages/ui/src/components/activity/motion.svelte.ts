import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import { springProgress } from '../../motion/index';
import { ARRIVE, EASE, STAGGER, tempo } from '../../tokens/springs';
import { motionLevel, springTiming } from '../overlays/motion.svelte';

const SWEEP = 340;
const GLIDE = 'glide';
const LEAVE = 'leave';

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
  const curve = springProgress(leaves ? 'settle' : 'glide');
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

export function glideX(el: HTMLElement, x: number, jump: boolean) {
  const to = `translateX(${x}px)`;
  const from = getComputedStyle(el).transform;
  for (const running of el.getAnimations()) if (running.id === GLIDE) running.cancel();
  el.style.transform = to;
  if (jump || from === 'none' || motionLevel() !== 'full') return;
  el.animate({ transform: [from, to] }, springTiming('glide')).id = GLIDE;
}

type Place = { x: number; width: number };

export function glideSegments() {
  let places: Map<string, Place> | null = null;
  const each = (bar: HTMLElement) =>
    [...bar.querySelectorAll<HTMLElement>(':scope > [data-phase]')].map(
      (el) => [el.dataset.phase!, el] as const
    );
  const measure = (bar: HTMLElement) => {
    const box = bar.getBoundingClientRect();
    const scale = box.width / bar.offsetWidth || 1;
    return new Map(
      each(bar).map(([id, el]) => {
        const rect = el.getBoundingClientRect();
        return [id, { x: (rect.left - box.left) / scale, width: rect.width / scale }];
      })
    );
  };
  return {
    before(bar: HTMLElement | undefined) {
      places = bar ? measure(bar) : null;
    },
    after(bar: HTMLElement | undefined) {
      const from = places;
      places = null;
      const level = motionLevel();
      if (!bar || !from || level === 'off') return;
      for (const [, el] of each(bar))
        for (const running of el.getAnimations()) if (running.id === GLIDE) running.cancel();
      const to = measure(bar);
      for (const [id, el] of each(bar)) {
        const was = from.get(id);
        const now = to.get(id)!;
        if (!was) {
          el.animate(
            level === 'full'
              ? { opacity: [0, 1], transform: ['scaleX(0)', 'none'] }
              : { opacity: [0, 1] },
            springTiming('glide')
          ).id = GLIDE;
          continue;
        }
        if (level !== 'full' || !now.width) continue;
        if (Math.abs(was.x - now.x) < 0.5 && Math.abs(was.width - now.width) < 0.5) continue;
        el.animate(
          {
            transform: [`translateX(${was.x - now.x}px) scaleX(${was.width / now.width})`, 'none']
          },
          springTiming('glide')
        ).id = GLIDE;
      }
    }
  };
}

const rooms = new Map<symbol, number>();

export function shareRoom(owner: symbol, room: number) {
  if (room > 0) rooms.set(owner, room);
  else rooms.delete(owner);
  const { style } = document.documentElement;
  if (rooms.size) style.setProperty('--island-room', `${Math.max(...rooms.values())}px`);
  else style.removeProperty('--island-room');
}

export function islandRoom(height: () => number) {
  const owner = Symbol('island');
  $effect(() => {
    shareRoom(owner, height());
    return () => shareRoom(owner, 0);
  });
}
