<script lang="ts">
  import { Button, RunHistoryStrip } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { marks } from '../demo';

  const props = [
    {
      name: 'runs',
      type: 'JobRunMark[]',
      description: 'Newest first. Each takes id, number and status.'
    },
    { name: 'href', type: '(run) => string', description: 'Links each bar to its run.' },
    {
      name: 'slots',
      type: 'number',
      default: '10',
      description: 'How many bars to show. Missing runs stay as empty bars.'
    }
  ];

  let latest = $state(60);
  let live = $state(marks(Array(30).fill('succeeded'), 60));
  const refresh = () => (live = marks(Array(30).fill('succeeded'), latest));
</script>

<ComponentDoc
  title="Run history strip"
  {props}
  guide={['Show the same number of slots on every row.', 'Use it for one run. A badge says that.']}
>
  <StateGrid columns={2}>
    <State label="Mixed" align="fill"
      ><RunHistoryStrip
        runs={marks(['succeeded', 'failed', 'succeeded', 'timed_out', 'succeeded'])}
      /></State
    >
    <State label="Running" align="fill"
      ><RunHistoryStrip runs={marks(['running', 'succeeded', 'succeeded'])} /></State
    >
    <State label="Linked" align="fill"
      ><RunHistoryStrip
        runs={marks(['succeeded', 'canceled', 'succeeded'])}
        href={(run) => `/screens/job?run=${run.number}`}
      /></State
    >
    <State label="Linked, more than fit" align="fill"
      ><div class="grid w-full max-w-40 gap-3">
        <RunHistoryStrip runs={live} slots={30} href={(run) => `/screens/job?run=${run.number}`} />
        <div class="flex gap-2">
          <Button onclick={refresh}>Refresh</Button>
          <Button
            onclick={() => {
              latest += 1;
              refresh();
            }}>New run</Button
          >
        </div>
      </div></State
    >
    <State label="Empty" align="fill"><RunHistoryStrip runs={[]} /></State>
    <State label="Every status" align="fill"
      ><RunHistoryStrip
        runs={marks([
          'pending',
          'running',
          'succeeded',
          'failed',
          'timed_out',
          'canceled',
          'skipped'
        ])}
      /></State
    >
    <State label="Full" align="fill"
      ><RunHistoryStrip runs={marks(Array(10).fill('succeeded'))} /></State
    >
    <State label="Twenty slots" align="fill"
      ><RunHistoryStrip runs={marks(Array(20).fill('succeeded'), 60)} slots={20} /></State
    >
  </StateGrid>

  {#snippet good()}<RunHistoryStrip runs={marks(['succeeded', 'failed', 'succeeded'])} />{/snippet}
  {#snippet bad()}<RunHistoryStrip runs={marks(['succeeded'])} slots={1} />{/snippet}
</ComponentDoc>
