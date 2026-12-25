<script lang="ts">
  import { Database, SearchX } from 'lucide-svelte';
  import { Card, EmptyState } from '@orchardlabs/ui';
  import { ComponentDoc } from '$lib';

  const usage = `<script>
  import { Database } from 'lucide-svelte';
  import { EmptyState } from '@orchardlabs/ui';
${'</'}script>

<EmptyState title="No databases" description="Databases you create show up here.">
  {#snippet icon()}<Database size={24} />{/snippet}
  <a
    class="inline-flex h-9 items-center rounded-control border border-edge bg-surface px-3 text-callout text-fg hover:bg-hover"
    href="/databases/new">Create database</a
  >
</EmptyState>`;

  const props = [
    { name: 'title', type: 'string', description: 'What is missing, in a few words.' },
    { name: 'description', type: 'string', description: 'One quiet line on what fills it.' },
    { name: 'icon', type: 'Snippet', description: 'A plain icon above the title.' },
    { name: 'children', type: 'Snippet', description: 'The action that fills it.' }
  ];
</script>

<ComponentDoc
  title="Empty State"
  description="Holds the place of a list with nothing in it, and offers the first step."
  {usage}
  {props}
>
  <div class="grid gap-4 lg:grid-cols-2">
    <Card padding="none"
      ><div class="grid h-full content-center">
        <EmptyState title="No databases" description="Databases you create show up here.">
          {#snippet icon()}<Database size={24} />{/snippet}
          <a
            class="inline-flex h-9 items-center rounded-control border border-edge bg-surface px-3 text-callout text-fg hover:bg-hover"
            href="/components/content/card">Create database</a
          >
        </EmptyState>
      </div></Card
    >
    <Card padding="none"
      ><div class="grid h-full content-center">
        <EmptyState title="No matches" description="Try a shorter name.">
          {#snippet icon()}<SearchX size={24} />{/snippet}
        </EmptyState>
      </div></Card
    >
    <Card padding="none"
      ><div class="grid h-full content-center"><EmptyState title="No events yet" /></div></Card
    >
    <Card padding="none"
      ><div class="grid h-full content-center">
        <EmptyState
          title="No results for storefront-production-eu-west-1-with-a-name-nobody-shortened"
          description="Names match from the start."
        />
      </div></Card
    >
  </div>
</ComponentDoc>
