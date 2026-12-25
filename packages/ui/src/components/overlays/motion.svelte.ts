import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import {
  EASE,
  SPRINGS,
  exitSpec,
  physics,
  springCurve,
  springEasing,
  tempo,
  type SpringName
} from '../../tokens/springs';

export type MotionLevel = 'full' | 'reduced' | 'off';

export interface OverlaySettings {
  motionLevel?: () => MotionLevel;
  holdBackground?: (held: boolean) => void;
}

export interface Pose {
  opacity: number;
  scale?: number;
  x?: number;
  y?: number;
}

const REDUCED_MS = 260;
const DRIFT = 6;

let held = 0;

function pageLevel(): MotionLevel {
  if (typeof document === 'undefined') return 'off';
  const classes = document.documentElement.classList;
  if (classes.contains('motion-off')) return 'off';
  if (classes.contains('motion-reduce')) return 'reduced';
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
}

function pageHold(on: boolean) {
  held = Math.max(0, held + (on ? 1 : -1));
  document.documentElement.toggleAttribute('data-overlay', held > 0);
}

const settings: Required<OverlaySettings> = {
  motionLevel: pageLevel,
  holdBackground: pageHold
};

export function configureOverlays(next: OverlaySettings) {
  Object.assign(settings, next);
}

export const motionLevel = () => settings.motionLevel();

const curves = new Map<string, { easing: string; durationMs: number }>();

export function springTiming(
  name: SpringName,
  opts: { exit?: boolean; distance?: number } = {}
): KeyframeAnimationOptions {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  if (level === 'reduced') return { duration: REDUCED_MS, easing: EASE.inOut };
  const pace = opts.distance ? Math.min(1.6, Math.max(0.55, Math.sqrt(opts.distance / 420))) : 1;
  const scale = Math.round(tempo() * pace * 20) / 20;
  const key = `${name}:${opts.exit ? 1 : 0}:${scale}`;
  let curve = curves.get(key);
  if (!curve) {
    curve = springCurve(opts.exit ? exitSpec(SPRINGS[name]) : SPRINGS[name], 40, scale);
    curves.set(key, curve);
  }
  return { duration: curve.durationMs, easing: curve.easing };
}

const running = new WeakMap<Element, Animation>();

function transformOf(pose: Pose) {
  if (motionLevel() === 'reduced') return 'none';
  return `translate(${pose.x ?? 0}px, ${pose.y ?? 0}px) scale(${pose.scale ?? 1})`;
}

export function moveTo(
  el: HTMLElement,
  to: Pose,
  curve: SpringName,
  opts: { from?: Pose; exit?: boolean; distance?: number } = {}
): Animation {
  const previous = running.get(el);
  const live = getComputedStyle(el);
  const start =
    opts.from && !previous
      ? { opacity: String(opts.from.opacity), transform: transformOf(opts.from) }
      : { opacity: live.opacity, transform: live.transform };
  const animation = el.animate(
    [start, { opacity: String(to.opacity), transform: transformOf(to) }],
    { ...springTiming(curve, opts), fill: 'both' }
  );
  previous?.cancel();
  running.set(el, animation);
  return animation;
}

export function settle(el: Element, animation: Animation) {
  if (running.get(el) !== animation) return false;
  running.delete(el);
  animation.cancel();
  return true;
}

function afterwards(el: Element, animation: Animation, done: () => void) {
  animation.finished
    .then(() => {
      if (running.get(el) === animation) done();
    })
    .catch(() => {});
}

function restingRect(el: HTMLElement) {
  const effect = running.get(el)?.effect;
  if (!(effect instanceof KeyframeEffect)) return el.getBoundingClientRect();
  effect.target = null;
  const rect = el.getBoundingClientRect();
  effect.target = el;
  return rect;
}

function pinInPlace(el: HTMLElement, rect: DOMRect | null) {
  if (!rect || rect.width === 0) return null;
  el.style.setProperty('--pin-left', '0px');
  el.style.setProperty('--pin-top', '0px');
  el.style.setProperty('--pin-width', `${rect.width}px`);
  el.classList.add('motion-pinned');
  const origin = restingRect(el);
  el.style.setProperty('--pin-left', `${rect.left - origin.left}px`);
  el.style.setProperty('--pin-top', `${rect.top - origin.top}px`);
  return () => {
    el.classList.remove('motion-pinned');
    el.style.removeProperty('--pin-left');
    el.style.removeProperty('--pin-top');
    el.style.removeProperty('--pin-width');
  };
}

