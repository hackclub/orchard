import { untrack } from 'svelte';
import { cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, stepSpring, type SpringState } from '../../motion/index';
import { FADE, SPRINGS, physics, tempo, type SpringName } from '../../tokens/springs';

export type Plotted = { x: number; y: number | null; low: number; high: number };
export type PlottedLayer = { id: string; points: readonly Plotted[] };
type Scalar = 'from' | 'to' | 'max' | 'step';
export type Frame = Record<Scalar, number> & { layers: readonly PlottedLayer[] };

type Push = { low: number; high: number; lowSpeed: number; highSpeed: number };
type Offset = {
  away: Record<Scalar, number>;
  speed: Record<Scalar, number>;
  layers: Map<string, (Push | null)[]>;
};

function scalars(of: (key: Scalar) => number): Record<Scalar, number> {
  return { from: of('from'), to: of('to'), max: of('max'), step: of('step') };
}

const LIVE_GAP = 1000;
const MOST_POINTS = 6000;

function between(points: readonly Plotted[], pushes: readonly (Push | null)[], x: number) {
  if (!points.length || x < points[0].x || x > points[points.length - 1].x) return null;
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (points[middle].x < x) low = middle + 1;
    else high = middle;
  }
  const b = points[low];
  const a = b.x === x ? b : points[low - 1];
  if (a.y === null || b.y === null) return null;
  const share = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x);
  const mix = (from: number, to: number) => from + (to - from) * share;
  const pa = pushes[a === b ? low : low - 1];
  const pb = pushes[low];
  return {
    low: mix(a.low, b.low),
    high: mix(a.high, b.high),
    lowSpeed: mix(pa?.lowSpeed ?? 0, pb?.lowSpeed ?? 0),
    highSpeed: mix(pa?.highSpeed ?? 0, pb?.highSpeed ?? 0)
  };
}

export function posed(target: Frame, offset: Offset | null, a: number, b: number): Frame {
  if (!offset) return target;
  const at = (key: Scalar) => target[key] + offset.away[key] * a + offset.speed[key] * b;
  return {
    from: at('from'),
    to: at('to'),
    max: Math.max(1e-9, at('max')),
    step: Math.max(1e-9, at('step')),
    layers: target.layers.map((layer) => {
      const pushes = offset.layers.get(layer.id);
      if (!pushes) return layer;
      return {
        id: layer.id,
        points: layer.points.map((point, i) => {
          const push = pushes[i];
          if (!push) return point;
          return {
            x: point.x,
            y: point.y,
            low: point.low + push.low * a + push.lowSpeed * b,
            high: point.high + push.high * a + push.highSpeed * b
          };
        })
      };
    })
  };
}

export function offsetTo(shown: Frame, speeds: Offset | null, next: Frame): Offset {
  const meets = shown.from < next.to && shown.to > next.from;
  const place = (x: number) =>
    meets
      ? x
      : shown.from +
        ((x - next.from) / Math.max(1, next.to - next.from)) * Math.max(1, shown.to - shown.from);
  const layers = new Map<string, (Push | null)[]>();
  for (const layer of next.layers) {
    const was = shown.layers.find((item) => item.id === layer.id);
    if (!was) continue;
    const pushes = speeds?.layers.get(layer.id) ?? [];
    layers.set(
      layer.id,
      layer.points.map((point) => {
        if (point.y === null) return null;
        const old = between(was.points, pushes, place(point.x));
        return old && { ...old, low: old.low - point.low, high: old.high - point.high };
      })
    );
  }
  const moves = (key: Scalar) => meets || key === 'max';
  return {
    away: scalars((key) => (moves(key) ? shown[key] - next[key] : 0)),
    speed: scalars((key) => (moves(key) ? (speeds?.speed[key] ?? 0) : 0)),
    layers
  };
}

