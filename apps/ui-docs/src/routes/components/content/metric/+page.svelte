<script lang="ts">
  import { Metric } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const usage = `<script>
  import { Metric } from '@orchardlabs/ui';
${'</'}script>

<Metric label="Requests" value="48.2k" detail="+12% this week" tone="success" />
<Metric label="Memory" value={612} unit="MB" roll />`;

  const props = [
    { name: 'label', type: 'string', description: 'What is measured.' },
    { name: 'value', type: 'string | number', description: 'The number, already formatted.' },
    { name: 'unit', type: 'string', description: 'Quiet text after the value.' },
    { name: 'detail', type: 'string', description: 'The change or the limit, under the value.' },
    {
      name: 'tone',
      type: "'neutral' | 'success' | 'warning' | 'error'",
      default: "'neutral'",
      description: 'Colour of the detail. Good or bad, not up or down.'
    },
    { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'Size of the value.' },
    {
      name: 'roll',
      type: 'boolean',
      default: 'false',
      description: 'Digits roll when the value changes.'
    },
    { name: 'chart', type: 'Snippet', description: 'Drawn under the numbers.' },
    {
      name: 'stretch',
      type: 'boolean',
      default: 'false',
      description: 'Fills the height and pins the chart to the bottom.'
    },
    { name: 'tooltip', type: 'string', description: 'Shown on hover.' }
  ];

  const bars = [32, 44, 38, 56, 62, 48, 70, 82, 76, 94];
  let replicas = $state(9);
</script>

<ComponentDoc
  title="Metric"
  description="One number with its name, and how it is doing."
  {usage}
  {props}
>
  <StateGrid>
    <State align="start" label="neutral"
      ><Metric label="Requests" value="48.2k" detail="Last 24 hours" /></State
    >
    <State align="start" label="success">
      <Metric label="Success rate" value="99.98" unit="%" detail="+0.4% this week" tone="success" />
    </State>
    <State align="start" label="warning">
      <Metric label="Memory" value={870} unit="MB" detail="85% of the limit" tone="warning" />
    </State>
    <State align="start" label="error">
      <Metric label="Failed jobs" value={14} detail="+11 since yesterday" tone="error" />
    </State>
    <State align="start" label="small">
      <Metric size="sm" label="Median latency" value={42} unit="ms" detail="-6 ms" tone="success" />
    </State>
    <State align="start" label="value only"><Metric label="Regions" value={3} /></State>
    <State align="start" label="rolling digits">
      <div class="flex w-full items-start justify-between gap-3" data-allow-clip>
        <Metric label="Replicas" value={replicas} roll />
        <button
          type="button"
          class="h-9 rounded-control border border-edge bg-surface px-3 text-callout hover:bg-hover"
          onclick={() => (replicas += 1)}>Add one</button
        >
      </div>
    </State>
    <State align="start" label="chart">
      <Metric class="w-full" label="Traffic" value="1.9" unit="GB" detail="Last 10 days">
        {#snippet chart()}
          <div class="flex h-10 items-end gap-1" aria-hidden="true">
            {#each bars as height, i (i)}
              <span class="flex-1 rounded-t-sm bg-[var(--neutral-6)]" style:height="{height}%"
              ></span>
            {/each}
          </div>
        {/snippet}
      </Metric>
    </State>
    <State align="start" label="long text">
      <Metric
        class="w-full"
        label="Requests served by storefront-production-eu-west-1-with-a-name-nobody-shortened-before-the-first-release"
        value="1,284,093,771"
        unit="requests"
        detail="+1,093,771 compared with the same week last year, counted across every region and every preview environment"
        tone="success"
      />
    </State>
  </StateGrid>
</ComponentDoc>
