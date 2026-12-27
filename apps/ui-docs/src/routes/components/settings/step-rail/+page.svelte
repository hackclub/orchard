<script lang="ts">
  import { StepRail, type RailStep } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'steps',
      type: 'RailStep[]',
      description: 'Each has an id and label, and can have a status, detail and durationMs.'
    },
    {
      name: 'current',
      type: 'string',
      description: 'Id of the running step when steps have no status.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'Build steps'",
      description: 'Name for screen readers.'
    },
    { name: 'onselect', type: '(id: string) => void', description: 'Makes started steps buttons.' }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves between steps that have started.' },
    { keys: ['Space', 'Enter'], action: 'Picks the step.' }
  ];

  const running: RailStep[] = [
    { id: 'clone', label: 'Get code', status: 'done', durationMs: 1200 },
    { id: 'build', label: 'Build image', status: 'running', detail: 'Installing packages' },
    { id: 'start', label: 'Start app', status: 'queued' }
  ];
  const failed: RailStep[] = [
    { id: 'clone', label: 'Get code', status: 'done', durationMs: 1200 },
    {
      id: 'build',
      label: 'Build image',
      status: 'failed',
      durationMs: 84000,
      detail: 'The build ran out of memory.'
    },
    { id: 'start', label: 'Start app', status: 'skipped' }
  ];
  const done: RailStep[] = [
    { id: 'clone', label: 'Get code', status: 'done', durationMs: 900 },
    { id: 'build', label: 'Build image', status: 'done', durationMs: 62000 },
    { id: 'start', label: 'Start app', status: 'done', durationMs: 4100 }
  ];
  let picked = $state('');
</script>

<ComponentDoc
  title="Step rail"
  {props}
  {keys}
  guide={['Name the step after what it does.', 'Number the steps.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Running"><StepRail label="Running build" steps={running} /></State>
    <State align="fill" label="Error"><StepRail label="Failed build" steps={failed} /></State>
    <State align="fill" label="Done, selectable"
      ><StepRail label="Finished build" steps={done} onselect={(id) => (picked = id)} /></State
    >
    <State align="fill" label="Queued"
      ><StepRail
        label="Queued build"
        steps={[
          { id: 'clone', label: 'Get code' },
          { id: 'build', label: 'Build image' }
        ]}
      /></State
    >
    <State align="fill" label="Long detail"
      ><StepRail
        label="Long build"
        steps={[
          {
            id: 'build',
            label: 'Build image for the storefront and the checkout service',
            status: 'failed',
            durationMs: 754000,
            detail:
              'ERROR: failed to solve: process "/bin/sh -c pnpm --filter storefront build" did not complete successfully: exit code: 137'
          }
        ]}
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-64">
      <StepRail
        label="Good"
        steps={[
          { id: 'a', label: 'Get code', done: true },
          { id: 'b', label: 'Build image' }
        ]}
        current="b"
      />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-64">
      <StepRail
        label="Bad"
        steps={[
          { id: 'a', label: 'Step 1', done: true },
          { id: 'b', label: 'Step 2' }
        ]}
        current="b"
      />
    </div>{/snippet}
</ComponentDoc>
