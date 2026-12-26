<script lang="ts">
  import { Database, SearchX } from 'lucide-svelte';
  import { Button, EmptyState } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'title', type: 'string', description: 'What is missing, in a few words.' },
    { name: 'description', type: 'string', description: 'One quiet line on what fills it.' },
    { name: 'icon', type: 'Snippet', description: 'A plain icon above the title.' },
    { name: 'children', type: 'Snippet', description: 'The action that fills it.' }
  ];
</script>

<ComponentDoc
  title="Empty state"
  description="Holds the place of a list with nothing in it, and offers the first step."
  {props}
  guide={['Offer the first step.', 'Explain the feature at length.']}
>
  <StateGrid columns={2}>
    <State label="With an action">
      <EmptyState title="No databases" description="Databases you create show up here.">
        {#snippet icon()}<Database size={24} />{/snippet}
        <Button href="/components/content/card">Create database</Button>
      </EmptyState>
    </State>
    <State label="Nothing found">
      <EmptyState title="No matches" description="Try a shorter name.">
        {#snippet icon()}<SearchX size={24} />{/snippet}
      </EmptyState>
    </State>
    <State label="Title only"><EmptyState title="No events yet" /></State>
    <State label="Long text">
      <EmptyState
        title="No results for storefront-production-eu-west-1-with-a-name-nobody-shortened"
        description="Names match from the start, so try the first few letters or clear the filter."
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <EmptyState title="No databases" description="Databases you create show up here.">
      <Button>Create database</Button>
    </EmptyState>
  {/snippet}
  {#snippet bad()}
    <EmptyState
      title="Nothing here yet"
      description="Databases let you store data for your apps. There are many kinds to choose from."
    />
  {/snippet}
</ComponentDoc>
