<script lang="ts">
  import { Field, Input, ScheduleField } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  let manual = $state<string | null>(null);
  let preset = $state<string | null>('0 * * * *');
  let custom = $state<string | null>('0 14 * * 5');
  let broken = $state<string | null>('0 25 * * *');

  const props = [
    {
      name: 'scheduleCron',
      type: 'string | null',
      default: 'null',
      description:
        'Cron expression, or null for manual only. Bindable. A custom one is checked and read out in words.'
    }
  ];
</script>

<ComponentDoc
  title="Schedule field"
  {props}
  guide={['Start with the presets.', 'Ask for a bare cron expression.']}
>
  <StateGrid columns={1}>
    <State label="Manual only" align="fill"><ScheduleField bind:scheduleCron={manual} /></State>
    <State label="Preset" align="fill"><ScheduleField bind:scheduleCron={preset} /></State>
    <State label="Custom" align="fill"><ScheduleField bind:scheduleCron={custom} /></State>
    <State label="Not valid" align="fill"><ScheduleField bind:scheduleCron={broken} /></State>
  </StateGrid>

  {#snippet good()}<div class="w-full"><ScheduleField scheduleCron="0 * * * *" /></div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <Field label="Cron expression"><Input mono value="0 * * * *" /></Field>
    </div>{/snippet}
</ComponentDoc>
