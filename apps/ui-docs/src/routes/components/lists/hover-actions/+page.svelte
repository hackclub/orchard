<script lang="ts">
  import { Card, MenuItem, HoverActions, ItemCard, List, ListRow } from '@orchardlabs/ui';
  import { resourceStatus } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import {
    Box,
    Copy,
    Download,
    ExternalLink,
    FileText,
    Pencil,
    RotateCw,
    Trash2
  } from 'lucide-svelte';

  const props = [
    {
      name: 'actions',
      type: 'HoverAction[]',
      default: '[]',
      description:
        'Each has a label, an icon, and an onclick or href. From the fourth on they go in the menu.'
    },
    {
      name: 'menu',
      type: 'Snippet',
      description: 'Menu items behind the last button. On touch screens the actions join them.'
    },
    {
      name: 'layout',
      type: "'corner' | 'inline'",
      default: "'corner'",
      description: 'Corner fans out from the top right of a card. Inline sits in a row.'
    },
    {
      name: 'pinned',
      type: 'boolean',
      default: 'false',
      description: 'Stays in view without a hover.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'Actions'",
      description: 'Names the group and its menu. Put the item in it: Actions for storefront.'
    },
    {
      name: 'menuLabel',
      type: 'string',
      default: "'More actions'",
      description: 'Tooltip of the menu button.'
    },
    {
      name: '--hover-actions-top, --hover-actions-right',
      type: 'length',
      default: '0.75rem',
      description: 'Where the corner layout starts.'
    },
    {
      name: 'data-hover-host',
      type: 'attribute',
      description:
        'The parent element shows the actions on hover and focus. Set this on an outer element to use that one instead.'
    }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Shows the actions, then moves through them from left to right' },
    { keys: ['Enter', 'Space'], action: 'Presses an action or opens the menu' },
    { keys: ['Escape'], action: 'Closes the menu and returns to its button' }
  ];

  const visit = { label: 'Visit site', icon: ExternalLink, href: '#visit' };
  const redeploy = { label: 'Redeploy', icon: RotateCw };
  const logs = { label: 'View logs', icon: FileText };
  const many = [
    logs,
    redeploy,
    visit,
    { label: 'Copy image name', icon: Copy },
    { label: 'Download logs', icon: Download }
  ];
</script>

{#snippet menu()}
  <MenuItem icon={Pencil}>Rename</MenuItem>
  <MenuItem icon={Trash2} danger>Delete app</MenuItem>
{/snippet}

{#snippet host(name: string)}
  <Card>
    <p class="text-headline text-fg">{name}</p>
    <p class="mt-1 text-callout text-muted">Deployed 4 minutes ago</p>
  </Card>
{/snippet}

<ComponentDoc
  title="Hover actions"
  {props}
  {keys}
  guide={[
    'Offer what people do most, and put the rest in the menu.',
    'Repeat every action on every card.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Hover or focus" align="fill">
      <div class="relative">
        {@render host('storefront')}
        <HoverActions actions={[logs, redeploy, visit]} {menu} label="Actions for storefront" />
      </div>
    </State>
    <State label="Pinned" align="fill">
      <div class="relative">
        {@render host('storefront')}
        <HoverActions
          actions={[logs, redeploy, visit]}
          {menu}
          label="Actions for storefront"
          pinned
        />
      </div>
    </State>
    <State label="Without a menu" align="fill">
      <div class="relative">
        {@render host('press-kit')}
        <HoverActions actions={[redeploy, visit]} label="Actions for press-kit" pinned />
      </div>
    </State>
    <State label="Only a menu" align="fill">
      <div class="relative">
        {@render host('image-resizer')}
        <HoverActions {menu} label="Actions for image-resizer" pinned />
      </div>
    </State>
    <State label="More than three" align="fill">
      <div class="relative">
        {@render host('nightly-sync')}
        <HoverActions actions={many} label="Actions for nightly-sync" pinned />
      </div>
    </State>
    <State label="Disabled action" align="fill">
      <div class="relative">
        {@render host('old-landing')}
        <HoverActions
          actions={[{ ...redeploy, disabled: true }, visit]}
          {menu}
          label="Actions for old-landing"
          pinned
        />
      </div>
    </State>
    <State label="On an item card" align="fill">
      <ItemCard
        name="customer-invoices-export-with-timezones"
        icon={Box}
        status={resourceStatus('running')}
        detail="invoices.example.com"
        meta="4m ago"
        href="#invoices"
        actions={[logs, redeploy, visit]}
        {menu}
      />
    </State>
    <State label="Inline, in a row" align="fill">
      <List label="Releases">
        {#each ['v2.14.0', 'v2.13.2'] as name, i (name)}
          <ListRow title={name} trailing={i ? '3d ago' : '4m ago'} href="#{name}" pinned={i === 0}>
            {#snippet actions()}
              <HoverActions
                actions={[logs, redeploy]}
                {menu}
                layout="inline"
                label="Actions for {name}"
              />
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="relative w-full max-w-xs">
      {@render host('storefront')}
      <HoverActions actions={[redeploy, visit]} {menu} pinned />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="relative w-full max-w-xs">
      {@render host('storefront')}
      <HoverActions actions={many} {menu} pinned />
    </div>
  {/snippet}
</ComponentDoc>
