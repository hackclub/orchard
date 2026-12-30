import { cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, springTiming, type MotionLevel } from '../motion';
import {
  ARRIVE,
  EASE,
  FADE,
  LEAVE,
  RIPPLE,
  STAGGER,
  tempo,
  type SpringName
} from '../tokens/springs';
import { flight } from './flight';
import { giveRoom, isLofted, loft, unloft } from './loft';
import type { Point } from './geometry';
import { momentum } from './momentum';
import { morphLook, morphTime } from './morph.svelte';
import { renewed } from './renewed';
import { wasThrown } from './swipe';

export type Change = 'content' | 'layout';

export type ChangeOptions = { change?: Change };

export type Toward = 'up' | 'down' | 'left' | 'right';

export type DepartOptions = ChangeOptions & { toward?: Toward };

export type Presence = { opacity: number; scale: number; x?: number; y?: number };

export const ABSENT: Presence = { opacity: 0, scale: ARRIVE.start };

export const PRESENT: Presence = { opacity: 1, scale: 1 };

type Pin = {
  lofted?: boolean;
  position: string;
  left: string;
  top: string;
  width: string;
  height: string;
};

const pins = new WeakMap<HTMLElement, Pin>();

const between = (from: number, to: number, t: number) => from + (to - from) * t;

export function presencePose(
  t: number,
  level: MotionLevel,
  from: Presence = ABSENT,
  to: Presence = PRESENT
): Presence {
  const at = Math.min(1, Math.max(0, t));
  const opacity = between(from.opacity, to.opacity, at);
  if (level !== 'full') return { opacity, scale: 1 };
  const pose: Presence = { opacity, scale: between(from.scale, to.scale, t) };
  for (const axis of ['x', 'y'] as const) {
    if (from[axis] === undefined && to[axis] === undefined) continue;
    pose[axis] = between(from[axis] ?? 0, to[axis] ?? 0, t);
  }
  return pose;
}

export function presenceCss(t: number, level: MotionLevel, from?: Presence, to?: Presence) {
  const pose = presencePose(t, level, from, to);
  const opacity = `opacity: ${pose.opacity.toFixed(4)}`;
  if (level !== 'full') return opacity;
  const moves = pose.x !== undefined || pose.y !== undefined;
  const travel = moves
    ? `; translate: ${(pose.x ?? 0).toFixed(2)}px ${(pose.y ?? 0).toFixed(2)}px`
    : '';
  return `${opacity}; scale: ${pose.scale.toFixed(4)}${travel}`;
}

function presenceOf(node: HTMLElement): Required<Presence> {
  const style = getComputedStyle(node);
  const opacity = parseFloat(style.opacity);
  const scale = style.scale === 'none' ? 1 : parseFloat(style.scale);
  return {
    opacity: Number.isFinite(opacity) ? opacity : 1,
    scale: Number.isFinite(scale) ? scale : 1,
    ...shift(node)
  };
}

type Speeds = { scale: number; x: number; y: number };

const STILL: Speeds = { scale: 0, x: 0, y: 0 };

function speedsOf(node: HTMLElement): Speeds {
  const travel = momentum(node, 'translate')?.velocity ?? [];
  return {
    scale: momentum(node, 'scale')?.velocity[0] ?? 0,
    x: travel[0] ?? 0,
    y: travel[1] ?? 0
  };
}

function voyage(
  from: Required<Presence>,
  to: Required<Presence>,
  speeds: Speeds,
  name: SpringName,
  leaving: boolean
) {
  const trip = flight(
    {
      scale: { from: from.scale, to: to.scale, velocity: speeds.scale, grain: 0.001 },
      x: { from: from.x, to: to.x, velocity: speeds.x },
      y: { from: from.y, to: to.y, velocity: speeds.y },
      gone: { from: 0, to: 1, grain: 0.002 }
    },
    name,
    { distance: Math.hypot(to.x - from.x, to.y - from.y) }
  );
  const fade = FADE.in * tempo();
  const { from: start, to: end } = LEAVE.fade;
  const last = trip.frames.gone.findIndex((share) => share >= LEAVE.done);
  const duration = leaving && last > 0 ? last * trip.step : trip.duration;
  return {
    duration: leaving ? duration : Math.max(duration, fade),
    css(ms: number) {
      const { scale, x, y, gone } = trip.at(ms);
      const faded = leaving ? (gone.value - start) / (end - start) : ms / fade;
      const opacity = between(from.opacity, to.opacity, Math.min(1, Math.max(0, faded)));
      return `opacity: ${opacity.toFixed(4)}; scale: ${scale.value.toFixed(4)}; translate: ${x.value.toFixed(2)}px ${y.value.toFixed(2)}px`;
    }
  };
}

function besideOf(node: HTMLElement): 'x' | 'y' {
  const flat = [node.nextElementSibling, node.previousElementSibling].some(
    (other) =>
      other instanceof HTMLElement &&
      !pins.has(other) &&
      other.offsetTop === node.offsetTop &&
      other.offsetLeft !== node.offsetLeft
  );
  return flat ? 'x' : 'y';
}

export function seamOf(
  size: { width: number; height: number },
  axis: 'x' | 'y',
  first = false
): Point {
  const side = axis === 'x' ? size.width : size.height;
  const share = first ? (1 - LEAVE.scale) / 2 : LEAVE.share;
  const by = -Math.min(LEAVE.most, side * share);
  return axis === 'x' ? { x: by, y: 0 } : { x: 0, y: by };
}

