<script lang="ts">
  import { MenuItem, resourceStatus, ItemRow, List } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Box, Database, Layers, LayoutTemplate, RotateCw, Timer } from 'lucide-svelte';
  import { show } from '../../forms/pseudo';

  const props = [
    { name: 'name', type: 'string', description: 'Title of the row.' },
    { name: 'icon', type: 'IconComponent', description: 'Icon for this kind of thing.' },
    {
      name: 'status',
      type: 'StatusMeta',
      description: 'Dot on the tile. Its label shows too unless it is healthy or stopped.'
    },
    { name: 'href', type: 'string', description: 'Makes the row a link.' },
    {
      name: 'onclick',
      type: '(e: MouseEvent) => void',
      description: 'Makes the row a button, with text that can be selected.'
    },
    { name: 'image', type: 'string | null', description: 'Logo in place of the icon.' },
    {
      name: 'address',
      type: 'string',
      description: 'Where it answers. Kept longer than the detail when space runs out.'
    },
    { name: 'detail', type: 'string', description: 'Branch, version or schedule.' },
    {
      name: 'tags',
      type: '{ label, icon?, tooltip? }[]',
      default: '[]',
      description: 'What the item is part of.'
    },
    { name: 'meta', type: 'string | Snippet', description: 'Fact at the end, often a time.' },
    { name: 'actions', type: 'HoverAction[]', description: 'Passed to HoverActions.' },
    { name: 'menu', type: 'Snippet', description: 'Passed to HoverActions.' },
    { name: 'selected', type: 'boolean', default: 'false', description: 'Same as in ListRow.' },
    { name: 'flush', type: 'boolean', default: 'false', description: 'Same as in ListRow.' },
    { name: 'presence', type: 'boolean', default: 'false', description: 'Same as in ListRow.' }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves to the row, then to its actions' },
    { keys: ['Enter'], action: 'Opens the row' }
  ];

  const running = resourceStatus('running');
</script>

{#snippet menu()}
  <MenuItem>Rename</MenuItem>
  <MenuItem danger>Delete app</MenuItem>
{/snippet}

<ComponentDoc
  title="Item row"
  {props}
  {keys}
  guide={['Say what is wrong in the status.', 'Repeat a healthy state in the detail.']}
>
  <StateGrid columns={2}>
    <State label="Healthy" align="fill">
      <List>
        <ItemRow
          name="storefront"
          icon={Box}
          status={running}
          address="shop.example.com"
          detail="main"
          meta="4m ago"
          href="#storefront"
        />
      </List>
    </State>
    <State label="Hover" align="fill">
      <div {@attach show('hover', '.row')}>
        <List>
          <ItemRow
            name="storefront"
            icon={Box}
            status={running}
            address="shop.example.com"
            detail="main"
            meta="4m ago"
            href="#storefront"
            actions={[{ label: 'Redeploy', icon: RotateCw }]}
            {menu}
          />
        </List>
      </div>
    </State>
    <State label="Needs attention" align="fill">
      <List>
        <ItemRow
          name="nightly-report"
          icon={Timer}
          status={resourceStatus('failed')}
          detail="Every day at 02:00"
          href="#report"
        />
        <ItemRow
          name="orders-primary"
          icon={Database}
          status={resourceStatus('restoring')}
          detail="Postgres 17"
          href="#orders"
        />
        <ItemRow
          name="search"
          icon={Box}
          status={resourceStatus('unhealthy')}
          detail="2 of 3 replicas ready"
          href="#search"
        />
      </List>
    </State>
    <State label="Tags" align="fill">
      <List>
        <ItemRow
          name="grafana"
          icon={Box}
          status={running}
          tags={[{ label: 'monitoring', icon: Layers, tooltip: 'Part of the monitoring stack' }]}
          detail="3 containers"
          href="#grafana"
        />
        <ItemRow
          name="cms"
          icon={Box}
          image="/favicon.svg"
          status={running}
          tags={[{ label: 'Ghost', icon: LayoutTemplate, tooltip: 'Made from the Ghost template' }]}
          detail="ghost:5-alpine"
          href="#cms"
        />
      </List>
    </State>
    <State label="Long text" align="fill">
      <List>
        <ItemRow
          name="customer-invoices-export-with-timezones-production-eu-west-1"
          icon={Box}
          status={resourceStatus('crashing')}
          tags={[{ label: 'accounting-and-reconciliation', icon: Layers }]}
          address="customer-invoices-export.eu-west-1.apps.example.com"
          detail="feature/customer-invoices-export-with-timezones"
          meta="12 Mar"
          href="#export"
          {menu}
        />
      </List>
    </State>
    <State label="Name only" align="fill">
      <List>
        <ItemRow name="scratch" icon={Box} status={resourceStatus('stopped')} href="#scratch" />
      </List>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <List>
        <ItemRow
          name="checkout-api"
          icon={Box}
          status={resourceStatus('failed')}
          detail="Out of memory at 512 MB"
        />
      </List>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <List>
        <ItemRow
          name="checkout-api"
          icon={Box}
          status={running}
          detail="Status: running and healthy"
        />
      </List>
    </div>
  {/snippet}
</ComponentDoc>
