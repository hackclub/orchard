<script lang="ts">
  import { Avatar, List, ListRow, Skeleton } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'children',
      type: 'Snippet',
      description: 'The real component with sample data. Its shape becomes the placeholder.'
    },
    { name: 'width', type: 'string', default: "'100%'", description: 'Any CSS width.' },
    { name: 'height', type: 'string', default: 'One text line', description: 'Any CSS height.' },
    { name: 'rounded', type: 'string', default: "'6px'", description: 'Any CSS radius.' },
    { name: 'class', type: 'string', description: 'Sets the height when height is left out.' }
  ];
</script>

{#snippet people()}
  <List label="Members">
    {#each ['Someone here', 'Another person'] as name (name)}
      <ListRow title={name} subtitle="someone@example.com">
        {#snippet leading()}<Avatar user={{ name }} size={32} alt="" />{/snippet}
      </ListRow>
    {/each}
  </List>
{/snippet}

<ComponentDoc
  title="Skeleton"
  {props}
  guide={['Fill the real component with sample data.', 'Fill the space with bars of one length.']}
>
  <div class="grid gap-6" data-allow-clip>
    <StateGrid>
      <State label="Line"><Skeleton /></State>
      <State label="Heading"><Skeleton width="60%" height="1.5rem" /></State>
      <State label="Round"><Skeleton width="2.5rem" height="2.5rem" rounded="50%" /></State>
    </StateGrid>
    <State label="From a list">
      <div class="w-full" aria-busy="true"><Skeleton>{@render people()}</Skeleton></div>
    </State>
  </div>

  {#snippet good()}
    <div class="w-full max-w-60"><Skeleton>{@render people()}</Skeleton></div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full max-w-60 gap-2">
      <Skeleton /><Skeleton /><Skeleton /><Skeleton />
    </div>
  {/snippet}
</ComponentDoc>
