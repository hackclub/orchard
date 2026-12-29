<script lang="ts">
  import { Card, HeatmapChart, MetricGroup, MetricPanel, RangePicker, Stat } from '@orchardlabs/ui';
  import { cpu, HOUR, latencyCells, ms, NOW, percent } from '../samples';

  const ranges = [
    { value: '1h', label: '1h', name: 'Last hour', span: HOUR },
    { value: '3h', label: '3h', name: 'Last 3 hours', span: 3 * HOUR }
  ];
  let range = $state<string | null>('3h');
  let window = $state.raw({ from: NOW - 3 * HOUR, to: NOW });

  const cells = latencyCells();
  const [web] = cpu({ span: 6 * HOUR }).map((item) => ({
    ...item,
    points: item.points.map(({ x, y }) => ({
      x,
      y: x > NOW - 40 * 60_000 && x < NOW - 20 * 60_000 ? null : y
    }))
  }));
  const shown = $derived(web.points.filter(({ x }) => x >= window.from && x <= window.to));
  const before = $derived(
    web.points.filter(({ x }) => x >= window.from - 3 * HOUR && x <= window.to - 3 * HOUR)
  );
</script>

<div class="grid w-full gap-3">
  <RangePicker
    options={ranges}
    custom={false}
    bind:value={range}
    onchange={(value) =>
      (window = { from: NOW - ranges.find((option) => option.value === value)!.span, to: NOW })}
  />
  <MetricGroup label="Checkout service" {...window} toolbar={false}>
    <MetricPanel title="CPU" series={[web]} format={percent} table={false} height={140} />
    <Card title="Latency">
      <HeatmapChart {cells} label="Latency" format={ms} height={140} />
    </Card>
    <Stat
      label="Average CPU"
      points={shown}
      previous={before}
      compareLabel="3 hours before"
      format={percent}
      aggregate="avg"
    />
  </MetricGroup>
</div>
