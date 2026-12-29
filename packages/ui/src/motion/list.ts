import { cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, springTiming, type MotionLevel } from '../motion';
import {
  ARRIVE,
  EASE,
  FADE,
  SPRINGS,
  STAGGER,
  exitSpec,
  springEasing,
  tempo,
  type SpringName
} from '../tokens/springs';
import type { Point } from './geometry';
import { morphLook, morphTime } from './morph.svelte';
import { renewed } from './renewed';

export type Change = 'content' | 'layout';

export type ChangeOptions = { change?: Change };

export type Presence = { opacity: number; scale: number };

export const ABSENT: Presence = { opacity: 0, scale: ARRIVE.start };

export const PRESENT: Presence = { opacity: 1, scale: 1 };

export function presencePose(
  t: number,
  level: MotionLevel,
  from: Presence = ABSENT,
  to: Presence = PRESENT
): Presence {
  const at = Math.min(1, Math.max(0, t));
  const opacity = from.opacity + (to.opacity - from.opacity) * at;
  if (level !== 'full') return { opacity, scale: 1 };
  return { opacity, scale: from.scale + (to.scale - from.scale) * t };
}

export function presenceCss(t: number, level: MotionLevel, from?: Presence, to?: Presence) {
  const pose = presencePose(t, level, from, to);
  const opacity = `opacity: ${pose.opacity.toFixed(4)}`;
  return level === 'full' ? `${opacity}; scale: ${pose.scale.toFixed(4)}` : opacity;
}

function presenceOf(node: HTMLElement): Presence {
  const style = getComputedStyle(node);
  const opacity = parseFloat(style.opacity);
  const scale = style.scale === 'none' ? 1 : parseFloat(style.scale);
  return {
    opacity: Number.isFinite(opacity) ? opacity : 1,
    scale: Number.isFinite(scale) ? scale : 1
  };
}

function* fades(node: HTMLElement) {
  for (const animation of node.getAnimations()) {
    const effect = animation.effect;
    if (!(effect instanceof KeyframeEffect) || effect.target !== node) continue;
    if (effect.getKeyframes().some((frame) => 'opacity' in frame)) yield { animation, effect };
  }
}

function hold(node: HTMLElement) {
  for (const { animation } of fades(node)) animation.pause();
}

function steady(node: HTMLElement, start: 'introstart' | 'outrostart') {
  const cover = () => {
    for (const { effect } of fades(node)) effect.updateTiming({ fill: 'both' });
  };
  node.addEventListener(start, () => queueMicrotask(cover), { once: true });
}

type Pin = { position: string; left: string; top: string; width: string; height: string };

const pins = new WeakMap<HTMLElement, Pin>();

type Flow = { changed(leaving: boolean): void };

const flows = new WeakMap<Element, Flow>();

type Place = { x: number; y: number; left: number; top: number; width: string; height: string };

const places = new WeakMap<Element, Map<Element, Place>>();

function placeOf(node: HTMLElement): Place {
  const style = getComputedStyle(node);
  const rect = node.getBoundingClientRect();
  return {
    x: node.offsetLeft - (parseFloat(style.marginLeft) || 0),
    y: node.offsetTop - (parseFloat(style.marginTop) || 0),
    left: rect.left,
    top: rect.top,
    width: style.width,
    height: style.height
  };
}

function placesIn(parent: Element) {
  const known = places.get(parent);
  if (known) return known;
  const taken = new Map<Element, Place>();
  for (const child of parent.children)
    if (child instanceof HTMLElement && !pins.has(child)) taken.set(child, placeOf(child));
  places.set(parent, taken);
  queueMicrotask(() => places.delete(parent));
  return taken;
}

function pin(node: HTMLElement) {
  if (pins.has(node)) return;
  const { position, left, top, width, height } = node.style;
  const set = getComputedStyle(node).position;
  if (set === 'absolute' || set === 'fixed') return;
  const parent = node.parentElement;
  const place = (parent && placesIn(parent).get(node)) ?? placeOf(node);
  pins.set(node, { position, left, top, width, height });
  node.style.width = place.width;
  node.style.height = place.height;
  node.style.position = 'absolute';
  node.style.left = `${place.x}px`;
  node.style.top = `${place.y}px`;
  const after = node.getBoundingClientRect();
  node.style.left = `${place.x + place.left - after.left}px`;
  node.style.top = `${place.y + place.top - after.top}px`;
  node.dataset.leaving = '';
}

function unpin(node: HTMLElement) {
  const saved = pins.get(node);
  if (!saved) return false;
  pins.delete(node);
  Object.assign(node.style, saved);
  delete node.dataset.leaving;
  return true;
}

function dissolveCss(t: number, level: MotionLevel) {
  const { opacity, blur } = morphLook(t, level);
  return `opacity: ${opacity.toFixed(4)}${blur ? `; filter: blur(${blur.toFixed(2)}px)` : ''}`;
}

export function arrive(node: HTMLElement, { change }: ChangeOptions = {}): TransitionConfig {
  const back = pins.has(node);
  const from = back ? presenceOf(node) : ABSENT;
  if (unpin(node) && node.parentElement) flows.get(node.parentElement)?.changed(false);
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  if (change === 'content')
    return {
      duration: morphTime(level),
      css: (t) => dissolveCss(from.opacity + (1 - from.opacity) * t, level)
    };
  if (level === 'reduced')
    return {
      duration: FADE.in * tempo(),
      easing: cubicOut,
      css: (t) => presenceCss(t, level, from)
    };
  steady(node, 'introstart');
  const { duration, easing } = springEasing(SPRINGS.pop);
  const lags = !back && !!node.parentElement && flows.has(node.parentElement);
  return {
    delay: lags ? ARRIVE.lag * tempo() : 0,
    duration: duration * tempo(),
    easing,
    css: (t) => presenceCss(t, level, from)
  };
}

