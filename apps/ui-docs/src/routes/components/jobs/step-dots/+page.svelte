<script lang="ts">
  import { StatusBadge, runStatus, StepDots } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'steps',
      type: '{ name, status }[]',
      description: 'One dot each, in order. The names and statuses are read out.'
    }
  ];
</script>

<ComponentDoc
  title="Step dots"
  {props}
  guide={['Use it in a row of a table of runs.', 'Use it as the only sign that a run failed.']}
>
  <StateGrid columns={2}>
    <State label="Succeeded" align="fill"
      ><StepDots
        steps={[
          { name: 'render', status: 'succeeded' },
          { name: 'send', status: 'succeeded' }
        ]}
      /></State
    >
    <State label="Failed" align="fill"
      ><StepDots
        steps={[
          { name: 'render', status: 'succeeded' },
          { name: 'send', status: 'failed' },
          { name: 'notify', status: 'skipped' }
        ]}
      /></State
    >
    <State label="Running" align="fill"
      ><StepDots
        steps={[
          { name: 'render', status: 'succeeded' },
          { name: 'send', status: 'running' },
          { name: 'notify', status: 'pending' }
        ]}
      /></State
    >
    <State label="Every status" align="fill"
      ><StepDots
        steps={[
          { name: 'fetch', status: 'succeeded' },
          { name: 'render', status: 'failed' },
          { name: 'resize', status: 'timed_out' },
          { name: 'upload', status: 'running' },
          { name: 'send', status: 'pending' },
          { name: 'notify', status: 'skipped' },
          { name: 'archive', status: 'canceled' }
        ]}
      /></State
    >
    <State label="One step" align="fill"
      ><StepDots steps={[{ name: 'render', status: 'succeeded' }]} /></State
    >
    <State label="Forty steps" align="fill"
      ><div class="w-40">
        <StepDots
          steps={Array.from({ length: 40 }, (_, i) => ({
            name: `step-${i + 1}`,
            status: 'succeeded' as const
          }))}
        />
      </div></State
    >
  </StateGrid>

  {#snippet good()}<span class="flex items-center gap-3"
      ><StatusBadge meta={runStatus('failed')} /><StepDots
        steps={[
          { name: 'render', status: 'succeeded' },
          { name: 'send', status: 'failed' }
        ]}
      /></span
    >{/snippet}
  {#snippet bad()}<StepDots
      steps={[
        { name: 'render', status: 'succeeded' },
        { name: 'send', status: 'failed' }
      ]}
    />{/snippet}
</ComponentDoc>
