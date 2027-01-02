<script lang="ts">
  import { Button, SetupCard, SetupScene } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Stage from '../Stage.svelte';

  const props = [
    { name: 'word', type: 'string', default: 'orchard', description: 'The name under the mark.' },
    { name: 'instant', type: 'boolean', default: 'false', description: 'Skips the opening.' },
    {
      name: 'onSettled',
      type: '() => void',
      description: 'Runs when the opening ends, or when someone skips it.'
    },
    {
      name: 'raiseBand',
      type: '(fraction: number) => void',
      description: 'Call it on the component to raise the red, from 0 to 1.'
    }
  ];

  let turn = $state(0);
  let ready = $state(false);
  let scene = $state<ReturnType<typeof SetupScene>>();
  function replay() {
    ready = false;
    turn += 1;
  }
</script>

<ComponentDoc
  title="Setup scene"
  {props}
  guide={['Play it once, the first time.', 'Play it at every sign in.']}
>
  <StateGrid columns={1}>
    <State label="Opening" align="fill">
      <div class="grid gap-3">
        <Stage height={680}
          >{#key turn}<SetupScene onSettled={() => (ready = true)} />{/key}{#if ready}<div
              class="absolute inset-0 z-10 grid place-items-center"
            >
              <SetupCard total={2} index={0}><p class="text-title-3">Add a passkey</p></SetupCard>
            </div>{/if}</Stage
        >
        <div><Button size="sm" onclick={replay}>Play again</Button></div>
      </div>
    </State>
    <State label="Raised, no opening" align="fill">
      <div class="grid gap-3">
        <Stage height={680}><SetupScene bind:this={scene} instant /></Stage>
        <div class="flex gap-2">
          <Button size="sm" onclick={() => scene?.raiseBand(0.2)}>Lower</Button><Button
            size="sm"
            onclick={() => scene?.raiseBand(0.8)}>Raise</Button
          >
        </div>
      </div>
    </State>
    <State label="Another name" align="fill">
      <Stage height={680}><SetupScene instant word="northpier" /></Stage>
    </State>
  </StateGrid>

  {#snippet good()}<Button variant="primary">Set up Orchard</Button>{/snippet}
  {#snippet bad()}<Button variant="primary">Sign in</Button>{/snippet}
</ComponentDoc>
