<script lang="ts">
  import {
    CHART_RANGES,
    HeatmapChart,
    MetricGroup,
    MetricPanel,
    Stat,
    TimeChart
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import {
    batches,
    bytes,
    count,
    cpu,
    errorRate,
    HOUR,
    latencyCells,
    memory,
    ms,
    NOW,
    percent,
    requests
  } from '../samples';

  const props = [
    {
      name: 'from, to',
      type: 'number',
      default: 'the time the charts inside cover',
      description: 'The range every chart inside shows. Can be bound.'
    },
    {
      name: 'source',
      type: 'string',
      description:
        'Names what the data is about, such as the service or query. Change it together with the data. When it changes, numbers held by a zoom or a pause are dropped in every chart inside.'
    },
    {
      name: 'range',
      type: 'string | null',
      default: 'null',
      description: 'The preset picked, such as 6h. Can be bound.'
    },
    {
      name: 'ranges',
      type: 'ChartRangeOption[]',
      default: 'CHART_RANGES',
      description: 'What people can pick. Empty hides the picker.'
    },
    {
      name: 'onrange',
      type: '(from, to, range) => void',
      description: 'Someone picked a range. Load data for it here.'
    },
    {
      name: 'onzoom',
      type: '(from, to) => void',
      description: 'Someone zoomed in, went back or reset.'
    },
    {
      name: 'compare',
      type: 'string | null',
      default: 'null',
      description: "'previous', 'day', 'week' or 'month'. Can be bound."
    },
    {
      name: 'comparable',
      type: 'boolean',
      default: 'true',
      description: 'Shows the comparison picker.'
    },
    {
      name: 'events',
      type: 'ChartEvent[]',
      default: '[]',
      description: 'Drawn on every chart inside.'
    },
    {
      name: 'live',
      type: 'boolean',
      default: 'false',
      description: 'New points slide in. Pausing or zooming holds what is shown.'
    },
    {
      name: 'paused',
      type: 'boolean',
      default: 'false',
      description: 'Holds the picture still. Can be bound.'
    },
    {
      name: 'reconnecting',
      type: 'boolean',
      default: 'false',
      description: 'Each chart inside says Reconnecting.'
    },
    {
      name: 'columns',
      type: '1 | 2 | 3',
      default: '2',
      description: 'The most columns. Fewer when space is tight.'
    },
    { name: 'toolbar', type: 'boolean', default: 'true', description: 'The controls above.' },
    { name: 'tools', type: 'Snippet', description: 'Your own controls, after the comparison.' }
  ];
  const range = { from: NOW - 6 * HOUR, to: NOW };
  let zooms = $state({ group: 0, memory: 0 });
</script>

<ComponentDoc
  title="Metric group"
  {props}
  guide={['Group charts that share a cause.', 'Repeat the range picker on each chart.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Panels">
      <MetricGroup label="Storefront" {...range} ranges={[]} comparable={false} columns={1}>
        <MetricPanel
          title="CPU"
          series={cpu()}
          format={percent}
          table={false}
          modes={[]}
          height={100}
        />
        <MetricPanel
          title="Errors"
          series={errorRate()}
          format={percent}
          table={false}
          modes={[]}
          height={100}
        />
      </MetricGroup>
    </State>
    <State align="fill" label="Bare charts">
      <MetricGroup
        label="Bare"
        {...range}
        toolbar={false}
        columns={1}
        onzoom={() => (zooms.group += 1)}
      >
        <TimeChart
          label="Memory"
          series={memory()}
          format={bytes}
          height={120}
          onzoom={() => (zooms.memory += 1)}
        />
        <TimeChart label="Requests" series={requests().slice(0, 2)} format={count} height={120} />
      </MetricGroup>
      <p class="text-callout text-muted">
        {zooms.group}
        {zooms.group === 1 ? 'zoom' : 'zooms'}, {zooms.memory} from Memory
      </p>
    </State>
    <State align="fill" label="Range from the data">
      <MetricGroup label="From the data" comparable={false} columns={1}>
        <TimeChart
          label="CPU"
          series={cpu({ span: 3 * HOUR })}
          format={percent}
          height={100}
          legend={false}
        />
        <MetricPanel
          title="Errors"
          series={errorRate()}
          format={percent}
          table={false}
          modes={[]}
          height={100}
        />
        <HeatmapChart cells={latencyCells()} label="Latency" format={ms} height={100} />
        <Stat label="Average CPU" points={cpu({ span: 3 * HOUR })[0].points} format={percent} />
      </MetricGroup>
    </State>
    <State align="fill" label="Wide bars with lines and a heatmap">
      <MetricGroup label="Batches" from={NOW - HOUR} to={NOW} toolbar={false} columns={1}>
        <TimeChart label="Jobs" series={batches} format={count} display="bars" height={100} />
        <TimeChart label="Memory" series={memory()} format={bytes} height={100} legend={false} />
        <HeatmapChart cells={latencyCells(HOUR)} label="Latency" format={ms} height={100} />
      </MetricGroup>
    </State>
    <State align="fill" label="Reconnecting">
      <MetricGroup label="Checkout" {...range} toolbar={false} columns={1} live reconnecting>
        <TimeChart label="Memory" series={memory()} format={bytes} height={120} />
      </MetricGroup>
    </State>
  </StateGrid>
  {#snippet good()}
    <MetricGroup label="Storefront" {...range} toolbar={false} columns={1} class="w-full">
      <TimeChart label="CPU" series={cpu()} format={percent} height={72} legend={false} />
      <TimeChart label="Errors" series={errorRate()} format={percent} height={72} legend={false} />
    </MetricGroup>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full gap-3">
      {#each [cpu(), errorRate()] as series, i (i)}
        <TimeChart
          label="CPU"
          {series}
          {...range}
          format={percent}
          height={72}
          legend={false}
          ranges={CHART_RANGES}
          range="6h"
        />
      {/each}
    </div>
  {/snippet}
</ComponentDoc>
