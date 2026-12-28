import { getContext, setContext } from 'svelte';
import type { ChartDrag, ChartEvent, ChartRange } from './types';

const KEY = Symbol('chart-link');
const HELD = Symbol('chart-held');
const LEAST_SPAN = 2000;

type Base = {
  range?: () => ChartRange;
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
  zoom = $state.raw<ChartRange | null>(null);
  past = $state.raw<readonly (ChartRange | null)[]>([]);
  measured = $state.raw<ChartRange | null>(null);
  measurer = $state<string | null>(null);
  #drag = $state<ChartDrag>('zoom');
  #base: Base;

  constructor(base: Base = {}) {
    this.#base = base;
  }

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
    return this.zoom ?? this.#base.range?.();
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
    this.past = [...this.past, this.zoom];
    this.zoom = { from, to };
    this.measured = null;
    this.#base.onzoom?.(from, to);
    return true;
  };

  back = () => {
    if (!this.past.length) return false;
    this.zoom = this.past[this.past.length - 1];
    this.past = this.past.slice(0, -1);
    this.measured = null;
    const range = this.range;
    if (range) this.#base.onzoom?.(range.from, range.to);
    return true;
  };

  reset = () => {
    this.measured = null;
    if (!this.zoom && !this.past.length) return false;
    this.zoom = null;
    this.past = [];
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
  #kept: { value: T } | null = null;
  current = $derived.by(() => {
    if (!this.#paused()) {
      this.#kept = null;
      return this.#now();
    }
    return (this.#kept ??= { value: this.#now() }).value;
  });

  constructor(paused: () => boolean, now: () => T) {
    this.#paused = paused;
    this.#now = now;
  }
}

export function chartLink(): ChartLink | undefined {
  return getContext<ChartLink | undefined>(KEY);
}
