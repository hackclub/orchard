import { untrack } from 'svelte';
import { cubicInOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel as pageLevel, pace, springProgress, type MotionLevel } from '../../motion';
import { grow, type GrowEdge, type GrowKind } from '../../motion/grow.svelte';
import {
  EASE,
  REDUCED,
  SPRINGS,
  exitSpec,
  physics,
  springCurve,
  tempo,
  type SpringName
} from '../../tokens/springs';

export type { MotionLevel };

export interface OverlaySettings {
  motionLevel?: () => MotionLevel;
  holdBackground?: (held: boolean) => void;
  triggerWindow?: number;
}

export interface Pose {
  opacity: number;
  scale?: number;
  x?: number;
  y?: number;
}

const DRIFT = 6;
const REDUCED_CURVE = [0.33, 0, 0.2, 1] as const;
const REDUCED_FADE = `cubic-bezier(${REDUCED_CURVE.join(', ')})`;

function easeReduced(progress: number) {
  const [x1, y1, x2, y2] = REDUCED_CURVE;
  const along = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (along(x1, x2, middle) < progress) low = middle;
    else high = middle;
  }
  return along(y1, y2, (low + high) / 2);
}

let held = 0;

function pageHold(on: boolean) {
  held = Math.max(0, held + (on ? 1 : -1));
  document.documentElement.toggleAttribute('data-overlay', held > 0);
}

const settings: Required<OverlaySettings> = {
  motionLevel: pageLevel,
  holdBackground: pageHold,
  triggerWindow: 1000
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
  if (level === 'reduced') return { duration: REDUCED.spring, easing: EASE.inOut };
  const scale = Math.round(tempo() * pace(opts.distance) * 20) / 20;
  const key = `${name}:${opts.exit ? 1 : 0}:${scale}`;
  let curve = curves.get(key);
  if (!curve) {
    curve = springCurve(opts.exit ? exitSpec(SPRINGS[name]) : SPRINGS[name], 40, scale);
    curves.set(key, curve);
  }
  return { duration: curve.durationMs, easing: curve.easing };
}

function poseTiming(name: SpringName, opts: { exit?: boolean; distance?: number }) {
  const timing = springTiming(name, opts);
  return motionLevel() === 'reduced' ? { ...timing, easing: REDUCED_FADE } : timing;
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
    { ...poseTiming(curve, opts), fill: 'both' }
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

const INTERACTIVE = 'a[href], button, summary, [role="button"], [role="menuitem"], [role="option"]';

type Activation = { el: Element; at: number };

let activation: Activation | null = null;
let watching = false;

export function recentOpener(last: Activation | null, now: number, within: number): Element | null {
  if (!last || within <= 0) return null;
  return now - last.at <= within ? last.el : null;
}

function watchOpeners() {
  if (watching || typeof document === 'undefined') return;
  watching = true;
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const el = target?.closest(INTERACTIVE) ?? null;
      activation = el ? { el, at: performance.now() } : null;
    },
    true
  );
  document.addEventListener(
    'keydown',
    (event) => {
      const plain = !event.metaKey && !event.ctrlKey && !event.altKey;
      if (plain && (event.key === 'Enter' || event.key === ' ')) return;
      activation = null;
    },
    true
  );
}

watchOpeners();

function anchorOf(el: Element | null): Element | null {
  let from = el;
  for (let hop = 0; from && hop < 8; hop++) {
    const float: Element | null = from.closest('[popover]');
    if (!float?.id) break;
    const trigger = document.querySelector(`[popovertarget="${CSS.escape(float.id)}"]`);
    if (!trigger || trigger === from) break;
    from = trigger;
  }
  return from;
}

export function openedFrom(): Element | null {
  return anchorOf(recentOpener(activation, performance.now(), settings.triggerWindow));
}

export function holdPage(held: () => boolean) {
  $effect(() => {
    if (!held()) return;
    settings.holdBackground(true);
    return () => settings.holdBackground(false);
  });
}

const ORIGIN_SLACK = 0.25;

export function sameOrigin(a: string, b: string) {
  const one = a.split(' ').map(parseFloat);
  const two = b.split(' ').map(parseFloat);
  if (one.length !== two.length || !one.length) return false;
  return one.every((n, i) => Math.abs(n - two[i]!) < ORIGIN_SLACK);
}

function steadyOrigin(el: HTMLElement) {
  const style = el.style;
  try {
    Object.defineProperty(style, 'transformOrigin', {
      configurable: true,
      get: () => style.getPropertyValue('transform-origin'),
      set: (next: string) => {
        if (sameOrigin(style.getPropertyValue('transform-origin'), next)) return;
        style.setProperty('transform-origin', next);
      }
    });
  } catch {
    return;
  }
}

