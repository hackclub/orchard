<script lang="ts">
  import { Button, NeedsAttention } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Container } from 'lucide-svelte';
  import { LONG, attention } from '../demo';

  let count = $state(1);
  let reversed = $state(false);
  const live = $derived.by(() => {
    const items = attention.slice(0, count);
    return reversed ? items.reverse() : items;
  });

  const add = () => (count = Math.min(attention.length, count + 1));

  const props = [
    {
      name: 'items',
      type: 'AttentionItem[]',
      description: 'Each takes id, title, href, icon, and optional reason, image.'
    },
    {
      name: 'title',
      type: 'string',
      default: "'Needs attention'",
      description: 'Heading of the widget.'
    },
    {
      name: 'arriving',
      type: 'string[]',
      default: '[]',
      description:
        'Ids kept hidden until they leave this list, while something flies into their place.'
    }
  ];
</script>

<ComponentDoc
  title="Needs attention"
  truncates
  {props}
  guide={['Give the reason in a few words.', 'Keep the widget when nothing is wrong.']}
>
  <StateGrid columns={2}>
    <State label="One" align="fill"><NeedsAttention items={attention.slice(0, 1)} /></State>
    <State label="Several" align="fill"><NeedsAttention items={attention} /></State>
    <State label="Without a reason" align="fill">
      <NeedsAttention items={attention.map((item) => ({ ...item, reason: undefined }))} />
    </State>
    <State label="Long text" align="fill">
      <NeedsAttention
        items={[
          {
            id: 'long',
            title: LONG,
            reason: 'Ran out of memory 6 times in the last hour',
            href: '#',
            icon: Container
          },
          attention[1]
        ]}
      />
    </State>
    <State label="Live" align="fill">
      <div class="grid content-start gap-3">
        <div class="flex flex-wrap gap-2">
          <Button size="sm" disabled={count === attention.length} onclick={add}
            >Add a problem</Button
          >
          <Button size="sm" disabled={count < 2} onclick={() => (reversed = !reversed)}
            >Reverse the order</Button
          >
          <Button size="sm" disabled={count === 0} onclick={() => (count = 0)}>Clear all</Button>
        </div>
        <NeedsAttention items={live} />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full"><NeedsAttention items={attention.slice(0, 2)} /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <NeedsAttention items={[{ id: 'ok', title: 'Nothing to fix', href: '#', icon: Container }]} />
    </div>
  {/snippet}
</ComponentDoc>
