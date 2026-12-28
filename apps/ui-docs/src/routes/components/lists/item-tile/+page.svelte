<script lang="ts">
  import { resourceStatus, ItemRow, ItemTile, List } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Box, Database, Globe, Layers, Timer } from 'lucide-svelte';

  const props = [
    { name: 'icon', type: 'IconComponent', description: 'Shown when there is no image.' },
    {
      name: 'image',
      type: 'string | null',
      description: 'Address of a logo. If it fails to load, the icon comes back.'
    },
    {
      name: 'status',
      type: 'StatusMeta',
      description: 'Dot on the corner, read aloud by its label.'
    },
    { name: 'size', type: "'md' | 'lg'", default: "'md'", description: '28 or 44px.' }
  ];
  const running = resourceStatus('running');
</script>

<ComponentDoc
  title="Item tile"
  {props}
  guide={['Keep one icon for each kind of thing.', 'Give things of the same kind different icons.']}
>
  <StateGrid>
    <State label="Icon"><ItemTile icon={Box} /></State>
    <State label="Image"><ItemTile icon={Box} image="/favicon.svg" /></State>
    <State label="Image that fails"
      ><ItemTile icon={Globe} image="data:image/svg+xml,missing" /></State
    >
    <State label="Running"><ItemTile icon={Box} status={running} /></State>
    <State label="Restoring"
      ><ItemTile icon={Database} status={resourceStatus('restoring')} /></State
    >
    <State label="Failed"><ItemTile icon={Timer} status={resourceStatus('failed')} /></State>
    <State label="Large"><ItemTile icon={Layers} size="lg" /></State>
    <State label="Large image"><ItemTile icon={Box} image="/favicon.svg" size="lg" /></State>
    <State label="Large, with status"
      ><ItemTile icon={Layers} size="lg" status={resourceStatus('stopped')} /></State
    >
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <List>
        <ItemRow name="storefront" icon={Box} status={running} />
        <ItemRow name="checkout-api" icon={Box} status={running} />
      </List>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <List>
        <ItemRow name="storefront" icon={Globe} status={running} />
        <ItemRow name="checkout-api" icon={Layers} status={running} />
      </List>
    </div>
  {/snippet}
</ComponentDoc>