function startAt(el: HTMLElement, edge?: () => GrowEdge | undefined) {
  steadyOrigin(el);
  const from = untrack(() => edge?.());
  if (from) el.dataset.growEdge = from;
}

export function floatMotion(
  isOpen: () => boolean,
  opts: {
    kind?: GrowKind;
    trigger?: () => Element | null | undefined;
    edge?: () => GrowEdge | undefined;
  } = {}
) {
  return (el: HTMLElement) => {
    el.classList.add('ui-grow');
    const invoker = () =>
      opts.trigger?.() ??
      (el.id ? document.querySelector(`[popovertarget="${CSS.escape(el.id)}"]`) : null) ??
      (el.id ? document.querySelector(`[aria-controls="${CSS.escape(el.id)}"]`) : null);
    startAt(el, opts.edge);
    if (opts.kind !== 'tooltip') holdPage(isOpen);
    const stop = grow({
      open: isOpen,
      trigger: invoker,
      kind: opts.kind ?? 'menu',
      edge: opts.edge
    })(el);
    return () => {
      stop();
      el.classList.remove('ui-grow');
    };
  };
}

export function layerMotion(opts: {
  open: () => boolean;
  onClosed: () => void;
  kind: GrowKind;
  trigger?: () => Element | null | undefined;
  edge?: () => GrowEdge | undefined;
}) {
  return (el: HTMLElement) => {
    el.classList.add('ui-grow');
    startAt(el, opts.edge);
    holdPage(() => true);
    const stop = grow({
      open: opts.open,
      trigger: opts.trigger,
      kind: opts.kind,
      edge: opts.edge,
      onclosed: opts.onClosed
    })(el);
    return () => {
      stop();
      el.classList.remove('ui-grow');
    };
  };
}

export function morphHeight(
  outer: HTMLElement,
  curve: () => SpringName = () => 'glide',
  instant: () => boolean = () => false
) {
  const inner = outer.firstElementChild as HTMLElement | null;
  if (!inner) return;
  let last = inner.offsetHeight;
  let current: Animation | null = null;
  const observer = new ResizeObserver(() => {
    const next = inner.offsetHeight;
    if (next === last) return;
    if (last === 0 && !current) {
      last = next;
      return;
    }
    const from = current ? outer.getBoundingClientRect().height : last;
    last = next;
    current?.cancel();
    current = null;
    delete outer.dataset.morphing;
    if (motionLevel() !== 'full' || instant()) return;
    outer.dataset.morphing = '';
    const mine = outer.animate(
      [{ height: `${from}px` }, { height: `${next}px` }],
      springTiming(curve(), { distance: Math.abs(next - from) })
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

export function rise(
  _node: Element,
  { enabled = true }: { enabled?: boolean } = {}
): TransitionConfig {
  const level = motionLevel();
  if (!enabled || level === 'off') return { duration: 0 };
  if (level === 'reduced')
    return { duration: REDUCED.spring, easing: cubicInOut, css: (t) => `opacity: ${t}` };
  const glide = springProgress('glide');
  return {
    duration: glide.duration,
    css: (t) => {
      const p = glide.at(t * glide.duration);
      const opacity = Math.min(1, Math.max(0, p));
      return `opacity: ${opacity}; transform: translateY(${(1 - p) * DRIFT}px)`;
    }
  };
}

const SHAKE_STEPS = 24;

export function shake(distance: number, ...targets: (HTMLElement | undefined)[]) {
  if (motionLevel() !== 'full') return;
  const frames = Array.from({ length: SHAKE_STEPS + 1 }, (_, i) => {
    const t = i / SHAKE_STEPS;
    const x = distance * Math.exp(-4.2 * t) * Math.sin(6 * Math.PI * t);
    return { translate: `${x.toFixed(2)}px 0` };
  });
  for (const el of targets) el?.animate(frames, { ...springTiming('glide'), easing: 'linear' });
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
    const level = motionLevel();
    if (instant || level === 'off') {
      this.#velocity = 0;
      this.current = target;
      return;
    }
    if (level === 'reduced') {
      this.#ease(target);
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

  #ease(target: number) {
    const from = this.current;
    const start = performance.now();
    this.#velocity = 0;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / REDUCED.spring));
      this.current = t === 1 ? target : from + (target - from) * easeReduced(t);
      if (t < 1) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }

  stop() {
    cancelAnimationFrame(this.#frame);
  }
}
