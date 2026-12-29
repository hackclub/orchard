<script lang="ts">
  import { Stat } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { count, cpu, errorRate, HOUR, latency, ms, NOW, percent, requests } from '../samples';

  const props = [
    { name: 'label', type: 'string', description: 'What is measured.' },
    { name: 'points', type: 'ChartPoint[]', description: 'The data behind the number.' },
    { name: 'format', type: '(value: number) => string', description: 'Writes the number.' },
    { name: 'unit', type: 'string', description: 'Quiet text after the number.' },
    {
      name: 'aggregate',
      type: 'ChartAggregate',
      default: "'last'",
      description:
        "'avg', 'p50', 'p95', 'p99', 'max', 'min', 'sum', 'rate' or 'last'. Can be bound."
    },
    {
      name: 'aggregates',
      type: 'ChartAggregate[]',
      default: '[]',
      description: 'What people can switch between.'
    },
    {
      name: 'previous',
      type: 'ChartPoint[]',
      description: 'An earlier period. Adds the change and a dotted line.'
    },
    {
      name: 'offset',
      type: 'number',
      description:
        'How much earlier previous is, in milliseconds. Without it, the comparison of the group, or the distance between the first points. Give it when either can start late.'
    },
    {
      name: 'compareLabel',
      type: 'string',
      default: "'previous period'",
      description: 'Names the earlier period.'
    },
    {
      name: 'better',
      type: "'up' | 'down' | 'neither'",
      default: "'neither'",
      description: 'Which way is good. Colours the change.'
    },
    {
      name: 'thresholds',
      type: 'ChartThreshold[]',
      default: '[]',
      description: 'Colours the number once it is past one.'
    },
    {
      name: 'chart',
      type: "'area' | 'line' | 'bar' | 'none'",
      default: "'area'",
      description: 'What is under the number.'
    },
    {
      name: 'hover',
      type: 'number | null',
      default: 'null',
      description: 'Shows the value at this time. Follows the group on its own.'
    },
    {
      name: 'status',
      type: 'ChartStatus',
      default: "'ready'",
      description: 'loading keeps the size.'
    }
  ];
  const recent = (points: ReturnType<typeof cpu>[number]['points']) =>
    points.filter(({ x }) => x >= NOW - 6 * HOUR);
  const older = (points: ReturnType<typeof cpu>[number]['points']) =>
    points.filter(({ x }) => x < NOW - 6 * HOUR);
  const [home] = requests();
  const [slow] = latency();
  const [web] = cpu();
  const [failed] = errorRate();
</script>

<ComponentDoc
  title="Stat"
  {props}
  guide={['Say what the change is measured against.', 'Colour a change nobody can judge.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="With a change">
      <Stat
        label="Requests"
        points={recent(home.points)}
        previous={older(home.points)}
        format={count}
        aggregate="sum"
        better="up"
      />
    </State>
    <State align="fill" label="Pick how to sum up">
      <Stat
        label="Latency"
        points={recent(slow.points)}
        format={ms}
        aggregate="p95"
        aggregates={['p50', 'p95', 'p99', 'max']}
        chart="line"
      />
    </State>
    <State align="fill" label="Past a limit">
      <Stat
        label="Error rate"
        points={recent(failed.points)}
        format={percent}
        aggregate="max"
        thresholds={[{ value: 5, tone: 'error', label: 'Above 5%' }]}
        chart="bar"
      />
    </State>
    <State align="fill" label="No chart">
      <Stat label="CPU" points={recent(web.points)} format={percent} aggregate="avg" chart="none" />
    </State>
    <State align="fill" label="Loading">
      <Stat label="CPU" points={[]} format={percent} status="loading" />
    </State>
    <State align="fill" label="No data">
      <Stat label="CPU" points={[]} format={percent} />
    </State>
  </StateGrid>
  {#snippet good()}
    <div class="w-48">
      <Stat
        label="Error rate"
        points={recent(failed.points)}
        previous={older(failed.points)}
        format={percent}
        aggregate="avg"
        better="down"
      />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-48">
      <Stat
        label="Busy pods"
        points={recent(web.points)}
        previous={older(web.points)}
        format={count}
        aggregate="avg"
        better="up"
      />
    </div>
  {/snippet}
</ComponentDoc>
