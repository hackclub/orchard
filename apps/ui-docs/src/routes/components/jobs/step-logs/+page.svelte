<script lang="ts">
  import { StepLogs } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LOGS } from '../demo';

  let count = $state(1);
  const live = $derived(
    Array.from({ length: count }, (_, i) => `processed ${(i + 1) * 128} records`).join('\n')
  );
  const more = () => (count += 1);

  const props = [
    {
      name: 'text',
      type: 'string | null',
      description: 'Output so far. Null while it loads, empty when there is none.'
    },
    {
      name: 'running',
      type: 'boolean',
      default: 'false',
      description: 'Marks the output as live. It follows the end until you scroll up.'
    },
    {
      name: 'truncated',
      type: 'boolean',
      default: 'false',
      description: 'Says that older output was cut.'
    },
    { name: 'loading', type: 'boolean', default: 'false', description: 'Turns the refresh icon.' },
    { name: 'onrefresh', type: '() => void', description: 'Adds a refresh button.' },
    {
      name: 'children',
      type: 'Snippet',
      description: 'Draws the lines yourself, for colored output.'
    }
  ];
</script>

<ComponentDoc
  title="Step logs"
  {props}
  guide={[
    'Use it for the output of one step.',
    'Use it for app logs. Log viewer filters and searches them.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Finished" align="fill"><StepLogs text={LOGS} /></State>
    <State label="Running" align="fill"><StepLogs text={live} running onrefresh={more} /></State>
    <State label="Loading" align="fill"><StepLogs text={null} loading onrefresh={more} /></State>
    <State label="No output" align="fill"><StepLogs text="" /></State>
    <State label="Long text" align="fill"
      ><StepLogs truncated text={`${LOGS}\nhttps://example.com/${'segment/'.repeat(24)}`} /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full"><StepLogs text={LOGS} /></div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <StepLogs text={'GET / 200\nGET /health 200\nGET /cart 500'} />
    </div>{/snippet}
</ComponentDoc>
