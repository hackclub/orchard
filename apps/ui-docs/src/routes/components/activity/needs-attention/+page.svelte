<script lang="ts">
  import { Button, NeedsAttention } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Container } from 'lucide-svelte';
  import { LONG, attention } from '../demo';

  let count = $state(1);
  let arriving = $state<string[]>([]);

  function add() {
    count = (count % attention.length) + 1;
    arriving = [attention[count - 1].id];
  }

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
      description: 'Ids that flash because they were just added.'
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
        <div><Button size="sm" onclick={add}>Add a problem</Button></div>
        <NeedsAttention items={attention.slice(0, count)} {arriving} />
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
