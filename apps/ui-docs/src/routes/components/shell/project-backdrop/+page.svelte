<script lang="ts">
  import { ProjectBackdrop } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { cover } from '../../lists/art';

  const props = [
    { name: 'name', type: 'string', description: 'Picks the colours when there is no picture.' },
    { name: 'image', type: 'string | null', description: 'A picture to take the colours from.' }
  ];
</script>

<ComponentDoc
  title="Project backdrop"
  {props}
  guide={['Put it behind the top of one page.', 'Put it behind a card.']}
>
  <StateGrid columns={2}>
    <State label="From a picture" align="fill">
      <div class="relative h-96 overflow-hidden rounded-widget bg-app">
        <ProjectBackdrop name="North Pier" image={cover} />
        <p class="relative p-6 text-title-2">North Pier</p>
      </div>
    </State>
    <State label="From a name" align="fill">
      <div class="relative h-96 overflow-hidden rounded-widget bg-app">
        <ProjectBackdrop name="riverside" />
        <p class="relative p-6 text-title-2">Riverside</p>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<div class="relative h-40 w-full overflow-hidden rounded-widget bg-app">
      <ProjectBackdrop name="riverside" />
    </div>{/snippet}
  {#snippet bad()}<div class="grid w-full grid-cols-2 gap-2">
      {#each ['web', 'api'] as name (name)}<div
          class="relative h-40 overflow-hidden rounded-card bg-app"
        >
          <ProjectBackdrop {name} />
        </div>{/each}
    </div>{/snippet}
</ComponentDoc>
