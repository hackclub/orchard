<script lang="ts">
  import { Button, SpotlightSearch } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { things } from '../samples';

  const props = [
    {
      name: 'items',
      type: 'PaletteItem[]',
      description: 'Things to find, the same ones the command palette takes.'
    },
    { name: 'placeholder', type: 'string', description: 'Hint in the field.' },
    { name: 'shortcut', type: 'string', description: 'Key that jumps to it.' },
    { name: 'width', type: 'string', description: 'How wide the field is at rest.' },
    {
      name: 'onSelect',
      type: '(item) => void',
      description: 'Called with what someone picked. It follows the link without one.'
    }
  ];

  const keys = [
    { keys: ['/'], action: 'Jumps to the field' },
    { keys: ['↑', '↓'], action: 'Moves between results' },
    { keys: ['Enter'], action: 'Opens the result' },
    { keys: ['Esc'], action: 'Closes it' }
  ];

  let picked = $state('');
</script>

<ComponentDoc
  title="Spotlight search"
  {props}
  {keys}
  guide={['Put one at the top of a home page.', 'Put it beside a command palette button.']}
>
  <StateGrid columns={1}>
    <State label="Search a home page" align="fill">
      <div class="grid gap-3">
        <SpotlightSearch
          items={things}
          placeholder="Search apps"
          shortcut="/"
          onSelect={(item) => (picked = item.label)}
        />
        <p class="text-callout text-muted" role="status">{picked ? `Chose ${picked}` : ''}</p>
      </div>
    </State>
    <State label="Narrow" align="fill">
      <SpotlightSearch
        items={things}
        placeholder="North Pier"
        width="14rem"
        shortcut=""
        onSelect={(item) => (picked = item.label)}
      />
    </State>
    <State label="Nothing to find" align="fill">
      <SpotlightSearch items={[]} placeholder="Search apps" shortcut="" />
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <SpotlightSearch items={things} placeholder="Search apps" shortcut="" />
    </div>{/snippet}
  {#snippet bad()}<div class="flex w-full gap-2">
      <SpotlightSearch items={things} placeholder="Search apps" shortcut="" width="9rem" /><Button
        >Search</Button
      >
    </div>{/snippet}
</ComponentDoc>
