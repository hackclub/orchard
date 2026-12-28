<script lang="ts">
  import { Card, compareOffset, HeatmapChart, MetricGroup, MetricPanel } from '@orchardlabs/ui';
  import {
    bytes,
    count,
    cpu,
    deploys,
    errorRate,
    HOUR,
    latency,
    latencyCells,
    memory,
    ms,
    NOW,
    percent,
    requests,
    sized,
    usualLatency
  } from '../samples';

  let range = $state<string | null>('6h');
  let compare = $state<string | null>(null);
  let window = $state.raw({ from: NOW - 6 * HOUR, to: NOW });

  const span = $derived(window.to - window.from);
  const sizing = $derived({
    ...sized(span, compare ? compareOffset(compare, span) : 0),
    end: window.to
  });
  const slow = $derived(latency(sizing));
</script>

<MetricGroup
  label="Storefront"
  {...window}
  bind:range
  bind:compare
  events={deploys}
  onrange={(from, to) => (window = { from, to })}
>
  <MetricPanel
    title="CPU"
    series={cpu(sizing)}
    format={percent}
    aggregate="avg"
    better="down"
    table={false}
    thresholds={[{ value: 80, tone: 'warning', label: 'Busy, 80%' }]}
  />
  <MetricPanel
    title="Memory"
    series={memory(sizing)}
    format={bytes}
    aggregate="max"
    better="down"
    table={false}
    thresholds={[{ value: 512, tone: 'error', label: 'Limit, 512 MB' }]}
  />
  <MetricPanel
    title="Requests"
    series={requests(sizing)}
    format={count}
    mode="stackedAreas"
    modes={['stackedAreas', 'stacked', 'lines', 'top']}
    split="route"
    aggregate="sum"
    better="up"
    table={false}
    sum
  />
  <MetricPanel
    title="Error rate"
    series={errorRate(sizing)}
    format={percent}
    mode="areas"
    aggregate="avg"
    better="down"
    table={false}
    zeroIsData
  />
  <Card title="Latency">
    <HeatmapChart cells={latencyCells(span, window.to)} label="Latency" format={ms} height={206} />
  </Card>
  <MetricPanel
    title="Slowest 5%"
    series={slow}
    format={ms}
    aggregate="p95"
    better="down"
    table={false}
    expected={[usualLatency(slow[0].points)]}
  />
</MetricGroup>
