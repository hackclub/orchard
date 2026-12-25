<script lang="ts">
  import { PageHeader, type StatusMeta } from '@orchardlabs/ui';
  import { Box, CircleCheck, CircleX } from 'lucide-svelte';
  import { ComponentDoc, State } from '$lib';

  const live: StatusMeta = { kind: 'success', label: 'Live', icon: CircleCheck };
  const failed: StatusMeta = { kind: 'error', label: 'Build failed', icon: CircleX };

  let last = $state('none');

  const usage = `<script lang="ts">
  import { PageHeader } from '@orchardlabs/ui';
<${'/script'}>

<PageHeader title="flavortown" description="Three services and two databases in us-east">
  {#snippet actions()}
    <button type="button">Settings</button>
    <button type="button">Deploy</button>
  {/snippet}
</PageHeader>`;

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
      type: 'boolean',
      default: 'true',
      description: 'Turn off to keep the actions in the row at every width.'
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
</script>

{#snippet actions()}
  {#each ['View logs', 'Settings', 'Deploy'] as name (name)}
    <button
      type="button"
      class={[
        'h-9 rounded-control border px-3 text-left text-callout whitespace-nowrap',
        name === 'Deploy'
          ? 'border-transparent bg-[var(--accent-solid)] text-[var(--on-solid)] hover:bg-[var(--accent-solid-hover)]'
          : 'border-edge bg-surface hover:bg-hover'
      ]}
      onclick={() => (last = name)}
    >
      {name}
    </button>
  {/each}
{/snippet}

<ComponentDoc
  title="Page header"
  description="Names the page and holds what you can do there."
  {usage}
  {props}
>
  <div class="grid gap-6">
    <State label="Title, one line and actions. Last pressed: {last}">
      <div class="w-0 min-w-0 flex-1" data-testid="actions">
        <PageHeader
          title="flavortown"
          description="Three services and two databases in us-east"
          {actions}
        />
      </div>
    </State>
    <State label="In a narrow column, with the actions behind a button">
      <div
        class="w-full max-w-80 min-w-0 rounded-card border border-edge bg-surface p-4"
        data-testid="narrow"
      >
        <PageHeader
          title="flavortown"
          description="Three services and two databases in us-east"
          {actions}
        />
      </div>
    </State>
    <State label="Back link, icon, status and details">
      <div class="w-0 min-w-0 flex-1">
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
    <State label="Long title and line">
      <div class="w-0 min-w-0 flex-1">
        <PageHeader
          title="background-image-processing-worker-high-priority-us-east-production"
          status={failed}
          description="Resizes uploads, writes thumbnails to object storage, and reports each finished batch to the gallery service so that new pictures show up without a refresh"
          {actions}
        />
      </div>
    </State>
    <State label="Title only">
      <div class="w-0 min-w-0 flex-1"><PageHeader title="Usage" /></div>
    </State>
  </div>
</ComponentDoc>
