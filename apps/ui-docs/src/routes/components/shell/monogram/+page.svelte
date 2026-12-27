<script lang="ts">
  import { Avatar, Monogram } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'name', type: 'string', description: 'Gives the letter and the colour.' },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: 'md', description: 'How big the tile is.' }
  ];
</script>

<ComponentDoc
  title="Monogram"
  {props}
  guide={[
    'Use the full name, so the colour stays the same.',
    'Use it for people. Avatar does that.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Sizes">
      <div class="flex flex-wrap items-center gap-3">
        <Monogram name="North Pier" size="sm" /><Monogram name="North Pier" /><Monogram
          name="North Pier"
          size="lg"
        />
      </div>
    </State>
    <State label="Colours by name">
      <div class="flex flex-wrap items-center gap-3">
        {#each ['Avery', 'Harbour', 'Lantern', 'Mercury', 'Riverside', 'Zed'] as name (name)}<Monogram
            {name}
            size="lg"
          />{/each}
      </div>
    </State>
    <State label="Other alphabets">
      <div class="flex flex-wrap items-center gap-3">
        <Monogram name="Ødegård" size="lg" /><Monogram name="東京" size="lg" /><Monogram
          name="Жук"
          size="lg"
        />
      </div>
    </State>
    <State label="No name">
      <Monogram name="" size="lg" />
    </State>
  </StateGrid>

  {#snippet good()}<div class="flex items-center gap-3">
      <Monogram name="North Pier" />North Pier
    </div>{/snippet}
  {#snippet bad()}<div class="flex items-center gap-3">
      <Avatar user={{ name: 'Ada Lovelace' }} size={24} /><Monogram name="Ada" />Ada Lovelace
    </div>{/snippet}
</ComponentDoc>
