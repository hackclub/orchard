import { motionLevel, type MotionLevel } from '../motion';
import { NEIGHBOR } from '../tokens/springs';
import type { Box } from './geometry';
import { drive } from './spring';

export type GroupMode = 'dim' | 'plate' | 'part';

export type GroupOptions = { media?: boolean; rows?: string };

const SKIP =
  '[data-group-plate], [aria-hidden="true"], [aria-disabled="true"], :disabled, hr, [role="separator"], [role="presentation"], [role="none"]';

export function dims(siblings: number) {
  return siblings >= NEIGHBOR.min && siblings <= NEIGHBOR.max;
}

export type PlateMove = { glide: boolean; from: Box; to: Box };

export function plateMove(current: Box | null, to: Box, level: MotionLevel): PlateMove {
  if (!current || level !== 'full') return { glide: false, from: to, to };
  return { glide: true, from: current, to };
}

export function plateTransform(shown: Box, target: Box) {
  const sx = target.width ? shown.width / target.width : 1;
  const sy = target.height ? shown.height / target.height : 1;
  return `translate(${shown.left.toFixed(2)}px, ${shown.top.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
}

function plate(el: HTMLElement, options: GroupOptions) {
  const list = el.tagName === 'UL' || el.tagName === 'OL';
  const mark = document.createElement(list ? 'li' : 'span');
  mark.dataset.groupPlate = '';
  mark.setAttribute('aria-hidden', 'true');
  if (list) mark.setAttribute('role', 'presentation');
  el.prepend(mark);

  let row: HTMLElement | null = null;
  let target: Box | null = null;
  let hide = 0;
  let hovered: HTMLElement | null = null;
  let focused: HTMLElement | null = null;

  const motion = drive({ left: 0, top: 0, width: 0, height: 0 }, (v) => {
    if (target) mark.style.transform = plateTransform(v, target);
  });

  const rowOf = (node: EventTarget | null) => {
    if (!(node instanceof Element) || !el.contains(node)) return null;
    let found: Element | null;
    if (options.rows) found = node.closest(options.rows);
    else {
      found = node;
      while (found && found.parentElement !== el) found = found.parentElement;
    }
    if (!(found instanceof HTMLElement) || found === el || !el.contains(found)) return null;
    return found.matches(SKIP) ? null : found;
  };

  const boxOf = (item: HTMLElement): Box => {
    const outer = el.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    return {
      left: inner.left - outer.left - el.clientLeft + el.scrollLeft,
      top: inner.top - outer.top - el.clientTop + el.scrollTop,
      width: inner.width,
      height: inner.height
    };
  };

  const show = (item: HTMLElement) => {
    clearTimeout(hide);
    hide = 0;
    const shown = 'on' in mark.dataset;
    if (item === row && shown) return;
    row = item;
    const to = boxOf(item);
    const style = getComputedStyle(item);
    mark.style.borderRadius = style.borderRadius;
    mark.style.setProperty('corner-shape', style.getPropertyValue('corner-shape'));
    mark.style.width = `${to.width}px`;
    mark.style.height = `${to.height}px`;
    const move = plateMove(shown ? { ...motion.values } : null, to, motionLevel());
    target = to;
    if (move.glide) {
      motion.to(to, 'glide', Math.hypot(to.left - move.from.left, to.top - move.from.top));
      mark.style.transform = plateTransform(motion.values, to);
    } else {
      motion.stop();
      motion.jump(to);
    }
    mark.dataset.on = '';
  };

  const settle = () => {
    const next = hovered ?? focused;
    if (next?.isConnected) return show(next);
    if (hide) return;
    hide = window.setTimeout(() => {
      hide = 0;
      row = null;
      delete mark.dataset.on;
    }, NEIGHBOR.grace);
  };

  const over = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    hovered = rowOf(event.target);
    settle();
  };
  const out = () => {
    hovered = null;
    settle();
  };
  const focusin = (event: FocusEvent) => {
    const item = rowOf(event.target);
    focused = item && (event.target as Element).matches(':focus-visible') ? item : null;
    settle();
  };
  const focusout = () => {
    focused = null;
    settle();
  };
  const replace = () => {
    if (!row?.isConnected || !('on' in mark.dataset)) return;
    const to = boxOf(row);
    target = to;
    mark.style.width = `${to.width}px`;
    mark.style.height = `${to.height}px`;
    motion.stop();
    motion.jump(to);
  };
  const placed = new ResizeObserver(replace);
  placed.observe(el);
  const changed = new MutationObserver((records) => {
    if (records.every((record) => record.target === el && record.addedNodes[0] === mark)) return;
    if (hovered && !hovered.isConnected) hovered = null;
    if (focused && !focused.isConnected) focused = null;
    if (row?.isConnected) {
      const to = boxOf(row);
      const still =
        target &&
        to.left === target.left &&
        to.top === target.top &&
        to.width === target.width &&
        to.height === target.height;
      return still ? undefined : replace();
    }
    if (!row) return;
    row = null;
    delete mark.dataset.on;
    settle();
  });
  changed.observe(el, { childList: true, subtree: true });

  el.addEventListener('pointerover', over);
  el.addEventListener('pointerleave', out);
  el.addEventListener('focusin', focusin);
  el.addEventListener('focusout', focusout);
  return () => {
    el.removeEventListener('pointerover', over);
    el.removeEventListener('pointerleave', out);
    el.removeEventListener('focusin', focusin);
    el.removeEventListener('focusout', focusout);
    placed.disconnect();
    changed.disconnect();
    clearTimeout(hide);
    motion.stop();
    mark.remove();
  };
}

export function group(mode: GroupMode, options: GroupOptions = {}) {
  return (el: HTMLElement) => {
    el.dataset.group = mode;
    if (options.media) el.dataset.groupMedia = '';
    const stop = mode === 'plate' ? plate(el, options) : undefined;
    return () => {
      stop?.();
      delete el.dataset.group;
      delete el.dataset.groupMedia;
    };
  };
}
