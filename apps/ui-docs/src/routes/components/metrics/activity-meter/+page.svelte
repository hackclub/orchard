<script lang="ts">
  import { ActivityMeter, Button } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'value',
      type: 'number',
      description: 'From 0 to 1. Without one it pulses, for work of unknown length.'
    },
    { name: 'tone', type: 'PhaseTone', default: "'blue'", description: 'Colour of the work.' }
  ];
  let value = $state(0.35);
</script>

<ComponentDoc
  title="Activity meter"
  {props}
  guide={[
    'Put it beside words that say what is running.',
    'Show a ring for a number nobody knows.'
  ]}
>
  <StateGrid columns={2}>
    <State align="center" label="Part done">
      <ActivityMeter value={0.35} />
    </State>
    <State align="center" label="Unknown length">
      <ActivityMeter />
    </State>
    <State align="center" label="Done">
      <ActivityMeter value={1} tone="green" />
    </State>
    <State align="center" label="Moves">
      <div class="flex items-center gap-3">
        <ActivityMeter {value} /><Button
          size="sm"
          onclick={() => (value = value > 0.8 ? 0.1 : value + 0.25)}>Do some work</Button
        >
      </div>
    </State>
  </StateGrid>
  {#snippet good()}
    <div class="flex items-center gap-2 text-callout">
      <ActivityMeter value={0.6} />Building, 3 of 5
    </div>
  {/snippet}
  {#snippet bad()}
    <ActivityMeter value={0.6} />
  {/snippet}
</ComponentDoc>
