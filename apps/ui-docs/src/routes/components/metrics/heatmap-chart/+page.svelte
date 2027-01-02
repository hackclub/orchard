<script lang="ts">
  import { HeatmapChart } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { count, deploys, HOUR, latencyCells, ms, NOW } from '../samples';

  const props = [
    {
      name: 'cells',
      type: 'HeatmapCell[]',
      description: 'Each has x, low, high and count. heatCells makes them from raw samples.'
    },
    {
      name: 'from, to',
      type: 'number',
      description: 'The range shown. The cells decide without it.'
    },
    { name: 'label', type: 'string', description: 'What is measured.' },
    {
      name: 'format',
      type: '(value: number) => string',
      description: 'Writes a value on the axis.'
    },
    {
      name: 'formatCount',
      type: '(count: number) => string',
      description: 'Writes how many are in a cell.'
    },
    { name: 'unit', type: 'string', default: "'requests'", description: 'What is counted.' },
    { name: 'height', type: 'number', default: '200', description: 'In pixels, without the key.' },
    {
      name: 'bounds, step',
      type: 'number[], number',
      description:
        'The edges of the rows and how long a column lasts. Pass both when cells with no count are left out.'
    },
    {
      name: 'quantiles',
      type: 'number[]',
      default: '[0.5, 0.95]',
      description: 'Lines over the cells.'
    },
    {
      name: 'selection',
      type: 'HeatmapSelection | null',
      default: 'null',
      description: 'The box drawn. Can be bound.'
    },
    {
      name: 'onselect',
      type: '(selection | null) => void',
      description: 'Lets people draw a box around cells, with a drag or two fingers.'
    },
    {
      name: 'events',
      type: 'ChartEvent[]',
      default: '[]',
      description: 'Moments, such as a deploy.'
    },
    {
      name: 'hover',
      type: 'number | null',
      default: 'null',
      description: 'The time picked. Follows the group on its own.'
    },
    {
      name: 'status, onretry, empty',
      type: 'as in Time chart',
      description: 'Loading, failed and empty.'
    }
  ];

  const keys = [
    { keys: ['←', '→'], action: 'Picks the previous or next time' },
    { keys: ['↑', '↓'], action: 'Picks a higher or lower row' },
    { keys: ['Home', 'End'], action: 'Picks the first or last time' },
    { keys: ['Escape'], action: 'Stops picking' }
  ];
  const cells = latencyCells();
  let asked = $state(0);
  let picked = $state<import('@orchardlabs/ui/components/data/types.ts').HeatmapSelection | null>(
    null
  );
</script>

<ComponentDoc
  title="Heatmap chart"
  {props}
  {keys}
  guide={['Show two groups an average hides.', 'Use one when each time has one value.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Draw a box">
      <HeatmapChart
        {cells}
        label="Latency"
        format={ms}
        bind:selection={picked}
        onselect={() => {}}
      />
      <p class="text-callout text-muted">
        {picked
          ? `${count(picked.count)} of ${count(picked.total)} requests, ${ms(picked.low)} to ${ms(picked.high)}`
          : 'Nothing picked'}
      </p>
    </State>
    <State align="fill" label="With deploys">
      <HeatmapChart
        {cells}
        label="Latency"
        format={ms}
        events={deploys}
        from={NOW - 3 * HOUR}
        to={NOW}
      />
    </State>
    <State align="fill" label="Loading">
      <HeatmapChart
        cells={[]}
        label="Latency"
        format={ms}
        from={NOW - HOUR}
        to={NOW}
        status="loading"
      />
    </State>
    <State align="fill" label="Failed">
      <HeatmapChart
        cells={[]}
        label="Latency"
        format={ms}
        from={NOW - HOUR}
        to={NOW}
        status="error"
      />
    </State>
    <State align="fill" label="Empty">
      <HeatmapChart
        cells={[]}
        label="Latency"
        format={ms}
        from={NOW - HOUR}
        to={NOW}
        empty="No requests in this range"
        onselect={() => (asked += 1)}
      />
      <p class="text-callout text-muted">{asked ? `Picked ${asked} times` : 'Nothing picked'}</p>
    </State>
  </StateGrid>
  {#snippet good()}
    <HeatmapChart {cells} label="Latency" format={ms} height={140} class="w-full" />
  {/snippet}
  {#snippet bad()}
    <HeatmapChart
      cells={cells.filter((cell, i, all) => all.findIndex((one) => one.x === cell.x) === i)}
      label="Latency"
      format={ms}
      height={140}
      quantiles={[]}
      class="w-full"
    />
  {/snippet}
</ComponentDoc>
