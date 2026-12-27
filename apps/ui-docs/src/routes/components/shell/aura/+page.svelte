<script lang="ts">
  import { Aura } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { cover } from '../../lists/art';

  const props = [
    { name: 'src', type: 'string | null', description: 'A picture to take the colours from.' },
    {
      name: 'name',
      type: 'string',
      default: 'orchard',
      description: 'Picks the colours when there is no picture.'
    },
    { name: 'class', type: 'string', description: 'Extra classes, for its size.' }
  ];
</script>

<ComponentDoc
  title="Aura"
  {props}
  guide={['Fade it out before the text starts.', 'Use two on one page.']}
>
  <StateGrid columns={2}>
    <State label="From a picture" align="fill">
      <Aura src={cover} class="h-48 rounded-widget" />
    </State>
    <State label="From a name" align="fill">
      <Aura name="riverside" class="h-48 rounded-widget" />
    </State>
    <State label="Other names" align="fill">
      <div class="grid grid-cols-3 gap-2">
        {#each ['lantern', 'web', 'mercury'] as name (name)}<Aura
            {name}
            class="h-24 rounded-card"
          />{/each}
      </div>
    </State>
    <State label="Small">
      <Aura name="docs" class="size-10 rounded-card" />
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full overflow-hidden rounded-card border border-edge">
      <Aura name="riverside" class="h-16" />
      <p class="p-3 text-body">riverside</p>
    </div>{/snippet}
  {#snippet bad()}<div class="grid w-full grid-cols-2 gap-2">
      <Aura name="riverside" class="h-20 rounded-card" /><Aura
        name="lantern"
        class="h-20 rounded-card"
      />
    </div>{/snippet}
</ComponentDoc>
