<script lang="ts">
  import { Button, MenuItem, resourceStatus, ItemCard } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Box, Database, ExternalLink, FileText, RotateCw, Timer } from 'lucide-svelte';
  import { show } from '../../forms/pseudo';
  import Spark from '../Spark.svelte';

  const props = [
    { name: 'name', type: 'string', description: 'Title of the card.' },
    { name: 'icon', type: 'IconComponent', description: 'Icon for this kind of thing.' },
    {
      name: 'status',
      type: 'StatusMeta',
      description: 'Dot and label. When its kind changes, the card edge lights up and fades.'
    },
    { name: 'href', type: 'string', description: 'Makes the card a link.' },
    {
      name: 'onclick',
      type: '(e: MouseEvent) => void',
      description: 'Makes the card a button, or runs with the link.'
    },
    { name: 'image', type: 'string | null', description: 'Logo in place of the icon.' },
    { name: 'detail', type: 'string', description: 'Line under the name.' },
    { name: 'value', type: 'string', description: 'One live number, like 214 req/s.' },
    { name: 'chart', type: 'Snippet', description: 'Small line before the value, 56px wide.' },
    { name: 'meta', type: 'string | Snippet', description: 'Fact at the end, often a time.' },
    { name: 'actions', type: 'HoverAction[]', description: 'Passed to HoverActions.' },
    { name: 'menu', type: 'Snippet', description: 'Passed to HoverActions.' }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves to the card, then to its actions' },
    { keys: ['Enter'], action: 'Opens the card' }
  ];

  const actions = [
    { label: 'View logs', icon: FileText, href: '#logs' },
    { label: 'Redeploy', icon: RotateCw },
    { label: 'Visit site', icon: ExternalLink, href: '#visit' }
  ];
  const traffic = [120, 132, 128, 160, 190, 170, 204, 188, 232, 214];
  let failed = $state(false);
</script>

{#snippet menu()}
  <MenuItem>Rename</MenuItem>
  <MenuItem danger>Delete app</MenuItem>
{/snippet}
{#snippet chart()}<Spark values={traffic} />{/snippet}

<ComponentDoc
  title="Item card"
  {props}
  {keys}
  guide={['Show one number people check often.', 'Fill the detail with settings.']}
>
  <StateGrid columns={2}>
    <State label="Link with actions" align="fill">
      <ItemCard
        name="storefront"
        icon={Box}
        status={resourceStatus('running')}
        detail="shop.example.com"
        value="214 req/s"
        {chart}
        meta="4m ago"
        href="#storefront"
        {actions}
        {menu}
      />
    </State>
    <State label="Hover" align="fill">
      <div {@attach show('hover', '.card')}>
        <ItemCard
          name="storefront"
          icon={Box}
          status={resourceStatus('running')}
          detail="shop.example.com"
          value="214 req/s"
          {chart}
          meta="4m ago"
          href="#storefront"
          {actions}
          {menu}
        />
      </div>
    </State>
    <State label="Focus" align="fill">
      <div inert {@attach show('focus', '.hit')}>
        <ItemCard
          name="orders-primary"
          icon={Database}
          status={resourceStatus('restoring')}
          detail="Postgres 17"
          value="4.2 GB"
          href="#orders"
        />
      </div>
    </State>
    <State label="Image" align="fill">
      <ItemCard
        name="cms"
        icon={Box}
        image="/favicon.svg"
        status={resourceStatus('stopped')}
        detail="ghost:5-alpine"
        meta="3d ago"
        href="#cms"
      />
    </State>
    <State label="Status that changes" align="fill">
      <div class="grid gap-3">
        <ItemCard
          name="nightly-report"
          icon={Timer}
          status={resourceStatus(failed ? 'failed' : 'succeeded')}
          detail="Every day at 02:00"
          meta="9h ago"
          href="#report"
        />
        <div>
          <Button size="sm" onclick={() => (failed = !failed)}>Change status</Button>
        </div>
      </div>
    </State>
    <State label="Not clickable" align="fill">
      <ItemCard name="scratch" icon={Box} status={resourceStatus('pending')} />
    </State>
    <State label="Long text" align="fill">
      <ItemCard
        name="customer-invoices-export-with-timezones-production-eu-west-1"
        icon={Box}
        status={resourceStatus('unhealthy')}
        detail="customer-invoices-export.eu-west-1.apps.example.com"
        value="1,204 req/s"
        {chart}
        meta="12 Mar"
        href="#export"
        {actions}
        {menu}
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <ItemCard
        name="storefront"
        icon={Box}
        status={resourceStatus('running')}
        detail="shop.example.com"
        value="214 req/s"
      />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <ItemCard
        name="storefront"
        icon={Box}
        status={resourceStatus('running')}
        detail="Port 3000, 512 MB, 0.5 CPU, rolling updates, eu-west-1"
        value="3 replicas"
      />
    </div>
  {/snippet}
</ComponentDoc>
