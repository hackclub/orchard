<script lang="ts">
  import { Button, MetricPanel } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { bytes, HOUR_AGO, NOW, wave } from '../samples';

  const props = [
    { name: 'title', type: 'string', description: 'What is measured.' },
    { name: 'description', type: 'string', description: 'Under the title.' },
    {
      name: 'series, from, to, format',
      type: 'as in Time chart',
      description: 'The data, its range and how to write a value.'
    },
    {
      name: 'mode',
      type: "'lines' | 'areas' | 'bars' | 'stacked' | 'stackedAreas' | 'top'",
      default: "'lines'",
      description: 'What is drawn. top is a ranked list. Can be bound.'
    },
    {
      name: 'modes',
      type: 'MetricPanelMode[]',
      default: "['lines', 'areas', 'bars', 'top']",
      description: 'What people can switch between. One hides the switch.'
    },
    {
      name: 'headline',
      type: "{ value, tone?: 'neutral' | 'warning' | 'error' }",
      description: 'The number that matters most.'
    },
    {
      name: 'hover',
      type: 'number | null',
      default: 'null',
      description: 'The time picked. Bind it in several panels to move them together.'
    },
    { name: 'height', type: 'number', default: '160', description: 'Of the chart, in pixels.' },
    {
      name: 'table',
      type: 'boolean',
      default: 'true',
      description: 'The series and their numbers under the chart.'
    },
    {
      name: 'sum',
      type: 'boolean',
      default: 'false',
      description: 'Totals in place of averages, for counts.'
    },
    {
      name: 'zeroIsData',
      type: 'boolean',
      default: 'false',
      description: 'All zeros is a reading, as with an error rate, and not an empty range.'
    },
    {
      name: 'empty',
      type: 'string',
      default: "'No data in this range'",
      description: 'Shown over an empty chart.'
    },
    {
      name: 'thresholds, events, bands, findings, peaks, sparse, onzoom',
      type: 'as in Time chart',
      description: 'Passed to the chart. A finding also shows in the table.'
    },
    { name: 'note', type: 'Snippet', description: 'Quiet text at the end.' }
  ];

  const range = { from: HOUR_AGO, to: NOW };
  const count = (value: number) => Math.round(value).toLocaleString('en');
  const percent = (value: number) => `${value.toFixed(1)}%`;

  const memory = [
    { id: 'web', label: 'web', points: wave(61, 420, 60, 1) },
    { id: 'worker', label: 'worker', points: wave(61, 210, 40, 4) }
  ];
  const requests = [
    { id: 'ok', label: '2xx', points: wave(31, 120, 40, 2) },
    { id: 'missing', label: '4xx', points: wave(31, 22, 12, 5) }
  ];
  const zeros = [{ id: 'rate', label: 'Error rate', points: wave(61, 0, 0) }];
  const pods = Array.from({ length: 8 }, (_, i) => ({
    id: `pod-${i}`,
    label: `storefront-production-7f9c-${i}`,
    points: wave(61, 60 + i * 45, 12, i + 1)
  }));

  const COLORS = [
    'light-dark(#1f6fd0, #3e8dec)',
    'light-dark(#c95a10, #e0702a)',
    'light-dark(#0f8a78, #12a890)'
  ];
  const few = pods.slice(0, 3).map((pod, i) => ({ ...pod, color: COLORS[i] }));
  let running = $state.raw(few);
  let most = $state(8);
  let stopped = $state(false);

  function add() {
    running = few.filter(
      (pod) => running.includes(pod) || pod === few.find((one) => !running.includes(one))
    );
  }

  let hover = $state<number | null>(null);
</script>

<ComponentDoc
  title="Metric panel"
  {props}
  guide={['Say when zero is good news.', 'Call a quiet hour missing data.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Move together, memory">
      <MetricPanel title="Memory" series={memory} {...range} format={bytes} bind:hover />
    </State>
    <State align="fill" label="Move together, requests">
      <MetricPanel
        title="Requests"
        series={requests}
        {...range}
        format={count}
        mode="stacked"
        modes={['stacked', 'lines']}
        sum
        bind:hover
      />
    </State>
    <State align="fill" label="Headline, limit and finding">
      <MetricPanel
        title="Memory"
        description="Limit is 512 MB"
        series={memory}
        {...range}
        format={bytes}
        headline={{ value: '94%', tone: 'error' }}
        thresholds={[{ value: 512, tone: 'error', label: 'Limit, 512 MB' }]}
        findings={[{ t: NOW - 600_000, seriesId: 'web', label: 'Growing for 40 minutes' }]}
      />
    </State>
    <State align="fill" label="Top list">
      <MetricPanel title="CPU" series={memory} {...range} format={count} mode="top" />
    </State>
    <State align="fill" label="Many series">
      <div class="grid gap-3">
        <MetricPanel title="Memory by pod" series={pods.slice(0, most)} {...range} format={bytes} />
        <div>
          <Button size="sm" onclick={() => (most = most === 8 ? 5 : 8)}
            >{most === 8 ? 'Show 5 pods' : 'Show 8 pods'}</Button
          >
        </div>
      </div>
    </State>
    <State align="fill" label="Numbers stop and return">
      <div class="grid gap-3">
        <MetricPanel
          title="Requests"
          series={stopped
            ? requests.map((item) => ({ ...item, points: wave(31, 0, 0) }))
            : requests}
          {...range}
          format={count}
          modes={['lines']}
        />
        <div>
          <Button size="sm" onclick={() => (stopped = !stopped)}
            >{stopped ? 'Start requests' : 'Stop requests'}</Button
          >
        </div>
      </div>
    </State>
    <State align="fill" label="Series come and go">
      <div class="grid gap-3">
        <MetricPanel title="Memory by pod" series={running} {...range} format={bytes} />
        <div class="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={running.length === 1}
            onclick={() => (running = running.slice(0, -1))}>Remove a pod</Button
          >
          <Button
            size="sm"
            disabled={running.length === 1}
            onclick={() => (running = running.slice(1))}>Remove the first</Button
          >
          <Button size="sm" disabled={running.length === 3} onclick={add}>Add a pod</Button>
        </div>
      </div>
    </State>
    <State align="fill" label="Zero is data">
      <MetricPanel title="Error rate" series={zeros} {...range} format={percent} zeroIsData />
    </State>
    <State align="fill" label="Empty">
      <MetricPanel title="Requests" series={[]} {...range} format={count} />
    </State>
  </StateGrid>

  {#snippet good()}
    <MetricPanel
      class="w-full"
      title="Error rate"
      series={zeros}
      {...range}
      format={percent}
      modes={['lines']}
      table={false}
      height={120}
      zeroIsData
    />
  {/snippet}
  {#snippet bad()}
    <MetricPanel
      class="w-full"
      title="Error rate"
      series={zeros}
      {...range}
      format={percent}
      modes={['lines']}
      table={false}
      height={120}
    />
  {/snippet}
</ComponentDoc>
