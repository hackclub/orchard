<script lang="ts">
  import { ScheduleBadge } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'scheduleCron',
      type: 'string | null',
      description: 'Cron expression, read out in words. Null means manual only.'
    },
    { name: 'timeZone', type: 'string | null', description: 'Zone the times are in.' },
    {
      name: 'enabled',
      type: 'boolean',
      default: 'true',
      description: 'False marks the schedule as paused.'
    }
  ];
</script>

<ComponentDoc
  title="Schedule badge"
  {props}
  guide={['Put it next to the name of the job.', 'Print the raw expression beside it.']}
>
  <StateGrid columns={2}>
    <State label="Weekly"><ScheduleBadge scheduleCron="0 14 * * 5" timeZone="UTC" /></State>
    <State label="Paused"
      ><ScheduleBadge scheduleCron="0 3 * * *" timeZone="America/New_York" enabled={false} /></State
    >
    <State label="Manual only"><ScheduleBadge scheduleCron={null} /></State>
    <State label="Every 30 minutes"><ScheduleBadge scheduleCron="*/30 * * * *" /></State>
    <State label="Daily, paused"><ScheduleBadge scheduleCron="0 0 * * *" enabled={false} /></State>
    <State label="Long text"
      ><ScheduleBadge scheduleCron="15 2 1 1 *" timeZone="America/Argentina/Buenos_Aires" /></State
    >
  </StateGrid>

  {#snippet good()}<ScheduleBadge scheduleCron="0 14 * * 5" timeZone="UTC" />{/snippet}
  {#snippet bad()}<span class="flex flex-wrap items-center gap-2"
      ><ScheduleBadge scheduleCron="0 14 * * 5" timeZone="UTC" /><code
        class="font-mono text-caption">0 14 * * 5</code
      ></span
    >{/snippet}
</ComponentDoc>
