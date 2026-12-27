import { untrack } from 'svelte';
import { EASE, tempo } from '../../tokens/springs';
import { motionLevel, springTiming } from '../overlays/motion.svelte';

const SWEEP = 600;
const SWEEP_STRIDE = 40;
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
          delay: i * SWEEP_STRIDE * tempo(),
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
      filter: ['blur(3px)', 'blur(0)'],
      transform: ['translateY(45%) scale(.86)', 'none']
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
