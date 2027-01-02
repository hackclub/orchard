<script lang="ts">
  import { CHART_RANGES, RangePicker } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { DAY, HOUR, NOW } from '../samples';

  const props = [
    {
      name: 'options',
      type: 'ChartRangeOption[]',
      default: 'CHART_RANGES',
      description: 'Each has a value, label, name and span in milliseconds.'
    },
    {
      name: 'value',
      type: 'string | null',
      default: 'null',
      description: 'The preset picked, or null for a custom range. Can be bound.'
    },
    {
      name: 'from, to',
      type: 'number',
      description: 'The range shown, where a custom one starts.'
    },
    {
      name: 'custom',
      type: 'boolean',
      default: 'true',
      description: 'Lets people type their own start and end.'
    },
    { name: 'label', type: 'string', default: "'Range'", description: 'Names the control.' },
    { name: 'onchange', type: '(value: string) => void', description: 'A preset was picked.' },
    {
      name: 'oncustom',
      type: '(from: number, to: number) => void',
      description: 'A range of their own was picked.'
    }
  ];
  let short = $state<string | null>('1h');
  let all = $state<string | null>('24h');
  let own = $state<string | null>(null);
</script>

<ComponentDoc
  title="Range picker"
  {props}
  guide={['Offer the ranges your data reaches.', 'Offer 30 days when you keep 7.']}
>
  <StateGrid columns={2}>
    <State align="center" label="Presets">
      <RangePicker bind:value={short} custom={false} />
    </State>
    <State align="center" label="With a custom range">
      <RangePicker bind:value={all} from={NOW - DAY} to={NOW} />
    </State>
    <State align="center" label="Custom range picked">
      <RangePicker bind:value={own} from={NOW - 3 * HOUR} to={NOW} />
    </State>
    <State align="center" label="Two presets">
      <RangePicker options={CHART_RANGES.slice(0, 2)} value="1h" />
    </State>
  </StateGrid>
  {#snippet good()}
    <RangePicker options={CHART_RANGES.slice(0, 3)} value="6h" custom={false} />
  {/snippet}
  {#snippet bad()}
    <RangePicker value="6h" custom={false} />
  {/snippet}
</ComponentDoc>
