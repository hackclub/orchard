<script lang="ts">
  import { RunHistoryStrip } from '@orchardlabs/ui';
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
      description: 'How many bars to show. Missing runs stay as outlines.'
    }
  ];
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
    <State label="Empty" align="fill"><RunHistoryStrip runs={[]} /></State>
    <State label="Twenty slots" align="fill"
      ><RunHistoryStrip runs={marks(Array(20).fill('succeeded'), 60)} slots={20} /></State
    >
  </StateGrid>

  {#snippet good()}<RunHistoryStrip runs={marks(['succeeded', 'failed', 'succeeded'])} />{/snippet}
  {#snippet bad()}<RunHistoryStrip runs={marks(['succeeded'])} slots={1} />{/snippet}
</ComponentDoc>
