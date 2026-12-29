<script lang="ts">
  import { Button, Metric } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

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
    {
      name: 'nowrap',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the value and unit on one line.'
    },
    { name: 'tooltip', type: 'string', description: 'Shown on hover.' }
  ];

  const bars = [32, 44, 38, 56, 62, 48, 70, 82, 76, 94];
  const latencies = [42, 38, 51];
  let replicas = $state(9);
  let spend = $state(1284.5);
  let reading = $state(0);
</script>

<ComponentDoc
  title="Metric"
  truncates
  {props}
  guide={['Say what the change is compared with.', 'Show a number nobody can judge.']}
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
        <Button size="sm" onclick={() => (replicas += 1)}>Add</Button>
      </div>
    </State>
    <State align="start" label="rolling, with a decimal">
      <div class="flex w-full items-start justify-between gap-3" data-allow-clip>
        <Metric
          label="Spend"
          value={spend.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          unit="USD"
          roll
        />
        <Button size="sm" onclick={() => (spend += 12.75)}>Add</Button>
      </div>
    </State>
    <State align="start" label="one line">
      <div class="grid w-full grid-cols-2 gap-3">
        <Metric size="sm" label="Uptime" value="12h 45m" nowrap />
        <Metric size="sm" label="CPU" value="1.5" unit="cores" nowrap />
      </div>
    </State>
    <State align="start" label="changing value">
      <div class="flex w-full items-start justify-between gap-3">
        <Metric label="Latency" value={latencies[reading % latencies.length]} unit="ms" />
        <Button size="sm" onclick={() => (reading += 1)}>Measure</Button>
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

  {#snippet good()}
    <Metric label="Requests" value="48.2k" detail="+12% this week" tone="success" />
  {/snippet}
  {#snippet bad()}
    <Metric label="Requests" value="48,213" detail="+5,166" />
  {/snippet}
</ComponentDoc>
