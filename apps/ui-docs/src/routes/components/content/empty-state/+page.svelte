<script lang="ts">
  import { Database, Search, SearchX } from 'lucide-svelte';
  import { Button, EmptyState, Input } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'title', type: 'string', description: 'What is missing, in a few words.' },
    { name: 'description', type: 'string', description: 'One quiet line on what fills it.' },
    { name: 'icon', type: 'Snippet', description: 'A plain icon above the title.' },
    { name: 'children', type: 'Snippet', description: 'The action that fills it.' }
  ];

  const databases = ['orders-primary', 'orders-replica', 'sessions'];
  let query = $state('checkout');
  const found = $derived(databases.filter((name) => name.includes(query.trim().toLowerCase())));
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
      <div class="grid w-full gap-4 self-start">
        <Input
          type="search"
          icon={Search}
          label="Search databases"
          placeholder="orders"
          class="w-full"
          bind:value={query}
        />
        {#if found.length}
          <ul class="text-body text-fg">
            {#each found as name (name)}
              <li class="flex h-10 items-center border-b border-edge">{name}</li>
            {/each}
          </ul>
        {:else}
          <EmptyState title="No matches for “{query.trim()}”" description="Try a shorter name.">
            {#snippet icon()}<SearchX size={24} />{/snippet}
            <Button onclick={() => (query = '')}>Clear search</Button>
          </EmptyState>
        {/if}
      </div>
    </State>
    <State label="Title only"><EmptyState title="No events yet" /></State>
    <State label="Long text">
      <EmptyState
        title="No deployments in storefront-production-eu-west-1-with-a-name-nobody-shortened"
        description="A deployment shows up here once its first build has finished and its health check passes."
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
