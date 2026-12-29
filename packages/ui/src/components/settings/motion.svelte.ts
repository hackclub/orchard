import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import { arrive, depart, morph, motionLevel, reveal, springTiming } from '../../motion/index';
import { EASE, FADE, tempo } from '../../tokens/springs';

const RISE = 8;

const fading = (duration: number = FADE.in) => ({ duration: duration * tempo(), easing: EASE.out });

export function swap(key: () => unknown, options: { text?: string } = {}) {
  const { text } = options;
  if (!text) return morph(key);
  return (el: HTMLElement) => {
    let last = untrack(key);
    let running: Animation | undefined;
    $effect(() => {
      const next = key();
      if (next === last) return;
      last = next;
      if (motionLevel() === 'off') return;
      running?.cancel();
      const target = el.querySelector<HTMLElement>(text);
      if (!target) return;
      running = target.animate(
        { color: ['transparent', getComputedStyle(target).color] },
        fading()
      );
    });
    return () => running?.cancel();
  };
}

export function trail(key: () => unknown) {
  return (el: HTMLElement) => {
    let last = untrack(key);
    let running: Animation | undefined;
    $effect(() => {
      const next = key();
      if (next === last) return;
      last = next;
      if (motionLevel() === 'off') return;
      running?.cancel();
      running = el.animate({ opacity: [1, 0] }, fading(FADE.long));
    });
    return () => running?.cancel();
  };
}

export function unfold(
  node: HTMLElement,
  _params?: undefined,
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  if (level === 'reduced')
    return { duration: FADE.in * tempo(), css: (t) => `opacity: ${t.toFixed(3)}` };
  const space = reveal(node, undefined, options);
  return {
    ...space,
    css: (t, u) => `${space.css!(t, u)}; opacity: ${Math.min(1, t * 1.5).toFixed(3)}`
  };
}

export function arriveCells(node: HTMLElement) {
  node.style.gridTemplateColumns = '';
  return arrive(node);
}

export function departCells(node: HTMLElement) {
  const columns = [...node.children].map((cell) => `${cell.getBoundingClientRect().width}px`);
  const leaving = depart(node);
  node.style.gridTemplateColumns = columns.join(' ');
  return leaving;
}

export function moveFocus(list: HTMLElement | undefined, index: number, target: string) {
  if (!list?.children[0] || !list.contains(document.activeElement)) return;
  requestAnimationFrame(() => {
    const staying = (selector: string) =>
      [...list.querySelectorAll<HTMLElement>(selector)].filter(
        (el) => !el.closest('[data-leaving], [inert]') && !el.matches(':disabled')
      );
    const rows = staying(target);
    const next = rows[index] ?? rows.at(-1) ?? staying('[data-list-add] button')[0];
    next?.focus({ preventScroll: true });
  });
}

export function appear(_node: HTMLElement): TransitionConfig {
  if (motionLevel() === 'off') return { duration: 0 };
  return { duration: FADE.in * tempo(), css: (t) => `opacity: ${t.toFixed(3)}` };
}

export function arriveFlush(node: HTMLElement): TransitionConfig {
  const back = 'leaving' in node.dataset;
  const arriving = arrive(node);
  if (back || motionLevel() !== 'full') return arriving;
  for (const cell of node.children)
    cell.animate({ translate: [`0px ${-RISE}px`, '0px 0px'] }, springTiming('glide'));
  return appear(node);
}
