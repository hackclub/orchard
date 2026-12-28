import { cubicInOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import {
  EASE,
  FADE,
  PACE,
  REDUCED,
  SPRINGS,
  exitSpec,
  physics,
  samplePhysics,
  springCurve,
  tempo,
  type SpringName
} from './tokens/springs';

export type MotionLevel = 'full' | 'reduced' | 'off';

export function motionLevel(): MotionLevel {
  if (typeof document === 'undefined') return 'off';
  const { classList } = document.documentElement;
  if (classList.contains('motion-off')) return 'off';
  if (classList.contains('motion-reduce')) return 'reduced';
  if (classList.contains('motion-full')) return 'full';
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full';
}

export function pace(distance?: number) {
  if (!distance || distance <= PACE.near) return 1;
  if (distance >= PACE.far) return PACE.max;
  return 1 + ((distance - PACE.near) / (PACE.far - PACE.near)) * (PACE.max - 1);
}

const curves = new Map<string, { easing: string; durationMs: number }>();

export function springTiming(
  name: SpringName,
  opts: { exit?: boolean; distance?: number; level?: MotionLevel } = {}
): { duration: number; easing?: string } {
  const level = opts.level ?? motionLevel();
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

export function springProgress(
  name: SpringName,
  opts: { exit?: boolean; distance?: number } = {}
): { duration: number; at: (ms: number) => number } {
  const spec = opts.exit ? exitSpec(SPRINGS[name]) : SPRINGS[name];
  const { points, durationMs } = samplePhysics(physics(spec, tempo() * pace(opts.distance)));
  const step = durationMs / (points.length - 1);
  return {
    duration: durationMs,
    at: (ms) => {
      if (ms <= 0) return 0;
      if (ms >= durationMs) return 1;
      const x = ms / step;
      const i = Math.floor(x);
      return points[i] + (points[i + 1] - points[i]) * (x - i);
    }
  };
}

const SIDES = ['padding-top', 'padding-bottom', 'border-top-width', 'border-bottom-width'];

function stackGap(el: HTMLElement) {
  if (!el.parentElement || (!el.previousElementSibling && !el.nextElementSibling)) return 0;
  const parent = getComputedStyle(el.parentElement);
  const column = parent.display.includes('flex') && parent.flexDirection.startsWith('column');
  return column ? parseFloat(parent.rowGap) || 0 : 0;
}

function spaceOf(el: HTMLElement) {
  const visibility = el.style.contentVisibility;
  el.style.contentVisibility = 'visible';
  const style = getComputedStyle(el);
  const px = (property: string) => parseFloat(style.getPropertyValue(property)) || 0;
  const height = px('height');
  const sides = SIDES.map((side) => [side, px(side)] as const);
  const gap = stackGap(el);
  const edge = el.previousElementSibling ? 'margin-top' : 'margin-bottom';
  const margin = px(edge);
  el.style.contentVisibility = visibility;
  return {
    height,
    at: (k: number) =>
      [
        'overflow: hidden',
        'min-height: 0',
        'content-visibility: visible',
        `height: ${height * k}px`,
        ...sides.map(([side, value]) => `${side}: ${value * k}px`),
        `${edge}: ${-gap + (margin + gap) * k}px`
      ].join('; ')
  };
}

export function reveal(
  node: HTMLElement,
  _params?: undefined,
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (level === 'off') return { duration: 0 };
  const entering = options.direction !== 'out';
  if (level === 'reduced')
    return {
      duration: (entering ? FADE.in : FADE.out) * tempo(),
      easing: cubicInOut,
      css: (t) => `opacity: ${t}`
    };
  const space = spaceOf(node);
  const shape = entering
    ? springProgress('glide', { distance: space.height })
    : springProgress('settle', { exit: true, distance: space.height });
  return {
    duration: shape.duration,
    css: (t) => {
      const progress = shape.at((entering ? t : 1 - t) * shape.duration);
      return space.at(Math.max(0, entering ? progress : 1 - progress));
    }
  };
}
