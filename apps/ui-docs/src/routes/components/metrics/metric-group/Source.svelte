<script lang="ts">
  import { HeatmapChart, MetricGroup, SegmentedControl, Stat } from '@orchardlabs/ui';
  import { cpu, latencyCells, MINUTE, ms, NOW, percent } from '../samples';

  const SPAN = 10 * MINUTE;
  const services = [
    { value: 'storefront', label: 'storefront' },
    { value: 'billing', label: 'billing' }
  ];
  const sizes: Record<string, number> = { storefront: 1, billing: 0.5 };
  const used = cpu({ span: 60 * MINUTE, step: 5000, end: NOW + 60 * MINUTE })[0].points;

  let now = $state(NOW);
  let service = $state('storefront');

  $effect(() => {
    const timer = setInterval(() => (now += 5000), 1000);
    return () => clearInterval(timer);
  });

  const size = $derived(sizes[service]);
  const between = (from: number, to: number) =>
    used
      .filter(({ x }) => x >= from && x <= to)
      .map(({ x, y }) => ({ x, y: y === null ? null : y * size }));
</script>

<MetricGroup
  label="Service"
  source={service}
  from={now - SPAN}
  to={now}
  ranges={[]}
  comparable={false}
  live
  columns={1}
>
  {#snippet tools()}
    <SegmentedControl label="Service" size="sm" options={services} bind:value={service} />
  {/snippet}
  <HeatmapChart
    cells={latencyCells(SPAN, now, 45, 9000 * size)}
    label="Latency"
    format={ms}
    height={120}
  />
  <Stat label="Average CPU" points={between(now - SPAN, now)} format={percent} />
</MetricGroup>