function awayTo(node: HTMLElement, toward: Toward): Point {
  const { left, right, top, bottom } = node.getBoundingClientRect();
  const screen = document.documentElement;
  if (toward === 'left') return { x: -Math.max(right, LEAVE.most), y: 0 };
  if (toward === 'right') return { x: Math.max(screen.clientWidth - left, LEAVE.most), y: 0 };
  if (toward === 'up') return { x: 0, y: -Math.max(bottom, LEAVE.most) };
  return { x: 0, y: Math.max(innerHeight - top, LEAVE.most) };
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
  if (isLofted(node)) {
    pins.set(node, { lofted: true, position: '', left: '', top: '', width: '', height: '' });
    giveRoom(node);
    node.dataset.leaving = '';
    return;
  }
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
  if (saved.lofted) unloft(node);
  else {
    const { position, left, top, width, height } = saved;
    Object.assign(node.style, { position, left, top, width, height });
  }
  delete node.dataset.leaving;
  return true;
}

function dissolveCss(t: number, level: MotionLevel) {
  const { opacity, blur } = morphLook(t, level);
  return `opacity: ${opacity.toFixed(4)}${blur ? `; filter: blur(${blur.toFixed(2)}px)` : ''}`;
}

export function arrive(node: HTMLElement, { change }: ChangeOptions = {}): TransitionConfig {
  const back = pins.has(node);
  const from: Presence = back ? presenceOf(node) : { ...ABSENT };
  const seen = isLofted(node) ? node.getBoundingClientRect() : null;
  if (unpin(node) && node.parentElement) flows.get(node.parentElement)?.changed(false);
  if (seen) {
    const rests = node.getBoundingClientRect();
    from.x = (from.x ?? 0) + seen.left - rests.left;
    from.y = (from.y ?? 0) + seen.top - rests.top;
  }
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
  const home = homeOf(node);
  const by = ARRIVE.from / LEAVE.share;
  const seam = seamOf({ width: by, height: by }, besideOf(node));
  const start = back ? { ...home, ...from } : { ...ABSENT, x: home.x + seam.x, y: home.y + seam.y };
  const trip = voyage(start, { ...PRESENT, ...home }, back ? speedsOf(node) : STILL, 'pop', false);
  const lags = !back && !!node.parentElement && flows.has(node.parentElement);
  return {
    delay: lags ? ARRIVE.lag * tempo() : 0,
    duration: trip.duration,
    css: (t) => trip.css(t * trip.duration)
  };
}

function departure(node: HTMLElement, { change, toward }: DepartOptions): TransitionConfig {
  const level = motionLevel();
  const to = presenceOf(node);
  if (level === 'off') return { duration: 0 };
  const home = homeOf(node);
  const speeds = level === 'full' ? speedsOf(node) : STILL;
  const size = { width: node.offsetWidth, height: node.offsetHeight };
  const seam = seamOf(size, besideOf(node), !node.previousElementSibling);
  hold(node);
  if (level === 'full' && toward) loft(node);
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
  if (wasThrown(node))
    return {
      duration: LEAVE.throw * tempo(),
      css: (t) => `opacity: ${Math.min(to.opacity, t * 2).toFixed(4)}`
    };
  if (toward) {
    const by = awayTo(node, toward);
    const trip = voyage(
      to,
      { opacity: 0, scale: PRESENT.scale, x: to.x + by.x, y: to.y + by.y },
      speeds,
      'smooth',
      true
    );
    return { duration: trip.duration, css: (t) => trip.css((1 - t) * trip.duration) };
  }
  const trip = voyage(
    to,
    { opacity: 0, scale: LEAVE.scale, x: home.x + seam.x, y: home.y + seam.y },
    speeds,
    'settle',
    true
  );
  return { duration: trip.duration, css: (t) => trip.css((1 - t) * trip.duration) };
}

export function depart(node: HTMLElement, options: DepartOptions = {}): TransitionConfig {
  return renewed(() => departure(node, options));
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

export function rippleDelay(index: number) {
  return Math.min(Math.max(0, index), RIPPLE.cap) * RIPPLE.step;
}

function shift(node: HTMLElement): Point {
  const value = getComputedStyle(node).translate;
  if (!value || value === 'none') return { x: 0, y: 0 };
  const sizes = [node.offsetWidth, node.offsetHeight];
  const [x = 0, y = 0] = value.split(' ').map((part, i) => {
    const number = parseFloat(part) || 0;
    return part.endsWith('%') ? (number / 100) * sizes[i] : number;
  });
  return { x, y };
}

const homes = new WeakMap<HTMLElement, Point>();

function homeOf(node: HTMLElement): Point {
  if (momentum(node, 'translate')) return homes.get(node) ?? { x: 0, y: 0 };
  const home = shift(node);
  homes.set(node, home);
  return home;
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
        (child): child is HTMLElement =>
          child instanceof HTMLElement && !pins.has(child) && !isLofted(child)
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
      const speeds = moves.map(({ child }) => momentum(child, 'translate')?.velocity ?? [0, 0]);
      moves.forEach(({ child, from }, index) => {
        const [vx = 0, vy = 0] = speeds[index];
        const start = {
          x: { value: from.x, velocity: vx },
          y: { value: from.y, velocity: vy }
        };
        const rests = vx === 0 && vy === 0;
        const trip = flight(
          { x: { from: from.x, to: 0, velocity: vx }, y: { from: from.y, to: 0, velocity: vy } },
          plan.spring,
          {
            distance: Math.hypot(from.x, from.y),
            lead: rests
              ? { ms: (plan.delay + rippleDelay(index)) * tempo(), at: () => start }
              : undefined
          }
        );
        running.get(child)?.cancel();
        const animation = child.animate(
          {
            translate: trip.frames.x.map(
              (x, i) => `${x.toFixed(2)}px ${trip.frames.y[i].toFixed(2)}px`
            )
          },
          trip.duration
        );
        running.set(child, animation);
      });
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
