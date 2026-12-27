<script lang="ts">
  import { CommandMenu } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { FileText, House, Plus, RotateCw, Users } from 'lucide-svelte';
  import { LONG } from '../samples';

  const groups = [
    {
      label: 'Go to',
      items: [
        { id: 'home', label: 'Home', icon: House, shortcut: ['G', 'H'] },
        { id: 'members', label: 'Members', icon: Users, hint: '12 people' }
      ]
    },
    {
      label: 'Do',
      items: [
        { id: 'new', label: 'New project', icon: Plus, shortcut: ['N'] },
        { id: 'restart', label: 'Restart storefront', icon: RotateCw }
      ]
    }
  ];
  const plain = [
    {
      label: 'Recent',
      items: [
        { id: 'a', label: 'Storefront' },
        { id: 'b', label: 'Receipts' }
      ]
    }
  ];
  const many = [
    {
      label: 'Documents',
      items: Array.from({ length: 30 }, (_, i) => ({
        id: `doc-${i}`,
        label: `Invoice ${i + 1}`,
        icon: FileText
      }))
    }
  ];
  const long = [
    { label: 'Images', items: [{ id: 'long', label: LONG, icon: FileText, hint: LONG }] }
  ];

  let last = $state('');
  let missing = $state('greenhouse');

  const props = [
    {
      name: 'groups',
      type: 'CommandGroup[]',
      description: 'A label and its items: id and label, with optional icon, hint and shortcut.'
    },
    { name: 'query', type: 'string', description: 'What is typed. Bindable.' },
    {
      name: 'placeholder',
      type: 'string',
      default: 'Search',
      description: 'What it searches. Also its name for screen readers.'
    },
    { name: 'onselect', type: '(id) => void', description: 'Called with the picked item.' },
    {
      name: 'onclose',
      type: '() => void',
      description: 'Called on Escape once the search is empty.'
    },
    { name: 'loading', type: 'boolean', default: 'false', description: 'No items yet.' },
    {
      name: 'empty',
      type: 'string',
      default: 'Nothing here yet',
      description: 'Shown with no items.'
    },
    { name: 'toggle', type: 'string[]', description: 'Keys that open it, shown at the bottom.' }
  ];

  const keys = [
    { keys: ['↑', '↓'], action: 'Moves between items' },
    { keys: ['Enter'], action: 'Picks the item' },
    { keys: ['Esc'], action: 'Clears the search, then closes' }
  ];
</script>

<ComponentDoc
  title="Command menu"
  {props}
  {keys}
  guide={['Name each item by what it does.', 'Add a hint that says the same again.']}
>
  <StateGrid columns={2}>
    <State label="Groups, hints and keys" align="fill">
      <CommandMenu
        {groups}
        placeholder="Search pages and actions"
        toggle={['⌘', 'K']}
        onselect={(id) => (last = id)}
      />
      <p class="mt-3 text-callout text-muted" role="status">
        {last ? `Picked ${last}` : 'Nothing picked'}
      </p>
    </State>
    <State label="Names only" align="fill">
      <CommandMenu groups={plain} placeholder="Search recent projects" />
    </State>
    <State label="Many" align="fill">
      <CommandMenu groups={many} placeholder="Search invoices" />
    </State>
    <State label="Loading" align="fill">
      <CommandMenu groups={[]} placeholder="Search images" loading />
    </State>
    <State label="Empty" align="fill">
      <CommandMenu groups={[]} placeholder="Search backups" empty="No backups yet" />
    </State>
    <State label="Nothing found" align="fill">
      <CommandMenu {groups} bind:query={missing} placeholder="Search templates" />
    </State>
    <State label="Long name" align="fill"
      ><div class="w-full min-w-0" data-allow-clip>
        <CommandMenu groups={long} placeholder="Search long names" />
      </div></State
    >
  </StateGrid>

  {#snippet good()}
    <CommandMenu groups={plain} placeholder="Search projects" />
  {/snippet}
  {#snippet bad()}
    <CommandMenu
      groups={[
        {
          label: 'Recent',
          items: [{ id: 'a', label: 'Open Storefront', hint: 'Opens the storefront' }]
        }
      ]}
      placeholder="Search projects"
    />
  {/snippet}
</ComponentDoc>
