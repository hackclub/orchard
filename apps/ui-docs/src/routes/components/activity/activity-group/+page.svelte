<script lang="ts">
  import { ActivityGroup, ActivityRow, Button, StatusDot } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Check, CircleX } from 'lucide-svelte';

  const live = { kind: 'success', label: 'Live', icon: Check } as const;
  const failed = { kind: 'error', label: 'Failed', icon: CircleX } as const;

  const START = [
    { id: 3, title: 'Add gift cards to checkout', meta: 'main, a1b2c3d', time: '4m ago', ok: true },
    { id: 2, title: 'Retry failed webhooks', meta: 'retry, d4e5f6a', time: '2h ago', ok: false },
    { id: 1, title: 'Fix the install steps', meta: 'main, 1f2e3d4', time: '5h ago', ok: true }
  ];
  let rows = $state(START);

  function add() {
    const id = rows[0].id + 1;
    rows = [
      { id, title: `Release ${id}`, meta: 'main, 9a8b7c6', time: 'just now', ok: true },
      ...rows
    ].slice(0, 4);
  }

  const props = [
    { name: 'label', type: 'string', description: 'Heading above the rows, and the list name.' },
    { name: 'class', type: 'string', description: 'Extra classes on the group.' },
    { name: 'children', type: 'Snippet', description: 'The activity rows.' }
  ];
</script>

{#snippet list(items: typeof START)}
  {#each items as row (row.id)}
    <ActivityRow title={row.title} meta={row.meta} time={row.time}>
      {#snippet tile()}<StatusDot meta={row.ok ? live : failed} />{/snippet}
    </ActivityRow>
  {/each}
{/snippet}

<ComponentDoc
  title="Activity group"
  truncates
  {props}
  guide={['Group rows by day.', 'Label a group with a single row.']}
>
  <StateGrid columns={2}>
    <State label="With a label" align="fill">
      <ActivityGroup label="Today">{@render list(START)}</ActivityGroup>
    </State>
    <State label="Without a label" align="fill">
      <ActivityGroup>{@render list(START)}</ActivityGroup>
    </State>
    <State label="Two groups" align="fill">
      <div class="grid gap-4">
        <ActivityGroup label="Today">{@render list(START.slice(0, 2))}</ActivityGroup>
        <ActivityGroup label="Yesterday">{@render list(START.slice(2))}</ActivityGroup>
      </div>
    </State>
    <State label="Live" align="fill">
      <div class="grid content-start gap-3">
        <div class="flex gap-2">
          <Button size="sm" onclick={add}>Add a release</Button>
          <Button size="sm" disabled={rows.length === 1} onclick={() => (rows = rows.slice(1))}
            >Remove the newest</Button
          >
        </div>
        <ActivityGroup label="Releases">{@render list(rows)}</ActivityGroup>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <ActivityGroup label="Today">{@render list(START.slice(0, 2))}</ActivityGroup>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full gap-3">
      <ActivityGroup label="4 minutes ago">{@render list(START.slice(0, 1))}</ActivityGroup>
      <ActivityGroup label="5 hours ago">{@render list(START.slice(2))}</ActivityGroup>
    </div>
  {/snippet}
</ComponentDoc>
