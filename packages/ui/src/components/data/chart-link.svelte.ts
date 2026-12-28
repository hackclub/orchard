import { getContext, setContext, untrack } from 'svelte';
import type { ChartDrag, ChartEvent, ChartRange } from './types';

const KEY = Symbol('chart-link');
const HELD = Symbol('chart-held');
const LEAST_SPAN = 2000;
const SAME = 0.01;
const TICK = 0.05;

const near = (a: ChartRange, b: ChartRange) => {
  const slack = Math.max(1000, (b.to - b.from) * SAME);
  return Math.abs(a.from - b.from) <= slack && Math.abs(a.to - b.to) <= slack;
};

const slides = (was: ChartRange, next: ChartRange, live: boolean, step: number) => {
  const span = was.to - was.from;
  const by = next.to - was.to;
  if (!live)
    return (
      by >= 0 &&
      by <= Math.max(step, Math.min(step * 2, span * TICK)) &&
      Math.abs(next.from - was.from - by) <= 1000
    );
  return (
    next.from >= was.from &&
    next.to >= was.to &&
    next.to - next.from >= span * (1 - SAME) &&
    by <= span
  );
};

type Chart = () => { range: ChartRange | null; step: number };

type Base = {
  range?: () => ChartRange | undefined;
  events?: () => readonly ChartEvent[];
  compare?: () => string | null;
  oncompare?: (id: string | null) => void;
  hover?: () => number | null;
  onhover?: (t: number | null) => void;
  live?: () => boolean;
  paused?: () => boolean;
  onpause?: (paused: boolean) => void;
  reconnecting?: () => boolean;
  onzoom?: (from: number, to: number) => void;
  drag?: () => ChartDrag;
  ondrag?: (drag: ChartDrag) => void;
};

export class ChartLink {
  #hover = $state<number | null>(null);
  #zoom = $state.raw<ChartRange | null>(null);
  #past = $state.raw<readonly (ChartRange | null)[]>([]);
  #measured = $state.raw<ChartRange | null>(null);
  measurer = $state<string | null>(null);
  #drag = $state<ChartDrag>('zoom');
  #bars = $state(0);
  #charts = $state.raw<readonly Chart[]>([]);
  #base: Base;
  #last = $state.raw<ChartRange | null>(null);
  #home = $state.raw<ChartRange | null>(null);

  constructor(base: Base = {}) {
    this.#base = base;
    $effect(() => {
      void base.range?.();
      untrack(this.settle);
    });
  }

  #change(): 'none' | 'zoomed' | 'moved' | 'new' {
    const was = this.#last;
    const next = this.#base.range?.();
    if (!was || !next || next.to - next.from <= 1) return 'none';
    if (was.from === next.from && was.to === next.to) return 'none';
    if ([this.#zoom, ...this.#past].some((zoom) => zoom && near(next, zoom))) return 'zoomed';
    return !this.#home && slides(was, next, this.live, this.#step) ? 'moved' : 'new';
  }

  get #step() {
    const steps = this.#charts.map((chart) => chart().step).filter((step) => step > 0);
    return steps.length ? Math.min(...steps) : 0;
  }

  get extent(): ChartRange | null {
    const ranges = this.#charts.flatMap((chart) => chart().range ?? []);
    if (!ranges.length) return null;
    return {
      from: Math.min(...ranges.map(({ from }) => from)),
      to: Math.max(...ranges.map(({ to }) => to))
    };
  }

  join = (chart: Chart) => {
    untrack(() => (this.#charts = [...this.#charts, chart]));
    return () => {
      this.#charts = this.#charts.filter((item) => item !== chart);
    };
  };

  settle = () => {
    const next = this.#base.range?.();
    if (!next || next.to - next.from <= 1) return;
    const change = this.#change();
    if (change === 'new') this.clear();
    if (change === 'zoomed') this.#home ??= this.#last;
    if (change !== 'none' || !this.#last) this.#last = { from: next.from, to: next.to };
  };

  get zoom() {
    return this.#zoom && this.#change() !== 'new' ? this.#zoom : null;
  }

  get past() {
    return this.#past.length && this.#change() !== 'new' ? this.#past : [];
  }

  get measured() {
    return this.#measured && this.#change() !== 'new' ? this.#measured : null;
  }

  set measured(range: ChartRange | null) {
    this.#measured = range;
  }

  get resets() {
    return !!this.zoom && !this.#bars;
  }

  addBar = () => {
    untrack(() => (this.#bars += 1));
    return () => {
      this.#bars -= 1;
    };
  };

  clear = () => {
    this.#zoom = null;
    this.#past = [];
    this.#measured = null;
    this.#home = null;
  };

  get hover() {
    return this.#base.hover ? this.#base.hover() : this.#hover;
  }

  set hover(t: number | null) {
    this.#hover = t;
    this.#base.onhover?.(t);
  }

  get drag() {
    return this.#base.drag ? this.#base.drag() : this.#drag;
  }

  set drag(next: ChartDrag) {
    this.#drag = next;
    this.#base.ondrag?.(next);
  }

  get range() {
    return this.zoom ?? this.#home ?? this.#base.range?.();
  }

  get whole() {
    return this.#base.range?.();
  }

  get events() {
    return this.#base.events?.() ?? [];
  }

  get compare() {
    return this.#base.compare?.() ?? null;
  }

  set compare(id: string | null) {
    this.#base.oncompare?.(id);
  }

  get live() {
    return this.#base.live?.() ?? false;
  }

  get reading() {
    return this.live && !!this.zoom;
  }

  get paused() {
    return this.#base.paused?.() ?? false;
  }

  set paused(next: boolean) {
    this.#base.onpause?.(next);
  }

  get reconnecting() {
    return this.#base.reconnecting?.() ?? false;
  }

  zoomTo = (from: number, to: number) => {
    if (to - from < LEAST_SPAN) return false;
    this.#past = [...this.past, this.zoom];
    this.#zoom = { from, to };
    this.measured = null;
    this.#base.onzoom?.(from, to);
    return true;
  };

  back = () => {
    if (!this.past.length) return false;
    this.#zoom = this.past[this.past.length - 1];
    this.#past = this.past.slice(0, -1);
    this.measured = null;
    const range = this.range;
    if (range) this.#base.onzoom?.(range.from, range.to);
    return true;
  };

  reset = () => {
    this.measured = null;
    if (!this.zoom && !this.past.length) return false;
    this.#zoom = null;
    this.#past = [];
    const range = this.range;
    if (range) this.#base.onzoom?.(range.from, range.to);
    return true;
  };
}

export function provideChartLink(base: Base = {}): ChartLink {
  return setContext(KEY, new ChartLink(base));
}

export const holdCharts = () => setContext(HELD, true);
export const chartsHeld = () => getContext<boolean | undefined>(HELD) ?? false;

export class Hold<T> {
  #paused: () => boolean;
  #now: () => T;
  #extend?: (kept: T, now: T) => T;
  #kept: { value: T } | null = null;
  current = $derived.by(() => {
    if (!this.#paused()) {
      this.#kept = null;
      return this.#now();
    }
    if (!this.#kept) this.#kept = { value: this.#now() };
    else if (this.#extend) this.#kept = { value: this.#extend(this.#kept.value, this.#now()) };
    return this.#kept.value;
  });

  constructor(paused: () => boolean, now: () => T, extend?: (kept: T, now: T) => T) {
    this.#paused = paused;
    this.#now = now;
    this.#extend = extend;
  }
}

export function chartLink(): ChartLink | undefined {
  return getContext<ChartLink | undefined>(KEY);
}
