import type { TransitionConfig } from 'svelte/transition';
import { motionLevel } from '../../motion';
import { arrive, depart, reflow, resize } from '../../motion/index';
import { FADE, tempo } from '../../tokens/springs';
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

function resizingInside(el: HTMLElement) {
  return el.getAnimations({ subtree: true }).filter(({ effect, playState }) => {
    if (playState !== 'running' || !(effect instanceof KeyframeEffect)) return false;
    if (effect.target === el) return false;
    return effect.getKeyframes().some((frame) => SIZES.some((name) => name in frame));
  });
}

type Attach = (el: HTMLElement) => () => void;

type Pace = { many?: number; nested?: boolean };

function paced(el: HTMLElement, attach: Attach, { many = Infinity, nested = false }: Pace = {}) {
  let stop: (() => void) | undefined;
  let held = false;
  let done = false;
  const start = () => {
    if (!stop && !held && !done && !typing() && el.childElementCount <= LONG) stop = attach(el);
  };
  const pause = () => {
    stop?.();
    stop = undefined;
  };
  const inside = new ResizeObserver(() => {
    const moving = held ? [] : resizingInside(el);
    if (!moving.length) return;
    held = true;
    pause();
    Promise.allSettled(moving.map(({ finished }) => finished)).then(() => {
      held = false;
      start();
    });
  });
  if (nested) inside.observe(el);
  const changed = new MutationObserver((records) => {
    const added = records.reduce((sum, record) => sum + record.addedNodes.length, 0);
    if (added > many || el.childElementCount > LONG) pause();
    start();
  });
  changed.observe(el, { childList: true });
  const listening = onTyping((quiet) => (quiet ? pause() : start()));
  start();
  return () => {
    done = true;
    inside.disconnect();
    changed.disconnect();
    listening();
    pause();
  };
}

export function sized() {
  return (el: HTMLElement) => paced(el, resize(), { nested: true });
}

export function flow() {
  return (el: HTMLElement) => {
    const unflow = paced(el, reflow(), { many: MANY });
    const unsize = sized()(el);
    return () => {
      unflow();
      unsize();
    };
  };
}
