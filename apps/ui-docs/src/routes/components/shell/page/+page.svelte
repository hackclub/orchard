<script lang="ts">
  import { Aura, Badge, Breadcrumbs, Button, Input, Page, ResourceHeader } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Stage from '../Stage.svelte';

  const props = [
    { name: 'title', type: 'string', description: 'The heading.' },
    { name: 'children', type: 'Snippet', description: 'What the page holds.' },
    { name: 'description', type: 'string', description: 'One line under the title.' },
    {
      name: 'width',
      type: "'narrow' | 'default' | 'wide'",
      default: 'default',
      description: 'How wide the column gets.'
    },
    { name: 'eyebrow', type: 'Snippet', description: 'Above the title, often breadcrumbs.' },
    { name: 'meta', type: 'Snippet', description: 'Facts under the description.' },
    { name: 'actions', type: 'Snippet', description: 'Buttons beside the title.' },
    { name: 'tools', type: 'Snippet', description: 'Search and filters.' },
    {
      name: 'aside',
      type: 'Snippet',
      description: 'A second column. It drops below on narrow screens.'
    },
    { name: 'footer', type: 'Snippet', description: 'A bar that stays at the bottom, for saving.' },
    { name: 'header', type: 'Snippet', description: 'Takes the place of the whole heading.' },
    {
      name: 'hero',
      type: 'Snippet',
      description: 'Full width art above. It carries its own title.'
    }
  ];
</script>

{#snippet rows()}
  <div class="grid grid-cols-2 gap-4">
    {#each ['web', 'api'] as name (name)}
      <div class="h-40 rounded-card border border-edge bg-surface p-4 text-body">{name}</div>
    {/each}
  </div>
{/snippet}

<ComponentDoc
  title="Page"
  {props}
  guide={['Give each page one title and one main button.', 'Stack two headings.']}
>
  <StateGrid columns={1}>
    <State label="Title, actions and tools" align="fill">
      <Stage width={960} height={420}
        ><Page title="Projects" description="Everything North Pier runs."
          >{#snippet actions()}<Button variant="primary">New project</Button
            >{/snippet}{#snippet tools()}<Input
              placeholder="north-pier"
              aria-label="Find a project"
            />{/snippet}{@render rows()}</Page
        ></Stage
      >
    </State>
    <State label="Eyebrow, facts and an aside" align="fill">
      <Stage width={960} height={460} tall={544}
        ><Page title="storefront"
          >{#snippet eyebrow()}<Breadcrumbs
              crumbs={[{ label: 'North Pier', href: '#pier' }, { label: 'storefront' }]}
              label="Page example"
            />{/snippet}{#snippet meta()}<Badge>v2.4.1</Badge><Badge>eu-west</Badge
            >{/snippet}{#snippet aside()}<div
              class="h-40 rounded-card border border-edge bg-surface p-4 text-body"
            >
              Last deployed 4 minutes ago
            </div>{/snippet}{@render rows()}</Page
        ></Stage
      >
    </State>
    <State label="Narrow, with a footer" align="fill">
      <Stage width={960} height={460}
        ><Page title="New project" width="narrow"
          >{#snippet footer()}<Button variant="primary">Create project</Button
            >{/snippet}{@render rows()}</Page
        ></Stage
      >
    </State>
    <State label="Own header" align="fill">
      <Stage width={960} height={360}
        ><Page title="storefront" width="wide"
          >{#snippet header()}<ResourceHeader title="storefront"
              >{#snippet facts()}shop.example.com{/snippet}</ResourceHeader
            >{/snippet}{@render rows()}</Page
        ></Stage
      >
    </State>
    <State label="Hero" align="fill">
      <Stage width={960} height={480}
        ><Page title="North Pier"
          >{#snippet hero()}<Aura name="North Pier" class="h-40" />{/snippet}{@render rows()}</Page
        ></Stage
      >
    </State>
    <State label="Long title" align="fill">
      <Stage width={960} height={420} tall={544}
        ><Page
          title="customer-invoices-export-with-timezones-production-eu-west-1"
          description="Sends every invoice from the last month to the finance team, in the time zone each customer picked."
          >{#snippet actions()}<Button>Edit</Button>{/snippet}{@render rows()}</Page
        ></Stage
      >
    </State>
  </StateGrid>

  {#snippet good()}<div class="grid gap-1">
      <p class="text-title-3">Projects</p>
      <p class="text-body text-muted">Everything North Pier runs.</p>
    </div>{/snippet}
  {#snippet bad()}<div class="grid gap-1">
      <p class="text-title-3">Projects</p>
      <p class="text-title-3">All projects</p>
    </div>{/snippet}
</ComponentDoc>
