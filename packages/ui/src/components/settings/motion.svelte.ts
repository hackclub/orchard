import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import { arrive, depart, drive, motionLevel, reveal, springTiming } from '../../motion/index';
import { layoutSize, localBox, type Box } from '../../motion/geometry';
import { plateTransform } from '../../motion/group';
import { EASE, FADE, tempo } from '../../tokens/springs';

const RISE = 8;

const fading = (duration: number = FADE.in) => ({ duration: duration * tempo(), easing: EASE.out });

export function follow(active: () => HTMLElement | null | undefined) {
  return (mark: HTMLElement) => {
    const track = mark.parentElement;
    if (!track) return;
    let target: Box | null = null;
    const motion = drive({ left: 0, top: 0, width: 0, height: 0 }, (box) => {
      if (target) mark.style.transform = plateTransform(box, target);
    });

    const place = (glides: boolean) => {
      const el = untrack(active);
      if (!el?.offsetWidth) {
        delete mark.dataset.on;
        target = null;
        return;
      }
      const shown = target;
      const to = localBox(
        track.getBoundingClientRect(),
        el.getBoundingClientRect(),
        layoutSize(track),
        { x: track.clientLeft - track.scrollLeft, y: track.clientTop - track.scrollTop }
      );
      target = to;
      mark.style.width = `${to.width}px`;
      mark.style.height = `${to.height}px`;
      mark.dataset.on = '';
      const level = motionLevel();
      if (shown && glides && level === 'full') {
        motion.to(to, 'glide', Math.hypot(to.left - shown.left, to.top - shown.top));
        mark.style.transform = plateTransform(motion.values, to);
        return;
      }
      motion.stop();
      motion.jump(to);
      if (shown && glides && level === 'reduced') mark.animate({ opacity: [0, 1] }, fading());
    };

    $effect(() => {
      active();
      place(true);
    });
    const sized = new ResizeObserver(() => place(motion.moving()));
    sized.observe(track);
    return () => {
      sized.disconnect();
      motion.stop();
    };
  };
}

export function swap(key: () => unknown, options: { rise?: boolean; text?: string } = {}) {
  return (el: HTMLElement) => {
    let last = untrack(key);
    let running: Animation[] = [];
    $effect(() => {
      const next = key();
      if (next === last) return;
      last = next;
      const level = motionLevel();
      if (level === 'off') return;
      for (const animation of running) animation.cancel();
      const target = options.text ? el.querySelector<HTMLElement>(options.text) : el;
      if (!target) return;
      const shown = options.text
        ? { color: ['transparent', getComputedStyle(target).color] }
        : { opacity: [0, 1] };
      running = [target.animate(shown, fading())];
      if (options.rise && level === 'full')
        running.push(
          target.animate({ translate: [`0px ${RISE}px`, '0px 0px'] }, springTiming('glide'))
        );
    });
    return () => {
      for (const animation of running) animation.cancel();
    };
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