function speedsOf(offset: Offset, a: number, b: number): Offset {
  const speed = (push: number, own: number) => push * a + own * b;
  const layers = new Map<string, (Push | null)[]>();
  for (const [id, pushes] of offset.layers)
    layers.set(
      id,
      pushes.map(
        (push) =>
          push && {
            low: 0,
            high: 0,
            lowSpeed: speed(push.low, push.lowSpeed),
            highSpeed: speed(push.high, push.highSpeed)
          }
      )
    );
  return {
    away: scalars(() => 0),
    speed: scalars((key) => speed(offset.away[key], offset.speed[key])),
    layers
  };
}

function sameFrame(a: Frame, b: Frame) {
  return (
    a.from === b.from &&
    a.to === b.to &&
    a.max === b.max &&
    a.step === b.step &&
    a.layers.length === b.layers.length &&
    a.layers.every((layer, i) => {
      const other = b.layers[i];
      return (
        layer.id === other.id &&
        layer.points.length === other.points.length &&
        layer.points.every((p, k) => {
          const q = other.points[k];
          return p.x === q.x && p.y === q.y && p.low === q.low && p.high === q.high;
        })
      );
    })
  );
}

export function streams(before: Frame, next: Frame) {
  const span = before.to - before.from;
  return (
    next.to > before.to && span > 0 && Math.abs(next.to - next.from - span) <= Math.max(1, span / 4)
  );
}

export class ChartMotion {
  #target: () => Frame;
  #offset = $state.raw<Offset | null>(null);
  #a = $state(0);
  #b = $state(0);
  #aSpeed = 0;
  #bSpeed = 0;
  #before: Frame | null = null;
  #frame = 0;
  #lastLive = -Infinity;

