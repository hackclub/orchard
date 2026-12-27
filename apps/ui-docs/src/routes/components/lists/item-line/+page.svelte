<script lang="ts">
  import { resourceStatus, ItemLine } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Box, Database, Timer } from 'lucide-svelte';
  import { show } from '../../forms/pseudo';
  import Spark from '../Spark.svelte';

  const props = [
    { name: 'name', type: 'string', description: 'Kept in full for as long as it fits.' },
    { name: 'icon', type: 'IconComponent', description: 'Icon for this kind of thing.' },
    {
      name: 'status',
      type: 'StatusMeta',
      description: 'Dot. Its label shows too unless it is healthy or stopped.'
    },
    { name: 'href', type: 'string', description: 'Makes the line a link.' },
    {
      name: 'onclick',
      type: '(e: MouseEvent) => void',
      description: 'Makes the line a button, or runs with the link.'
    },
    { name: 'detail', type: 'string', description: 'First to shrink when space runs out.' },
    { name: 'value', type: 'string', description: 'One live number, like 214 req/s.' },
    { name: 'chart', type: 'Snippet', description: 'Small line before the value, 48px wide.' },
    { name: 'meta', type: 'string | Snippet', description: 'Fact at the end, often a time.' }
  ];

  const keys = [{ keys: ['Enter'], action: 'Opens the line' }];
  const running = resourceStatus('running');
</script>

{#snippet chart()}<Spark values={[12, 14, 13, 18, 22, 19, 25, 21, 28, 24]} height={12} />{/snippet}

<ComponentDoc
  title="Item line"
  {props}
  {keys}
  guide={['Stack lines for a long list people scan.', 'Mix lines and rows in one list.']}
>
  <StateGrid columns={1}>
    <State label="Several" align="fill">
      <div>
        <ItemLine
          name="storefront"
          icon={Box}
          status={running}
          detail="shop.example.com"
          value="214 req/s"
          {chart}
          meta="4m ago"
          href="#storefront"
        />
        <ItemLine
          name="checkout-api"
          icon={Box}
          status={resourceStatus('deploying')}
          detail="api.shop.example.com"
          value="88 req/s"
          {chart}
          meta="Now"
          href="#checkout"
        />
        <ItemLine
          name="orders-primary"
          icon={Database}
          status={running}
          detail="Postgres 17"
          value="4.2 GB"
          meta="1h ago"
          href="#orders"
        />
        <ItemLine
          name="nightly-report"
          icon={Timer}
          status={resourceStatus('failed')}
          detail="Every day at 02:00"
          meta="9h ago"
          href="#report"
        />
      </div>
    </State>
    <State label="Hover" align="fill">
      <div {@attach show('hover', '.line')}>
        <ItemLine
          name="storefront"
          icon={Box}
          status={running}
          detail="shop.example.com"
          href="#storefront"
        />
      </div>
    </State>
    <State label="Focus" align="fill">
      <div {@attach show('focus', '.line')}>
        <ItemLine
          name="storefront"
          icon={Box}
          status={running}
          detail="shop.example.com"
          href="#storefront"
        />
      </div>
    </State>
    <State label="Not clickable" align="fill">
      <ItemLine name="scratch" icon={Box} status={resourceStatus('stopped')} meta="3d ago" />
    </State>
    <State label="Long text" align="fill">
      <ItemLine
        name="customer-invoices-export-with-timezones-production-eu-west-1"
        icon={Box}
        status={resourceStatus('crashing')}
        detail="customer-invoices-export.eu-west-1.apps.example.com"
        value="1,204 req/s"
        {chart}
        meta="12 Mar"
        href="#export"
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <ItemLine name="storefront" icon={Box} status={running} meta="4m ago" />
      <ItemLine name="checkout-api" icon={Box} status={running} meta="1h ago" />
      <ItemLine name="orders-primary" icon={Database} status={running} meta="3h ago" />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <ItemLine name="storefront" icon={Box} status={running} meta="4m ago" />
      <div class="flex h-12 items-center gap-3 px-2">
        <Database size={20} class="text-muted" aria-hidden="true" />
        <span class="text-body font-medium text-fg">orders-primary</span>
      </div>
      <ItemLine name="checkout-api" icon={Box} status={running} meta="1h ago" />
    </div>
  {/snippet}
</ComponentDoc>
