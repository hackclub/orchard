<script lang="ts">
  import { Button, StepPipeline, StepLogs, type JobRunStatus } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LOGS, LONG, plan, ran } from '../demo';

  let expanded = $state(2);

  const props = [
    {
      name: 'steps',
      type: 'PipelineStep[]',
      description:
        'Each takes stepOrder, name, type (app, image or script), summary, and runStep with the status and times once it has run.'
    },
    { name: 'expandable', type: 'boolean', default: 'false', description: 'Lets each step open.' },
    {
      name: 'expanded',
      type: 'number',
      default: '-1',
      description: 'stepOrder of the open step. Bindable.'
    },
    { name: 'detail', type: 'Snippet<[step]>', description: 'What an open step shows.' }
  ];

  const PLAY: JobRunStatus[][] = [
    ['running', 'pending', 'pending'],
    ['succeeded', 'running', 'pending'],
    ['succeeded', 'failed', 'skipped']
  ];
  let turn = $state(0);
</script>

<ComponentDoc
  title="Step pipeline"
  truncates
  {props}
  guide={[
    'Open the step that is running or failed.',
    'Make steps open when there is nothing inside.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Plan" align="fill"><StepPipeline steps={plan()} /></State>
    <State label="Running" align="fill"
      ><StepPipeline expandable bind:expanded steps={ran(['succeeded', 'running', 'pending'])}
        >{#snippet detail()}<StepLogs text={LOGS} />{/snippet}</StepPipeline
      ></State
    >
    <State label="Failed" align="fill"
      ><StepPipeline steps={ran(['succeeded', 'failed', 'skipped'])} /></State
    >
    <State label="Succeeded" align="fill"
      ><StepPipeline steps={ran(['succeeded', 'succeeded', 'succeeded'])} /></State
    >
    <State label="Step by step" align="fill"
      ><div class="grid w-full gap-3">
        <StepPipeline steps={ran(PLAY[turn])} />
        <div>
          <Button onclick={() => (turn = (turn + 1) % PLAY.length)}>Next status</Button>
        </div>
      </div></State
    >
    <State label="Timed out" align="fill"
      ><StepPipeline steps={ran(['succeeded', 'timed_out', 'skipped'])} /></State
    >
    <State label="Canceled" align="fill"
      ><StepPipeline steps={ran(['succeeded', 'canceled', 'canceled'])} /></State
    >
    <State label="Queued" align="fill"
      ><StepPipeline steps={ran(['pending', 'pending', 'pending'])} /></State
    >
    <State label="No summary" align="fill"
      ><StepPipeline steps={plan().map(({ summary: _, ...step }) => step)} /></State
    >
    <State label="Long text" align="fill"
      ><StepPipeline
        steps={[
          {
            stepOrder: 1,
            name: LONG,
            type: 'image',
            summary: `ghcr.io/acme/${LONG}:latest --verbose`
          }
        ]}
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <StepPipeline expandable expanded={2} steps={ran(['succeeded', 'failed']).slice(0, 2)}
        >{#snippet detail()}<StepLogs text={LOGS} />{/snippet}</StepPipeline
      >
    </div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <StepPipeline expandable steps={plan().slice(0, 2)} />
    </div>{/snippet}
</ComponentDoc>
