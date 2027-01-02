<script lang="ts">
  import { SeverityMeter } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'severity',
      type: 'string | null',
      description: 'critical, high, medium or low, in any case. Anything else is Unknown.'
    },
    {
      name: 'label',
      type: 'boolean',
      default: 'true',
      description: 'Shows the word. Without it, screen readers still get it.'
    },
    {
      name: 'quiet',
      type: 'boolean',
      default: 'false',
      description: 'No colour, for something fixed or ignored.'
    }
  ];

  const packages = [
    { name: 'openssl', severity: 'critical' },
    { name: 'libxml2', severity: 'medium' },
    { name: 'curl', severity: 'low' }
  ];
</script>

<ComponentDoc
  title="Severity meter"
  {props}
  guide={['Show the word wherever it fits.', 'Leave the bars alone in a list people read once.']}
>
  <StateGrid>
    {#each ['critical', 'high', 'medium', 'low', 'unknown'] as severity (severity)}
      <State label={severity}><SeverityMeter {severity} /></State>
    {/each}
    <State label="Quiet"><SeverityMeter severity="high" quiet /></State>
    <State label="Quiet, critical"><SeverityMeter severity="critical" quiet /></State>
    <State label="Bars only">
      <div class="flex items-center gap-4">
        {#each ['critical', 'high', 'medium', 'low', 'unknown'] as severity (severity)}
          <SeverityMeter {severity} label={false} />
        {/each}
      </div>
    </State>
    <State label="Quiet, bars only"><SeverityMeter severity="high" label={false} quiet /></State>
    <State label="Any case"><SeverityMeter severity="CRITICAL" /></State>
    <State label="No room">
      <div class="flex w-16" data-truncates><SeverityMeter severity="critical" /></div>
    </State>
  </StateGrid>

  {#snippet good()}{@render list(true)}{/snippet}
  {#snippet bad()}{@render list(false)}{/snippet}
</ComponentDoc>

{#snippet list(label: boolean)}
  <ul class="w-full max-w-64 divide-y divide-edge">
    {#each packages as item (item.name)}
      <li class="flex items-center justify-between py-2">
        <span class="text-body">{item.name}</span>
        <SeverityMeter severity={item.severity} {label} />
      </li>
    {/each}
  </ul>
{/snippet}
