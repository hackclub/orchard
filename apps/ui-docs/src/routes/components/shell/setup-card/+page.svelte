<script lang="ts">
  import { Button, SetupCard } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'total', type: 'number', description: 'How many steps there are.' },
    { name: 'index', type: 'number', description: 'The step people are on, from 0.' },
    { name: 'children', type: 'Snippet', description: 'The step.' }
  ];

  const steps = ['Add a passkey', 'Name your organization', 'Connect GitHub'];
  let step = $state(1);
  const next = () => (step = (step + 1) % steps.length);
</script>

<ComponentDoc
  title="Setup card"
  {props}
  guide={['Ask for one thing at a time.', 'Number the steps in the text too.']}
>
  <StateGrid columns={2}>
    <State label="Step by step" align="fill">
      <div
        class="grid grid-cols-[minmax(0,1fr)] justify-items-center overflow-hidden rounded-card bg-app p-6"
        data-allow-clip
      >
        <SetupCard total={3} index={step}
          ><div class="grid gap-4">
            <p class="text-title-3">{steps[step]}</p>
            <p class="text-body text-muted">You can change this later.</p>
            <Button variant="primary" onclick={next}>Continue</Button>
          </div></SetupCard
        >
      </div>
    </State>
    <State label="Last step" align="fill">
      <div
        class="grid grid-cols-[minmax(0,1fr)] justify-items-center overflow-hidden rounded-card bg-app p-6"
        data-allow-clip
      >
        <SetupCard total={5} index={4}
          ><div class="grid gap-4">
            <p class="text-title-3">Turn on email</p>
            <Button variant="primary">Finish</Button>
          </div></SetupCard
        >
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<p class="text-title-3">Name your organization</p>{/snippet}
  {#snippet bad()}<p class="text-title-3">
      Step 2 of 5: Name your organization and invite people
    </p>{/snippet}
</ComponentDoc>
