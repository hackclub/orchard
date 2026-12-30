import type { TransitionConfig } from 'svelte/transition';
import { cubicOut } from 'svelte/easing';
import { arrive, depart, flight, momentum, motionLevel, renewed } from '../../motion/index';
import { ARRIVE, FADE, tempo } from '../../tokens/springs';

const frozen = new WeakMap<HTMLElement, string>();
const lists = new WeakMap<Element, string>();

function columnsOf(node: HTMLElement) {
  const own = getComputedStyle(node).gridTemplateColumns;
  const list = node.parentElement;
  if (!list || !own.startsWith('subgrid')) return own;
  const known = lists.get(list);
  if (known !== undefined) return known;
  const shared = getComputedStyle(list).gridTemplateColumns;
  lists.set(list, shared);
  queueMicrotask(() => lists.delete(list));
  return shared;
}

export function arriveRow(node: HTMLElement): TransitionConfig {
  const before = frozen.get(node);
  if (before !== undefined) {
    node.style.gridTemplateColumns = before;
    frozen.delete(node);
  }
  return arrive(node);
}

export function departRow(node: HTMLElement) {
  const columns = columnsOf(node);
  const leave = depart(node);
  if (!frozen.has(node)) frozen.set(node, node.style.gridTemplateColumns);
  node.style.gridTemplateColumns = columns;
  return leave;
}

export function settleDown(el: HTMLElement) {
  const box = el.parentElement;
  if (!box) return;
  let last = el.offsetTop;
  let running: Animation | undefined;
  const follow = () => {
    const now = el.offsetTop;
    const by = last - now;
    last = now;
    if (Math.abs(by) < 0.5 || 'leaving' in el.dataset) return;
    const { translate } = getComputedStyle(el);
    const from = by + (parseFloat(translate.split(' ')[1]) || 0);
    const velocity = momentum(el, 'translate')?.velocity[1] ?? 0;
    running?.cancel();
    if (motionLevel() !== 'full') return;
    const trip = flight({ y: { from, to: 0, velocity } }, by > 0 ? 'settle' : 'glide');
    running = el.animate(
      { translate: trip.frames.y.map((y) => `0px ${y.toFixed(2)}px`) },
      {
        duration: trip.duration,
        delay: by > 0 && !velocity ? ARRIVE.lag * tempo() : 0,
        fill: 'backwards'
      }
    );
  };
  const observer = new ResizeObserver(follow);
  observer.observe(box);
  return () => {
    observer.disconnect();
    running?.cancel();
  };
}

const cells = new WeakMap<HTMLElement, { display: string; gridTemplateColumns: string }>();

export function arriveCells(node: HTMLElement): TransitionConfig {
  const before = cells.get(node);
  if (before) {
    Object.assign(node.style, before);
    cells.delete(node);
  }
  return arrive(node);
}

export function departCells(node: HTMLElement) {
  const size = () => {
    const scale = parseFloat(getComputedStyle(node).scale) || 1;
    return [...node.children]
      .map((cell) => cell.getBoundingClientRect().width / scale)
      .filter((width) => width > 0);
  };
  const freeze = (widths: number[]) => {
    if (cells.has(node)) return;
    const { display, gridTemplateColumns } = node.style;
    cells.set(node, { display, gridTemplateColumns });
    node.style.display = 'grid';
    node.style.gridTemplateColumns = widths.map((width) => `${width}px`).join(' ');
  };
  return renewed(() => {
    const widths = size();
    const leaving = depart(node);
    freeze(widths);
    return leaving;
  });
}

const placed = new WeakMap<HTMLElement, Record<string, string>>();

const shownAt = (node: HTMLElement) => {
  const opacity = parseFloat(getComputedStyle(node).opacity);
  return Number.isFinite(opacity) ? opacity : 1;
};

export function swapIn(node: HTMLElement): TransitionConfig {
  const before = placed.get(node);
  const from = before ? shownAt(node) : 0;
  if (before) {
    Object.assign(node.style, before);
    placed.delete(node);
  }
  if (motionLevel() === 'off') return { duration: 0 };
  return {
    duration: FADE.in * tempo(),
    easing: cubicOut,
    css: (t) => `opacity: ${from + (1 - from) * t}`
  };
}

export function swapOut(node: HTMLElement): TransitionConfig {
  const lay = () => {
    const from = shownAt(node);
    if (!placed.has(node)) {
      const { position, top, left, width } = node.style;
      const at = { x: node.offsetLeft, y: node.offsetTop, width: node.offsetWidth };
      placed.set(node, { position, top, left, width });
      Object.assign(node.style, {
        position: 'absolute',
        left: `${at.x}px`,
        top: `${at.y}px`,
        width: `${at.width}px`
      });
    }
    return from;
  };
  return renewed(() => {
    const from = lay();
    if (motionLevel() === 'off') return { duration: 0 };
    return {
      duration: FADE.out * tempo(),
      easing: cubicOut,
      css: (t) => `opacity: ${from * t}`
    };
  });
}
