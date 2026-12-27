<script lang="ts">
  import { LiveDuration } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { at } from '../demo';

  const begun = new Date().toISOString();

  const props = [
    { name: 'startedAt', type: 'string | null', description: 'When it began. Null shows nothing.' },
    {
      name: 'finishedAt',
      type: 'string | null',
      description: 'When it ended. Leave it out while it runs, and the time counts up.'
    }
  ];
</script>

<ComponentDoc
  title="Live duration"
  {props}
  guide={['Let it count while the run is going.', 'Leave out finishedAt once the run has ended.']}
>
  <StateGrid columns={2}>
    <State label="Running" align="fill"><LiveDuration startedAt={begun} /></State>
    <State label="Finished" align="fill"
      ><LiveDuration startedAt={at(3)} finishedAt={at(2.2)} /></State
    >
    <State label="Hours" align="fill"><LiveDuration startedAt={at(200)} finishedAt={at(5)} /></State
    >
    <State label="Not started" align="fill"
      ><span class="text-callout">Waiting<LiveDuration startedAt={null} /></span></State
    >
  </StateGrid>

  {#snippet good()}<LiveDuration startedAt={begun} />{/snippet}
  {#snippet bad()}<LiveDuration startedAt={at(60 * 24 * 30)} />{/snippet}
</ComponentDoc>
