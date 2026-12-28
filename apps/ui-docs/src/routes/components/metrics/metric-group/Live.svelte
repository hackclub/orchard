<script lang="ts">
  import { Card, HeatmapChart, MetricGroup, MetricPanel, Stat } from '@orchardlabs/ui';
  import { cpu, latencyCells, MINUTE, ms, NOW, percent } from '../samples';

  const SPAN = 10 * MINUTE;
  let now = $state(NOW);
  let paused = $state(false);

  $effect(() => {
    const timer = setInterval(() => (now += 5000), 1000);
    return () => clearInterval(timer);
  });

  const all = cpu({ span: 60 * MINUTE, step: 5000, end: NOW + 60 * MINUTE });
  const series = $derived(
    all.map((item) => ({
      ...item,
      points: item.points.filter(({ x }) => x >= now - SPAN && x <= now)
    }))
  );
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
  <MetricPanel title="CPU" {series} format={percent} table={false} height={140} />
  <Card title="Latency">
    <HeatmapChart cells={latencyCells(SPAN, now)} label="Latency" format={ms} height={140} />
  </Card>
  <Stat label="CPU now" points={series[0].points} aggregate="last" format={percent} />
</MetricGroup>
