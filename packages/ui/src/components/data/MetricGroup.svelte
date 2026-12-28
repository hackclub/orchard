<script lang="ts">
  import ChartBar from './ChartBar.svelte';
  import { CHART_RANGES } from './chart-data';
  import { provideChartAxis } from './chart-axis.svelte';
  import { provideChartLink } from './chart-link.svelte';
  import type { MetricGroupProps } from './types';

  let {
    from = $bindable(),
    to = $bindable(),
    label = 'Metrics',
    range = $bindable(null),
    ranges = CHART_RANGES,
    onrange = undefined,
    onzoom = undefined,
    compare = $bindable(null),
    comparable = true,
    live = false,
    paused = $bindable(false),
    reconnecting = false,
    events = [],
    toolbar = true,
    columns = 2,
    tools = undefined,
    children,
    class: className = ''
  }: MetricGroupProps = $props();

  const start = $derived(from ?? 0);
  const end = $derived(to ?? 1);

  let kept: { from: number; to: number } | null = null;
  const whole = $derived.by(() => {
    if (!paused) {
      kept = null;
      return { from: start, to: end };
    }
    return (kept ??= { from: start, to: end });
  });

  const link = provideChartLink({
    range: () => whole,
    events: () => events,
    compare: () => compare,
    oncompare: (id) => (compare = id),
    live: () => live,
    paused: () => paused,
    onpause: (next) => (paused = next),
    reconnecting: () => reconnecting,
    onzoom: (a, b) => onzoom?.(a, b)
  });
  provideChartAxis();

  function pick(a: number, b: number, id: string | null) {
    paused = false;
    from = a;
    to = b;
    onrange?.(a, b, id);
  }
</script>

<section class="group {className}" aria-label={label}>
  {#if toolbar}
    <ChartBar
      {link}
      {label}
      {ranges}
      {comparable}
      {live}
      {tools}
      bind:range
      bind:paused
      bind:compare
      from={whole.from}
      to={whole.to}
      onrange={pick}
    />
  {/if}
  <div class="panels" data-columns={columns}>{@render children()}</div>
</section>

<style>
  .group {
    container: metrics / inline-size;
    display: flex;
    flex-direction: column;
    width: 100%;
    gap: var(--gap-card);
    min-width: 0;
  }
  .panels {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    gap: var(--gap-card);
  }
  @container metrics (width >= 40rem) {
    .panels:not([data-columns='1']) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @container metrics (width >= 64rem) {
    .panels[data-columns='3'] {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
