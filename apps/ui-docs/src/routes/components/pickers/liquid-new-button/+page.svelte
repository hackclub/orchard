<script lang="ts">
  import type { Snippet } from 'svelte';
  import { LiquidNewButton } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG } from '../samples';
  import { items } from './items';

  const plain = items.slice(0, 2).map(({ id, label, icon }) => ({ id, label, icon }));
  const long = [{ ...items[0], label: LONG, description: LONG }, ...items.slice(1, 3)];

  let arrived = $state<typeof items>([]);
  let asked = false;

  function fetchItems() {
    if (asked) return;
    asked = true;
    setTimeout(() => (arrived = items), 1200);
  }

  const props = [
    {
      name: 'items',
      type: 'NewMenuItem[]',
      description: 'Each has an id, a label and an icon, with an optional description.'
    },
    { name: 'label', type: 'string', default: 'New', description: 'Text on the button.' },
    { name: 'onSelect', type: '(id) => void', description: 'Called with the picked item.' },
    {
      name: 'onIntent',
      type: '() => void',
      description: 'Called on hover, focus and open, to load the next page ahead.'
    },
    { name: 'loading', type: 'boolean', default: 'false', description: 'No items yet.' },
    {
      name: 'empty',
      type: 'string',
      default: 'Nothing to add',
      description: 'Shown with no items.'
    }
  ];

  const keys = [
    { keys: ['Enter', 'Space'], action: 'Opens the menu on the first item' },
    { keys: ['↑', '↓'], action: 'Opens the menu and moves between items' },
    { keys: ['Home', 'End'], action: 'Goes to the first or last item' },
    { keys: ['Esc'], action: 'Closes the menu and goes back to the button' }
  ];
</script>

{#snippet room(children: Snippet, height = 'min-h-64')}
  <div class="flex {height} items-start justify-end">{@render children()}</div>
{/snippet}

{#snippet described()}
  <LiquidNewButton {items} label="Create" />
{/snippet}

{#snippet names()}<LiquidNewButton items={plain} label="Add" />{/snippet}

{#snippet longer()}<LiquidNewButton items={long} label="Attach" />{/snippet}

{#snippet waiting()}<LiquidNewButton items={[]} label="Import" loading />{/snippet}

{#snippet arriving()}
  <LiquidNewButton items={arrived} label="Invite" loading={!arrived.length} onIntent={fetchItems} />
{/snippet}

{#snippet nothing()}
  <LiquidNewButton items={[]} label="Restore" empty="No backups yet" />
{/snippet}

<ComponentDoc
  title="Liquid new button"
  {props}
  {keys}
  guide={['Keep it to one per page, for making new things.', 'Name one thing when it makes many.']}
>
  <StateGrid>
    <State label="Descriptions" align="fill">
      {@render room(described)}
    </State>
    <State label="Names only" align="fill">
      {@render room(names)}
    </State>
    <State label="Long name" align="fill">
      {@render room(longer)}
    </State>
    <State label="Items arrive while open" align="fill">
      {@render room(arriving)}
    </State>
    <State label="Loading" align="fill">
      {@render room(waiting, 'min-h-24')}
    </State>
    <State label="Empty" align="fill">
      {@render room(nothing, 'min-h-24')}
    </State>
  </StateGrid>

  {#snippet good()}<LiquidNewButton {items} />{/snippet}
  {#snippet bad()}<LiquidNewButton {items} label="New project" />{/snippet}
</ComponentDoc>
