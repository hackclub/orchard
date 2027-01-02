<script lang="ts">
  import { ChartData } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { bytes, count, HOUR, huge, latency, memory, ms, NOW } from '../samples';

  const props = [
    {
      name: 'series, from, to, format, label',
      type: 'as in Time chart',
      description: 'The same data as the chart.'
    },
    {
      name: 'height',
      type: 'number',
      default: '240',
      description: 'The most, in pixels. It scrolls after that.'
    },
    {
      name: 'most',
      type: 'number',
      default: '200',
      description: 'How many times are listed, newest first.'
    }
  ];

  const keys = [{ keys: ['↑', '↓'], action: 'Scrolls' }];
  const gappy = latency().map((item) => ({
    ...item,
    points: item.points.map((p, i) => (i % 9 === 4 ? { ...p, y: null } : p))
  }));
</script>

<ComponentDoc
  title="Chart data"
  {props}
  {keys}
  guide={['Offer the numbers beside a chart.', 'Write a missing value as zero.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Two series">
      <ChartData
        series={memory()}
        from={NOW - HOUR}
        to={NOW}
        format={bytes}
        label="Memory"
        height={200}
      />
    </State>
    <State align="fill" label="Missing values">
      <ChartData
        series={gappy}
        from={NOW - HOUR}
        to={NOW}
        format={ms}
        label="Latency"
        height={200}
      />
    </State>
    <State align="fill" label="Long name and huge numbers">
      <ChartData
        series={huge}
        from={NOW - HOUR}
        to={NOW}
        format={count}
        label="Bytes sent"
        height={200}
      />
    </State>
    <State align="fill" label="More rows than it shows">
      <ChartData
        series={memory()}
        from={NOW - HOUR}
        to={NOW}
        format={bytes}
        label="Memory"
        height={200}
        most={12}
      />
    </State>
  </StateGrid>
  {#snippet good()}
    <ChartData
      series={gappy}
      from={NOW - HOUR}
      to={NOW}
      format={ms}
      label="Latency"
      height={150}
      class="w-full"
    />
  {/snippet}
  {#snippet bad()}
    <ChartData
      series={gappy.map((item) => ({
        ...item,
        points: item.points.map((p) => ({ ...p, y: p.y ?? 0 }))
      }))}
      from={NOW - HOUR}
      to={NOW}
      format={ms}
      label="Latency"
      height={150}
      class="w-full"
    />
  {/snippet}
</ComponentDoc>
