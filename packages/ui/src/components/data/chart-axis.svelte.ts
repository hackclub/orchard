import { getContext, setContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';

const KEY = Symbol('chart-axis');

export class ChartAxis {
  #sizes = new SvelteMap<string, { gutter: number; inset: number }>();

  gutter = $derived(Math.max(0, ...[...this.#sizes.values()].map(({ gutter }) => gutter)));
  inset = $derived(Math.max(0, ...[...this.#sizes.values()].map(({ inset }) => inset)));

  report(id: string, gutter: number, inset: number) {
    const known = this.#sizes.get(id);
    if (known?.gutter !== gutter || known.inset !== inset) this.#sizes.set(id, { gutter, inset });
  }

  drop(id: string) {
    this.#sizes.delete(id);
  }
}

export function provideChartAxis(): ChartAxis {
  return setContext(KEY, new ChartAxis());
}

export function chartAxis(): ChartAxis | undefined {
  return getContext<ChartAxis | undefined>(KEY);
}