function departure(node: HTMLElement, change: Change | undefined): TransitionConfig {
  const level = motionLevel();
  const to = presenceOf(node);
  if (level === 'off') return { duration: 0 };
  hold(node);
  pin(node);
  if (node.parentElement) flows.get(node.parentElement)?.changed(true);
  if (change === 'content')
    return {
      duration: morphTime(level),
      css: (t) => dissolveCss(t * to.opacity, level)
    };
  if (level === 'reduced')
    return {
      duration: FADE.out * tempo(),
      easing: cubicOut,
      css: (t) => presenceCss(t, level, ABSENT, to)
    };
  steady(node, 'outrostart');
  const { duration, easing } = springEasing(exitSpec(SPRINGS.pop));
  return { duration: duration * tempo(), easing, css: (t) => presenceCss(t, level, ABSENT, to) };
}

export function depart(node: HTMLElement, { change }: ChangeOptions = {}): TransitionConfig {
  return renewed(() => departure(node, change));
}

export function flipOffset(was: Point, now: Point, current: Point, level: MotionLevel) {
  if (level !== 'full') return null;
  const x = was.x - now.x + current.x;
  const y = was.y - now.y + current.y;
  return Math.abs(x) < 0.5 && Math.abs(y) < 0.5 ? null : { x, y };
}

export type ReflowCause = { added: boolean; removed: boolean; leaving: boolean };

export function reflowPlan(cause: ReflowCause): { spring: SpringName; delay: number } {
  const closing = (cause.removed || cause.leaving) && !cause.added;
  return {
    spring: closing ? 'settle' : 'glide',
    delay: cause.leaving && !cause.added ? ARRIVE.lag : 0
  };
}

function shift(node: HTMLElement): Point {
  const value = getComputedStyle(node).translate;
  if (!value || value === 'none') return { x: 0, y: 0 };
  const [x = 0, y = 0] = value.split(' ').map((part) => parseFloat(part) || 0);
  return { x, y };
}

export function reflow() {
  return (el: HTMLElement) => {
    el.dataset.reflow = '';
    let last = new Map<HTMLElement, Point>();
    const running = new WeakMap<HTMLElement, Animation>();
    const cause: ReflowCause = { added: false, removed: false, leaving: false };
    let queued = false;

    const items = () =>
      [...el.children].filter(
        (child): child is HTMLElement => child instanceof HTMLElement && !pins.has(child)
      );
    const measure = () => {
      last = new Map(items().map((child) => [child, { x: child.offsetLeft, y: child.offsetTop }]));
    };

    const flip = () => {
      queued = false;
      const level = motionLevel();
      const plan = reflowPlan(cause);
      cause.added = cause.removed = cause.leaving = false;
      const next = new Map<HTMLElement, Point>();
      const moves: { child: HTMLElement; from: Point }[] = [];
      for (const child of items()) {
        const now = { x: child.offsetLeft, y: child.offsetTop };
        next.set(child, now);
        const was = last.get(child);
        if (!was || (was.x === now.x && was.y === now.y)) continue;
        const from = flipOffset(was, now, shift(child), level);
        if (from) moves.push({ child, from });
        else running.get(child)?.cancel();
      }
      last = next;
      for (const { child, from } of moves) {
        running.get(child)?.cancel();
        const animation = child.animate(
          { translate: [`${from.x}px ${from.y}px`, '0px 0px'] },
          {
            ...springTiming(plan.spring, { distance: Math.hypot(from.x, from.y), level }),
            delay: plan.delay * tempo(),
            fill: 'backwards'
          }
        );
        running.set(child, animation);
      }
    };

    const queue = () => {
      if (queued) return;
      queued = true;
      queueMicrotask(flip);
    };

    const sized = new ResizeObserver(() => {
      if (!queued) measure();
    });
    const watch = () => {
      sized.disconnect();
      sized.observe(el);
      for (const child of el.children) sized.observe(child);
    };
    const listed = new MutationObserver((records) => {
      for (const record of records) {
        if (record.addedNodes.length) cause.added = true;
        if (record.removedNodes.length) cause.removed = true;
      }
      watch();
      queue();
    });
    listed.observe(el, { childList: true });
    flows.set(el, {
      changed(leaving) {
        if (leaving) cause.leaving = true;
        else cause.added = true;
        queue();
      }
    });
    measure();
    watch();

    return () => {
      listed.disconnect();
      sized.disconnect();
      flows.delete(el);
      delete el.dataset.reflow;
    };
  };
}

export function staggerDelay(index: number) {
  return Math.min(Math.max(0, Math.floor(index)), STAGGER.cap) * STAGGER.step;
}

export function staggerFrames(index: number, level: MotionLevel) {
  if (level === 'off') return null;
  if (level === 'reduced') return { delay: 0, opacity: [0, 1], translate: null };
  return {
    delay: staggerDelay(index),
    opacity: [0, 1],
    translate: [`0px ${STAGGER.rise}px`, '0px 0px']
  };
}

export function stagger() {
  return (el: HTMLElement) => {
    const level = motionLevel();
    const started: Animation[] = [];
    [...el.children].forEach((child, index) => {
      const frames = staggerFrames(index, level);
      if (!frames) return;
      const delay = frames.delay * tempo();
      started.push(
        child.animate(
          { opacity: frames.opacity },
          { duration: FADE.in * tempo(), easing: EASE.out, delay, fill: 'backwards' }
        )
      );
      if (frames.translate)
        started.push(
          child.animate(
            { translate: frames.translate },
            { ...springTiming('glide', { level }), delay, fill: 'backwards' }
          )
        );
    });
    return () => {
      for (const animation of started) animation.cancel();
    };
  };
}