export function floatMotion(isOpen: () => boolean) {
  return (el: HTMLElement) => {
    let rect: DOMRect | null = null;
    let display = 'flex';
    let was = untrack(isOpen);
    let exiting = false;
    let unpin: (() => void) | null = null;

    const away = (): Pose => {
      const side = el.dataset.side;
      const drift = side === 'top' || side === 'left' ? DRIFT : -DRIFT;
      return side === 'left' || side === 'right'
        ? { opacity: 0, scale: 0.96, x: drift }
        : { opacity: 0, scale: 0.96, y: drift };
    };
    const release = () => {
      exiting = false;
      unpin?.();
      unpin = null;
    };
    const pin = () => {
      if (exiting && !unpin && !el.matches(':popover-open')) unpin = pinInPlace(el, rect);
    };
    const track = () => {
      if (!was || exiting) return;
      const next = restingRect(el);
      if (next.width === 0) return;
      rect = next;
      display = getComputedStyle(el).display;
    };
    const placed = new MutationObserver(track);
    placed.observe(el, { attributes: true, attributeFilter: ['style'] });
    const onleave = (event: Event) => {
      if ((event as ToggleEvent).newState !== 'closed') return;
      rect ??= restingRect(el);
      queueMicrotask(pin);
    };
    el.addEventListener('beforetoggle', onleave);

    $effect(() => {
      if (!isOpen()) return;
      settings.holdBackground(true);
      return () => settings.holdBackground(false);
    });

    $effect(() => {
      const open = isOpen();
      if (open === was) return;
      was = open;
      release();
      if (open) {
        rect = null;
        const fresh = !running.has(el);
        el.style.display = '';
        const enter = moveTo(el, { opacity: 1 }, 'snappy', fresh ? { from: away() } : {});
        afterwards(el, enter, () => settle(el, enter));
        return;
      }
      el.style.display = display;
      exiting = true;
      pin();
      const exit = moveTo(el, away(), 'snappy');
      afterwards(el, exit, () => {
        release();
        el.style.display = '';
        settle(el, exit);
      });
    });

    return () => {
      placed.disconnect();
      el.removeEventListener('beforetoggle', onleave);
      running.get(el)?.cancel();
    };
  };
}

export function layerMotion(opts: {
  closing: () => boolean;
  onClosed: () => void;
  from: () => Pose;
  enter: SpringName;
  leave: SpringName;
}) {
  return (el: HTMLElement) => {
    const from = untrack(opts.from);
    const distance = Math.abs(from.x ?? 0) + Math.abs(from.y ?? 0);
    const enter = moveTo(el, { opacity: 1 }, opts.enter, { from, distance });
    afterwards(el, enter, () => settle(el, enter));
    let was = false;
    $effect(() => {
      const closing = opts.closing();
      if (closing === was) return;
      was = closing;
      if (closing) {
        const exit = moveTo(el, untrack(opts.from), opts.leave, { exit: true, distance });
        afterwards(el, exit, opts.onClosed);
        return;
      }
      const back = moveTo(el, { opacity: 1 }, opts.enter);
      afterwards(el, back, () => settle(el, back));
    });
    $effect(() => {
      settings.holdBackground(true);
      return () => settings.holdBackground(false);
    });
    return () => running.get(el)?.cancel();
  };
}

export function morphHeight(outer: HTMLElement) {
  const inner = outer.firstElementChild as HTMLElement | null;
  if (!inner) return;
  let last = inner.offsetHeight;
  let current: Animation | null = null;
  const observer = new ResizeObserver(() => {
    const next = inner.offsetHeight;
    if (next === last) return;
    const from = current ? outer.getBoundingClientRect().height : last;
    last = next;
    current?.cancel();
    current = null;
    delete outer.dataset.morphing;
    if (motionLevel() !== 'full') return;
    outer.dataset.morphing = '';
    const mine = outer.animate(
      [{ height: `${from}px` }, { height: `${next}px` }],
      springTiming('glide', { distance: Math.abs(next - from) })
    );
    current = mine;
    mine.finished
      .then(() => {
        if (current !== mine) return;
        current = null;
        delete outer.dataset.morphing;
      })
      .catch(() => {});
  });
  observer.observe(inner);
  return () => {
    observer.disconnect();
    current?.cancel();
  };
}

export function rise(_node: Element): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  if (level === 'reduced') return { duration: REDUCED_MS, css: (t) => `opacity: ${t}` };
  const glide = springEasing(SPRINGS.glide);
  return {
    duration: glide.duration,
    css: (t) => {
      const p = glide.easing(t);
      const opacity = Math.min(1, Math.max(0, p));
      return `opacity: ${opacity}; transform: translateY(${(1 - p) * DRIFT}px)`;
    }
  };
}

export class Spring {
  current = $state(0);
  #target: number;
  #velocity = 0;
  #frame = 0;

  constructor(initial: number) {
    this.current = initial;
    this.#target = initial;
  }

  to(target: number, name: SpringName = 'smooth', instant = false) {
    this.#target = target;
    cancelAnimationFrame(this.#frame);
    if (instant || motionLevel() !== 'full') {
      this.#velocity = 0;
      this.current = target;
      return;
    }
    const { mass, stiffness, damping } = physics(SPRINGS[name]);
    let last = performance.now();
    const step = (now: number) => {
      let left = Math.min(0.064, (now - last) / 1000);
      last = now;
      let value = this.current;
      while (left > 0) {
        const dt = Math.min(0.004, left);
        const pull = -stiffness * (value - this.#target) - damping * this.#velocity;
        this.#velocity += (pull / mass) * dt;
        value += this.#velocity * dt;
        left -= dt;
      }
      if (Math.abs(value - this.#target) < 0.001 && Math.abs(this.#velocity) < 0.01) {
        this.#velocity = 0;
        this.current = this.#target;
        return;
      }
      this.current = value;
      this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }

  stop() {
    cancelAnimationFrame(this.#frame);
  }
}
