<script lang="ts">
  import {
    Card,
    HeatmapChart,
    MetricGroup,
    MetricPanel,
    SegmentedControl,
    Stat
  } from '@orchardlabs/ui';
  import { cpu, latencyCells, memory, bytes, MINUTE, ms, NOW, percent } from '../samples';

  const SPAN = 10 * MINUTE;
  let now = $state(NOW);
  let paused = $state(false);

  $effect(() => {
    const timer = setInterval(() => (now += 5000), 1000);
    return () => clearInterval(timer);
  });

  const services = [
    { value: 'storefront', label: 'storefront', size: 1 },
    { value: 'billing', label: 'billing', size: 0.5 }
  ];
  let service = $state('storefront');
  const size = $derived(services.find(({ value }) => value === service)!.size);

  const sizing = { span: 60 * MINUTE, step: 5000, end: NOW + 60 * MINUTE };
  const used = { cpu: cpu(sizing), memory: memory(sizing) };
  const recent = (all: typeof used.cpu) =>
    all.map((item) => ({
      ...item,
      id: `${service}/${item.id}`,
      points: item.points
        .filter(({ x }) => x >= now - SPAN && x <= now)
        .map(({ x, y }) => ({ x, y: y && y * size }))
    }));
  const series = $derived(recent(used.cpu));
</script>

<MetricGroup
  label="Live"
  from={now - SPAN}
  to={now}
  ranges={[]}
  comparable={false}
  live
  bind:paused
  class="w-full"
>
  {#snippet tools()}
    <SegmentedControl label="Service" size="sm" options={services} bind:value={service} />
  {/snippet}
  <MetricPanel title="CPU" {series} format={percent} table={false} height={140} />
  <MetricPanel
    title="Memory"
    series={recent(used.memory)}
    format={bytes}
    table={false}
    height={140}
  />
  <Card title="Latency">
    <HeatmapChart
      cells={latencyCells(SPAN, now, 45, 9000 * size)}
      label="Latency"
      format={ms}
      height={140}
    />
  </Card>
  <Stat label="CPU now" points={series[0].points} aggregate="last" format={percent} />
</MetricGroup>
