<script lang="ts">
  import {
    ConfirmDialog,
    MenuItem,
    resourceStatus,
    statusMeta,
    ItemCard,
    ItemGroup,
    ItemLine,
    ItemRow
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { ArrowRight, Box, Database, Plus, RotateCw, Sprout, Timer, Trash2 } from 'lucide-svelte';
  import { cover } from '../art';

  const props = [
    { name: 'name', type: 'string', description: 'Title of the group.' },
    { name: 'icon', type: 'IconComponent', description: 'Shown when there is no image.' },
    { name: 'image', type: 'string | null', description: 'Logo in place of the icon.' },
    {
      name: 'leading',
      type: 'Snippet',
      description: 'Your own mark in place of the icon and image, such as AppIcon.'
    },
    {
      name: 'background',
      type: 'string | null',
      description: 'Picture blurred behind the header. The text on it turns white.'
    },
    {
      name: 'details',
      type: 'string[]',
      default: '[]',
      description: 'Short facts under the name, like an owner and counts.'
    },
    { name: 'status', type: 'StatusMeta', description: 'Sums up everything inside.' },
    {
      name: 'actions',
      type: 'HoverAction[]',
      description: 'Shown when the header is hovered or focused.'
    },
    { name: 'menu', type: 'Snippet', description: 'Passed to HoverActions.' },
    {
      name: 'expanded',
      type: 'boolean',
      default: 'true',
      description: 'Can be bound. The items fly out of the icon and back.'
    },
    {
      name: 'layout',
      type: "'cards' | 'dense' | 'rows' | 'lines'",
      default: "'cards'",
      description:
        'Cards for ItemCard, rows for ItemRow, lines for ItemLine. Dense fits more cards.'
    },
    { name: 'size', type: "'md' | 'sm'", default: "'md'", description: 'Height of the header.' }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves to the header, its actions, then the items' },
    { keys: ['Enter', 'Space'], action: 'Opens or closes the group' }
  ];

  const items = [
    {
      name: 'storefront',
      icon: Box,
      status: resourceStatus('running'),
      detail: 'shop.example.com',
      meta: '4m ago',
      href: '#storefront'
    },
    {
      name: 'checkout-api',
      icon: Box,
      status: resourceStatus('crashing'),
      detail: 'api.shop.example.com',
      meta: '12m ago',
      href: '#checkout'
    },
    {
      name: 'orders-primary',
      icon: Database,
      status: resourceStatus('running'),
      detail: 'Postgres 17',
      meta: '2d ago',
      href: '#orders'
    },
    {
      name: 'nightly-report',
      icon: Timer,
      status: resourceStatus('succeeded'),
      detail: 'Every day at 02:00',
      meta: '9h ago',
      href: '#report'
    }
  ];
  const details = ['ines', '2 apps', '1 database', '1 job'];
  const actions = [
    { label: 'Create here', icon: Plus },
    { label: 'Open project', icon: ArrowRight, href: '#shop' }
  ];
  const quick = [{ label: 'Restart', icon: RotateCw }];
  let kept = $state({ cards: items.slice(0, 3), rows: items.slice(0, 3) });
  let asking = $state('');
  let confirming = $state(false);

  const removes = (onclick: () => void) => [{ label: 'Remove', icon: Trash2, onclick }];

  function ask(name: string) {
    asking = name;
    confirming = true;
  }
  const failing = statusMeta('error', '1 failing');
</script>

{#snippet menu()}<MenuItem>Rename</MenuItem>{/snippet}

<ComponentDoc
  title="Item group"
  truncates
  {props}
  {keys}
  guide={['Start with the groups people use most open.', 'Wrap a single item in a group.']}
>
  <StateGrid columns={1}>
    <State label="Cards" align="fill">
      <ItemGroup name="Corner Shop" icon={Sprout} {details} status={failing} {actions}>
        {#each items as item (item.name)}
          <ItemCard {...item} actions={quick} {menu} />
        {/each}
      </ItemGroup>
    </State>
    <State label="With a picture" align="fill">
      <ItemGroup
        name="Corner Shop"
        icon={Sprout}
        image="/favicon.svg"
        background={cover}
        {details}
        status={failing}
        {actions}
        layout="dense"
      >
        {#each items as item (item.name)}<ItemCard {...item} />{/each}
      </ItemGroup>
    </State>
    <State label="Rows" align="fill">
      <ItemGroup
        name="Corner Shop"
        icon={Sprout}
        {details}
        status={failing}
        {actions}
        layout="rows"
      >
        {#each items as item (item.name)}<ItemRow {...item} actions={quick} {menu} />{/each}
      </ItemGroup>
    </State>
    <State label="Lines, small" align="fill">
      <ItemGroup
        name="Corner Shop"
        icon={Sprout}
        {details}
        status={failing}
        {actions}
        layout="lines"
        size="sm"
      >
        {#each items as item (item.name)}<ItemLine {...item} />{/each}
      </ItemGroup>
    </State>
    <State label="Cards removed" align="fill">
      <ItemGroup name="Cards to clear" icon={Sprout}>
        {#each kept.cards as item (item.name)}
          <ItemCard {...item} href={undefined} actions={removes(() => ask(item.name))} />
        {/each}
      </ItemGroup>
    </State>
    <State label="Rows removed" align="fill">
      <ItemGroup name="Rows to clear" icon={Sprout} layout="rows">
        {#each kept.rows as item (item.name)}
          <ItemRow
            {...item}
            href={undefined}
            actions={removes(
              () => (kept.rows = kept.rows.filter(({ name }) => name !== item.name))
            )}
          />
        {/each}
      </ItemGroup>
    </State>
    <State label="Cards, small" align="fill">
      <ItemGroup name="Corner Shop" icon={Sprout} {details} status={failing} {actions} size="sm">
        {#each items.slice(0, 2) as item (item.name)}<ItemCard {...item} />{/each}
      </ItemGroup>
    </State>
    <State label="Empty" align="fill">
      <ItemGroup name="Corner Shop" icon={Sprout} details={['ines', 'Nothing yet']} {actions}>
        {#each [] as typeof items as item (item.name)}<ItemCard {...item} />{/each}
      </ItemGroup>
    </State>
    <State label="Closed" align="fill">
      <ItemGroup
        name="Corner Shop"
        icon={Sprout}
        {details}
        status={statusMeta('progress', 'Deploying', true)}
        expanded={false}
      >
        {#each items as item (item.name)}<ItemCard {...item} />{/each}
      </ItemGroup>
    </State>
    <State label="Long text" align="fill">
      <ItemGroup
        name="Accounting, invoicing and year-end reconciliation for the European subsidiaries"
        icon={Sprout}
        details={['theodora.papadimitriou-vandenberghe', '14 apps', '6 databases', '23 jobs']}
        status={failing}
        {actions}
        expanded={false}
      >
        <ItemCard {...items[0]} />
      </ItemGroup>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <ItemGroup name="Corner Shop" icon={Sprout} layout="lines" size="sm">
        {#each items.slice(0, 3) as item (item.name)}<ItemLine {...item} />{/each}
      </ItemGroup>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <ItemGroup name="Storefront" icon={Sprout} layout="lines" size="sm">
        <ItemLine {...items[0]} />
      </ItemGroup>
    </div>
  {/snippet}
</ComponentDoc>

<ConfirmDialog
  bind:open={confirming}
  title="Remove {asking}?"
  confirmLabel="Remove"
  onconfirm={() => (kept.cards = kept.cards.filter(({ name }) => name !== asking))}
/>
