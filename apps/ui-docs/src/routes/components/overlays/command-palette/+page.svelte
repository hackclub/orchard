<script lang="ts">
  import {
    CommandPalette,
    type CommandGroup,
    type PaletteAction,
    type PaletteItem
  } from '@orchardlabs/ui';
  import { CircleCheck, CircleX, House, Moon, Plus, Search, Settings, Users } from 'lucide-svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import DemoButton from '../DemoButton.svelte';

  let main = $state(false);
  let results = $state(false);
  let none = $state(false);
  let noneQuery = $state('');
  let empty = $state(false);
  let loading = $state(false);
  let picked = $state('');

  const live = { icon: CircleCheck, label: 'Live', kind: 'success' as const };
  const failed = { icon: CircleX, label: 'Failed', kind: 'error' as const };

  const groups: CommandGroup[] = [
    {
      label: 'Go to',
      items: [
        { id: 'home', label: 'Home', icon: House, shortcut: ['g', 'h'] },
        { id: 'members', label: 'Members', icon: Users, shortcut: ['g', 'm'] },
        { id: 'settings', label: 'Settings', icon: Settings, shortcut: ['⌘,'] }
      ]
    }
  ];

  const names = [
    'web',
    'api',
    'worker',
    'billing',
    'docs',
    'webhook-relay',
    'image-resizer',
    'search-indexer',
    'nightly-reports-for-the-finance-team-and-everyone-else'
  ];

  const items: PaletteItem[] = [
    ...names.map((name, i) => ({
      id: `app-${name}`,
      label: name,
      sublabel: i % 2 ? 'riverside' : 'north-pier',
      kind: 'deployment' as const,
      status: i === 3 ? failed : live,
      href: '#'
    })),
    { id: 'riverside', label: 'riverside', kind: 'project', href: '#' },
    { id: 'north-pier', label: 'north-pier', kind: 'project', href: '#' },
    { id: 'orders', label: 'orders', sublabel: 'Postgres', kind: 'database', href: '#' },
    { id: 'cleanup', label: 'cleanup', sublabel: 'Every night', kind: 'job', href: '#' }
  ];

  const actions: PaletteAction[] = [
    {
      id: 'new',
      label: 'New deployment',
      icon: Plus,
      keywords: ['create', 'add'],
      run: () => (picked = 'New deployment')
    },
    {
      id: 'theme',
      label: 'Switch theme',
      icon: Moon,
      keywords: ['dark', 'light'],
      shortcut: '⇧⌘L',
      run: () => (picked = 'Switch theme')
    }
  ];

  const usage = `<script lang="ts">
  import { CommandPalette } from '@orchardlabs/ui';
  import { goto } from '$app/navigation';

  let open = $state(false);
</${'script'}>

<button type="button" onclick={() => (open = true)}>Search</button>

<CommandPalette
  bind:open
  shortcut="mod+k"
  {items}
  {actions}
  onSelect={(item) => goto(item.href)}
/>`;

  const props = [
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Whether it is open. Bindable.'
    },
    {
      name: 'shortcut',
      type: 'string | null',
      default: 'mod+k',
      description: 'Keys that open and close it anywhere. mod is ⌘ on a Mac, Ctrl elsewhere.'
    },
    { name: 'query', type: 'string', description: 'What is typed. Bindable.' },
    { name: 'items', type: 'PaletteItem[]', description: 'Things to open, grouped by kind.' },
    { name: 'actions', type: 'PaletteAction[]', description: 'Things to run.' },
    {
      name: 'groups',
      type: 'CommandGroup[]',
      description: 'Your own headed lists. onselect gets the id.'
    },
    { name: 'onSelect', type: '(item) => void', description: 'Called with the chosen item.' },
    { name: 'onselect', type: '(id) => void', description: 'Called with the chosen command.' },
    {
      name: 'loading',
      type: 'boolean',
      default: 'false',
      description: 'Placeholder rows until there is something to show.'
    },
    { name: 'limit', type: 'number', default: '8', description: 'Most rows under one heading.' },
    { name: 'placeholder', type: 'string', description: 'Hint in the search field.' }
  ];
</script>

<ComponentDoc
  title="Command palette"
  description="Search and run anything from the keyboard. Type > for commands or # for projects."
  {usage}
  {props}
>
  <StateGrid>
    <State label="Grouped results, opens with ⌘K or Ctrl K">
      <DemoButton onclick={() => (main = true)}><Search size={16} /> Search</DemoButton>
    </State>
    <State label="Long list scrolls">
      <DemoButton onclick={() => (results = true)}>Open long list</DemoButton>
    </State>
    <State label="No matches">
      <DemoButton
        onclick={() => {
          noneQuery = 'zebra';
          none = true;
        }}>Open no matches</DemoButton
      >
    </State>
    <State label="Empty">
      <DemoButton onclick={() => (empty = true)}>Open empty</DemoButton>
    </State>
    <State label="Loading">
      <DemoButton onclick={() => (loading = true)}>Open loading</DemoButton>
    </State>
  </StateGrid>
  <p class="mt-4 min-h-5 text-callout text-muted" role="status">
    {picked ? `Chose ${picked}` : ''}
  </p>
</ComponentDoc>

<CommandPalette
  bind:open={main}
  {groups}
  items={items.slice(0, 4)}
  {actions}
  onSelect={(item) => (picked = item.label)}
  onselect={(id) => (picked = id)}
/>
<CommandPalette
  bind:open={results}
  shortcut={null}
  {groups}
  {items}
  {actions}
  limit={20}
  onSelect={(item) => (picked = item.label)}
  onselect={(id) => (picked = id)}
/>
<CommandPalette
  bind:open={none}
  bind:query={noneQuery}
  shortcut={null}
  {items}
  {actions}
  onSelect={(item) => (picked = item.label)}
/>
<CommandPalette bind:open={empty} shortcut={null} />
<CommandPalette bind:open={loading} shortcut={null} loading />
