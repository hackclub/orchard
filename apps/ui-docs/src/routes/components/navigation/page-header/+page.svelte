<script lang="ts">
  import { Badge, Button, PageHeader, type StatusMeta } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Box, CircleCheck, CircleX } from 'lucide-svelte';

  const live: StatusMeta = { kind: 'success', label: 'Live', icon: CircleCheck };
  const failed: StatusMeta = { kind: 'error', label: 'Build failed', icon: CircleX };

  let last = $state('none');

  const props = [
    { name: 'title', type: 'string', description: 'The page heading.' },
    { name: 'description', type: 'string', description: 'One quiet line under the title.' },
    {
      name: 'actions',
      type: 'Snippet',
      description: 'Controls on the right, or behind a menu button when there is no room.'
    },
    {
      name: 'collapse',
      type: "boolean | 'wrap'",
      default: 'true',
      description:
        "Turn off to keep the actions in the row at every width. 'wrap' moves them to their own row under the header when it is narrow, so every action stays in view."
    },
    {
      name: 'collapseLabel',
      type: 'string',
      default: "'Actions'",
      description: 'Names the menu button.'
    },
    {
      name: 'back',
      type: '{ label, href?, onclick? }',
      description: 'A link above the title.'
    },
    { name: 'icon', type: 'Snippet', description: 'Drawn before the title.' },
    { name: 'status', type: 'StatusMeta', description: 'A badge after the title.' },
    { name: 'badge', type: 'Snippet', description: 'Your own badge in its place.' },
    { name: 'mono', type: 'boolean', default: 'false', description: 'For identifiers.' },
    { name: 'meta', type: 'Snippet', description: 'A wrapping row of details.' }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves through the actions' },
    { keys: ['Enter', 'Space'], action: 'Presses the focused action' }
  ];
</script>

{#snippet actions()}
  {#each ['View logs', 'Settings', 'Deploy'] as name (name)}
    <Button variant={name === 'Deploy' ? 'primary' : 'secondary'} onclick={() => (last = name)}
      >{name}</Button
    >
  {/each}
{/snippet}

<ComponentDoc
  title="Page header"
  {props}
  guide={['Title the page with the thing it shows.', 'Greet people or name the feature.']}
  {keys}
>
  <StateGrid columns={1}>
    <State label="Title, one line and actions. Last pressed: {last}">
      <div class="w-full min-w-0" data-testid="actions">
        <PageHeader
          title="flavortown"
          description="Three services and two databases in us-east"
          {actions}
        />
      </div>
    </State>
    <State label="In a narrow column, with the actions behind a button">
      <div class="w-full max-w-80 min-w-0" data-testid="narrow">
        <PageHeader
          title="flavortown"
          description="Three services and two databases in us-east"
          {actions}
        />
      </div>
    </State>
    <State label="In a narrow column, with the actions wrapped under the header">
      <div class="w-full max-w-80 min-w-0" data-testid="wrapped">
        <PageHeader
          title="flavortown"
          description="Three services and two databases in us-east"
          collapse="wrap"
          {actions}
        />
      </div>
    </State>
    <State label="Back link, icon, status and details">
      <div class="w-full min-w-0">
        <PageHeader
          back={{ label: 'flavortown', href: '/components/navigation/page-header' }}
          title="shipwright"
          status={live}
          {actions}
        >
          {#snippet icon()}<Box size={20} />{/snippet}
          {#snippet meta()}
            <span>Deployed 4 min ago</span>
            <span aria-hidden="true">&middot;</span>
            <span>2 running</span>
            <span aria-hidden="true">&middot;</span>
            <span>us-east</span>
          {/snippet}
        </PageHeader>
      </div>
    </State>
    <State label="Identifier, your own badge and a back button">
      <div class="w-full min-w-0" data-testid="mono">
        <PageHeader
          back={{ label: 'Deployments', onclick: () => (last = 'Back') }}
          title="dpl_8f3a2c71"
          mono
          description="Built from main 4 minutes ago"
        >
          {#snippet badge()}<Badge>Preview</Badge>{/snippet}
        </PageHeader>
      </div>
    </State>
    <State label="Actions kept in the row">
      <div class="w-full min-w-0" data-testid="kept">
        <PageHeader title="flavortown" collapse={false} {actions} />
      </div>
    </State>
    <State label="Long title and line">
      <div class="w-full min-w-0">
        <PageHeader
          title="background-image-processing-worker-high-priority-us-east-production"
          status={failed}
          description="Resizes uploads, writes thumbnails to object storage, and reports each finished batch to the gallery service so that new pictures show up without a refresh"
          {actions}
        />
      </div>
    </State>
    <State label="Title only">
      <div class="w-full min-w-0"><PageHeader title="Usage" /></div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full"><PageHeader title="storefront" description="Live in us-east" /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <PageHeader title="Welcome to your project" description="Manage all of your settings here" />
    </div>
  {/snippet}
</ComponentDoc>