  view = $derived.by(() => posed(this.#target(), this.#offset, this.#a, this.#b));

  constructor(target: () => Frame) {
    this.#target = target;
    $effect.pre(() => {
      const next = target();
      untrack(() => this.#move(next));
    });
    $effect(() => () => cancelAnimationFrame(this.#frame));
  }

  #move(next: Frame) {
    const before = this.#before;
    this.#before = next;
    if (!before || sameFrame(before, next)) return;
    const count = next.layers.reduce((sum, layer) => sum + layer.points.length, 0);
    const now = performance.now();
    const live = streams(before, next);
    const rushed = live && now - this.#lastLive < LIVE_GAP * 0.9;
    if (live) this.#lastLive = now;
    if (motionLevel() !== 'full' || document.hidden || rushed || count > MOST_POINTS)
      return this.#rest();
    const old = this.#offset;
    const shown = posed(before, old, this.#a, this.#b);
    const speeds = old && speedsOf(old, this.#aSpeed, this.#bSpeed);
    this.#offset = offsetTo(shown, speeds, next);
    this.#a = 1;
    this.#b = 0;
    this.#aSpeed = 0;
    this.#bSpeed = 1;
    this.#run();
  }

  #rest() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#offset = null;
    this.#a = this.#b = this.#aSpeed = this.#bSpeed = 0;
  }

  #run() {
    cancelAnimationFrame(this.#frame);
    const spring = physics(SPRINGS.glide, tempo());
    let last = 0;
    const tick = (now: number) => {
      const seconds = last ? Math.min(1 / 30, Math.max(0, (now - last) / 1000)) : 1 / 60;
      last = now;
      const a = stepSpring({ value: this.#a, velocity: this.#aSpeed }, 0, spring, seconds);
      const b = stepSpring({ value: this.#b, velocity: this.#bSpeed }, 0, spring, seconds);
      if (
        Math.abs(a.value) < 0.001 &&
        Math.abs(a.velocity) < 0.02 &&
        Math.abs(b.value) < 0.0005 &&
        Math.abs(b.velocity) < 0.02
      )
        return this.#rest();
      this.#a = a.value;
      this.#aSpeed = a.velocity;
      this.#b = b.value;
      this.#bSpeed = b.velocity;
      this.#frame = requestAnimationFrame(tick);
    };
    this.#frame = requestAnimationFrame(tick);
  }
}

export class Follower {
  current = $state<number | null>(null);
  #state: SpringState = { value: 0, velocity: 0 };
  #target = 0;
  #frame = 0;

  constructor(target: () => number | null, name: SpringName = 'track') {
    $effect.pre(() => {
      const next = target();
      untrack(() => this.#to(next, name));
    });
    $effect(() => () => cancelAnimationFrame(this.#frame));
  }

  #to(next: number | null, name: SpringName) {
    if (next === null || this.current === null || motionLevel() !== 'full') {
      cancelAnimationFrame(this.#frame);
      this.#frame = 0;
      this.#state = { value: next ?? 0, velocity: 0 };
      this.#target = next ?? 0;
      this.current = next;
      return;
    }
    this.#target = next;
    if (this.#frame || next === this.current) return;
    const spring = physics(SPRINGS[name], tempo());
    let last = 0;
    const tick = (now: number) => {
      const seconds = last ? Math.min(1 / 30, Math.max(0, (now - last) / 1000)) : 1 / 60;
      last = now;
      this.#state = stepSpring(this.#state, this.#target, spring, seconds);
      const still =
        Math.abs(this.#state.value - this.#target) < 0.05 && Math.abs(this.#state.velocity) < 2;
      if (still) this.#state = { value: this.#target, velocity: 0 };
      this.current = this.#state.value;
      this.#frame = still ? 0 : requestAnimationFrame(tick);
    };
    this.#frame = requestAnimationFrame(tick);
  }
}

export function appear(_node: Element): TransitionConfig {
  if (motionLevel() === 'off') return { duration: 0 };
  return { duration: FADE.in * tempo(), easing: cubicOut, css: (t) => `opacity: ${t}` };
}

export function vanish(node: Element): TransitionConfig {
  if (motionLevel() === 'off') return { duration: 0 };
  const from = parseFloat(getComputedStyle(node).opacity) || 1;
  return { duration: FADE.out * tempo(), easing: cubicOut, css: (t) => `opacity: ${t * from}` };
}

export function onLost(
  ids: () => readonly string[],
  drop: (lost: (id: string | null) => boolean) => void
) {
  let before = new Set<string>();
  $effect.pre(() => {
    const now = new Set(ids());
    const gone = before;
    before = now;
    untrack(() => drop((id) => id !== null && gone.has(id) && !now.has(id)));
  });
}

export class Calm<T extends { id: string }> {
  #items: () => readonly T[];
  #order = $state.raw<readonly string[] | null>(null);
  #timer = 0;
  #busy = false;

  shown = $derived.by(() => {
    const items = this.#items();
    if (!this.#order) return items;
    const byId = new Map(items.map((item) => [item.id, item]));
    const kept = this.#order.flatMap((id) => byId.get(id) ?? []);
    const known = new Set(this.#order);
    return [...kept, ...items.filter((item) => !known.has(item.id))];
  });

  constructor(items: () => readonly T[], hold = 3000) {
    this.#items = items;
    $effect.pre(() => {
      const ids = items().map((item) => item.id);
      untrack(() => {
        if (!this.#busy) return;
        const held = this.#order;
        if (!held || this.#timer || ids.join('\n') === held.join('\n')) return;
        this.#timer = window.setTimeout(() => {
          this.#timer = 0;
          this.#order = items().map((item) => item.id);
        }, hold);
      });
    });
    $effect(() => () => clearTimeout(this.#timer));
  }

  watch = (el: HTMLElement) => {
    const check = () => {
      const busy = el.matches(':hover') || el.contains(document.activeElement);
      if (busy === this.#busy) return;
      this.#busy = busy;
      clearTimeout(this.#timer);
      this.#timer = 0;
      this.#order = busy ? this.#items().map((item) => item.id) : null;
    };
    const after = () => queueMicrotask(check);
    const events = ['pointerenter', 'pointerleave', 'focusin', 'focusout'] as const;
    for (const name of events) el.addEventListener(name, after);
    return () => {
      for (const name of events) el.removeEventListener(name, after);
      clearTimeout(this.#timer);
      this.#timer = 0;
      this.#busy = false;
      this.#order = null;
    };
  };
}
