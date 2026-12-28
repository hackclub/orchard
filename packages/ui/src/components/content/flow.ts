import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, springTiming } from '../../motion';
import { arrive, depart, reflow } from '../../motion/index';
import { ARRIVE, FADE, tempo } from '../../tokens/springs';
import { onTyping, typing } from './typing';

const LONG = 200;
const MANY = 6;
const STILL: TransitionConfig = { duration: 0 };

function flowOf(node: HTMLElement): HTMLElement | null {
  const parent = node.parentElement;
  return parent && ('flow' in parent.dataset || 'reflow' in parent.dataset) ? parent : null;
}

export function flowing(node: HTMLElement): boolean {
  return !!flowOf(node);
}

function still(node: HTMLElement): boolean {
  return typing() || (flowOf(node)?.childElementCount ?? 0) > LONG;
}

export function fade(
  _node: Element,
  _params?: unknown,
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  if (motionLevel() === 'off' || typing()) return STILL;
  return {
    duration: (options.direction === 'out' ? FADE.out : FADE.in) * tempo(),
    css: (t) => `opacity: ${t}`
  };
}

export function flowIn(node: HTMLElement): TransitionConfig {
  if (still(node)) return STILL;
  return flowing(node) ? arrive(node) : fade(node);
}

export function flowOut(node: HTMLElement): TransitionConfig | (() => TransitionConfig) {
  return still(node) || !flowing(node) ? STILL : depart(node);
}

export function appear(node: HTMLElement): TransitionConfig {
  return typing() ? STILL : arrive(node);
}

export function vanish(node: HTMLElement): TransitionConfig | (() => TransitionConfig) {
  return typing() ? STILL : depart(node);
}

const SIZES = ['height', 'maxHeight', 'blockSize', 'gridTemplateRows'];

function resizesInside(el: HTMLElement, mine: Animation | undefined) {
  return el.getAnimations({ subtree: true }).some((animation) => {
    if (animation === mine || animation.playState !== 'running') return false;
    const { effect } = animation;
    return (
      effect instanceof KeyframeEffect &&
      effect.target !== el &&
      effect.getKeyframes().some((frame) => SIZES.some((name) => name in frame))
    );
  });
}

export function sized() {
  return (el: HTMLElement) => {
    let running: Animation | undefined;
    let windowChanged = false;
    let frame = 0;

    const read = () => {
      const { width, height } = getComputedStyle(el);
      return { width: parseFloat(width) || 0, height: parseFloat(height) || 0 };
    };
    const natural = () => {
      const effect = running?.effect;
      if (!(effect instanceof KeyframeEffect)) return read();
      effect.target = null;
      const size = read();
      effect.target = el;
      return size;
    };
    const stop = () => {
      running?.cancel();
      running = undefined;
      delete el.dataset.resizing;
    };

    let last = read();

    const check = () => {
      const shown = read();
      const next = natural();
      if (Math.abs(next.height - last.height) < 0.5 && Math.abs(next.width - last.width) < 0.5)
        return;
      const widened = Math.abs(next.width - last.width) >= 0.5;
      const from = running ? shown.height : last.height;
      const appearing = !last.height;
      last = next;
      stop();
      if (appearing || !next.height || widened || windowChanged || typing()) return;
      if (motionLevel() !== 'full' || el.childElementCount > LONG) return;
      if (resizesInside(el, running)) return;
      const leaving = [...el.children].some(
        (child) => child instanceof HTMLElement && 'leaving' in child.dataset
      );
      el.dataset.resizing = '';
      const mine = el.animate([{ height: `${from}px` }, { height: `${next.height}px` }], {
        ...springTiming(leaving ? 'settle' : 'glide', { distance: Math.abs(next.height - from) }),
        delay: leaving ? ARRIVE.lag * tempo() : 0,
        fill: 'backwards'
      });
      running = mine;
      mine.onfinish = () => {
        if (running === mine) stop();
      };
    };

    const sizes = new ResizeObserver(check);
    sizes.observe(el);
    const children = new MutationObserver(check);
    children.observe(el, { childList: true });
    const resized = () => {
      windowChanged = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => (windowChanged = false));
      });
    };
    window.addEventListener('resize', resized);
    return () => {
      sizes.disconnect();
      children.disconnect();
      window.removeEventListener('resize', resized);
      cancelAnimationFrame(frame);
      stop();
    };
  };
}

export function flow() {
  return (el: HTMLElement) => {
    let stop: (() => void) | undefined;
    const start = () => {
      if (!stop && !typing() && el.childElementCount <= LONG) stop = reflow()(el);
    };
    const pause = () => {
      stop?.();
      stop = undefined;
    };
    const changed = new MutationObserver((records) => {
      const added = records.reduce((sum, record) => sum + record.addedNodes.length, 0);
      if (added > MANY || el.childElementCount > LONG) pause();
      start();
    });
    changed.observe(el, { childList: true });
    const listening = onTyping((quiet) => (quiet ? pause() : start()));
    start();
    const unsize = sized()(el);
    return () => {
      changed.disconnect();
      listening();
      pause();
      unsize();
    };
  };
}
