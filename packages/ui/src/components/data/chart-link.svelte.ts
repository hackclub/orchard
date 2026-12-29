import { getContext, setContext, untrack } from 'svelte';
import { sameSet } from './chart-data';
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
type Source = () => string | undefined;
type Joined = { chart: Chart; ids: () => readonly string[]; source?: Source };
type Known = { ids: Set<string>; source: string | undefined };

type Base = {
  source?: () => string | undefined;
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
  #charts = $state.raw<readonly Joined[]>([]);
  #known = new WeakMap<Joined, Known>();
  #turns = 0;
  #source: { id: string | undefined } | null = null;
  #turn = $derived.by(() => {
    const id = this.#base.source?.();
    let turned = !!this.#source && this.#source.id !== id;
    this.#source = { id };
    for (const joined of this.#charts) {
      const ids = joined.ids();
      const source = joined.source?.();
      const known = this.#known.get(joined);
      if (known && known.source === source && sameSet(known.ids, ids)) {
        for (const id of ids) known.ids.add(id);
        continue;
      }
      if (known) turned = true;
      this.#known.set(joined, { ids: new Set(ids), source });
    }
    if (turned) this.#turns += 1;
    return this.#turns;
  });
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
    const steps = this.#charts.map(({ chart }) => chart().step).filter((step) => step > 0);
    return steps.length ? Math.min(...steps) : 0;
  }

  get extent(): ChartRange | null {
    const ranges = this.#charts.flatMap(({ chart }) => chart().range ?? []);
    if (!ranges.length) return null;
    return {
      from: Math.min(...ranges.map(({ from }) => from)),
      to: Math.max(...ranges.map(({ to }) => to))
    };
  }

  get turn() {
    return this.#turn;
  }

  join = (chart: Chart, ids: Joined['ids'] = () => [], source?: Source) => {
    const joined = { chart, ids, source };
    untrack(() => (this.#charts = [...this.#charts, joined]));
    return () => {
      this.#charts = this.#charts.filter((item) => item !== joined);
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

type Holding<T> = {
  key: () => unknown;
  data: (value: T) => unknown;
  stale?: (old: T, now: T) => boolean;
  extend?: (kept: T, now: T) => T;
  gather?: (seen: T, now: T, released: boolean) => T;
};

export class Hold<T> {
  #held: () => boolean;
  #now: () => T;
  #more?: Holding<T>;
  #kept: { value: T } | null = null;
  #seen: { value: T } | null = null;
  #last: { key: unknown; data: unknown; value: T } | null = null;
  #old: { value: T } | null = null;
  #late = false;
  current = $derived.by(() => {
    const now = this.#now();
    this.#follow(now);
    if (!this.#held()) {
      this.#kept = null;
      return this.#release(now);
    }
    if (this.#late) return now;
    const { extend, gather } = this.#more ?? {};
    if (!this.#kept) this.#kept = { value: this.#release(now) };
    else if (extend) this.#kept = { value: extend(this.#kept.value, now) };
    if (gather) this.#seen = { value: this.#seen ? gather(this.#seen.value, now, false) : now };
    return this.#kept.value;
  });

  constructor(held: () => boolean, now: () => T, more?: Holding<T>) {
    this.#held = held;
    this.#now = now;
    this.#more = more;
  }

  #follow(now: T) {
    if (!this.#more) return;
    const next = { key: this.#more.key(), data: this.#more.data(now), value: now };
    const stale = () => !!this.#old && !!this.#more?.stale?.(this.#old.value, now);
    const fresh = next.data !== this.#last?.data;
    if (this.#last && this.#last.key !== next.key) {
      this.#kept = null;
      this.#seen = null;
      this.#old = { value: this.#last.value };
      this.#late = !fresh || stale();
    } else if (fresh && this.#late) this.#late = stale();
    if (!this.#late) this.#old = null;
    this.#last = next;
  }

  #release(now: T) {
    if (!this.#seen || !this.#more?.gather) return now;
    const value = this.#more.gather(this.#seen.value, now, true);
    this.#seen = value === now ? null : { value };
    return value;
  }
}

export function chartLink(): ChartLink | undefined {
  return getContext<ChartLink | undefined>(KEY);
}
