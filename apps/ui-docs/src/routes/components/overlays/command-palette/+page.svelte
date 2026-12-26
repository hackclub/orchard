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
  let slash = $state(false);
  let created = $state(0);
  let picked = $state('');

  const live = { icon: CircleCheck, label: 'Live', kind: 'success' as const };
  const failed = { icon: CircleX, label: 'Failed', kind: 'error' as const };

  const groups: CommandGroup[] = [
    {
      label: 'Go to',
      items: [
        { id: 'home', label: 'Home', icon: House, shortcut: ['g', 'h'] },
        { id: 'members', label: 'Members', icon: Users, shortcut: ['g', 'm'] },
        { id: 'settings', label: 'Settings', icon: Settings, shortcut: ['mod+,'] }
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
      run: () => {
        created += 1;
        picked = created === 1 ? 'Created a deployment' : `Created ${created} deployments`;
      }
    },
    {
      id: 'theme',
      label: 'Switch theme',
      icon: Moon,
      keywords: ['dark', 'light'],
      shortcut: 'mod+shift+l',
      run: () => (picked = 'Chose Switch theme')
    }
  ];

  const usage = `<script lang="ts">
  import { CommandPalette, type PaletteAction, type PaletteItem } from '@orchardlabs/ui';
  import { Plus } from 'lucide-svelte';
  import { goto } from '$app/navigation';

  let open = $state(false);

  const items: PaletteItem[] = [
    { id: 'web', label: 'web', kind: 'deployment', href: '/deployments/web' },
    { id: 'orders', label: 'orders', kind: 'database', href: '/databases/orders' }
  ];
  const actions: PaletteAction[] = [
    { id: 'new', label: 'New deployment', icon: Plus, run: () => goto('/deployments/new') }
  ];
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
      description: 'Keys that open and close it. mod is ⌘ on a Mac, Ctrl elsewhere. null for none.'
    },
    { name: 'query', type: 'string', description: 'What is typed. Bindable.' },
    { name: 'items', type: 'PaletteItem[]', description: 'Things to open, grouped by kind.' },
    { name: 'actions', type: 'PaletteAction[]', description: 'Things to run.' },
    {
      name: 'groups',
      type: 'CommandGroup[]',
      description: 'Your own headed lists. oncommand gets the id.'
    },
    { name: 'onSelect', type: '(item) => void', description: 'Called with a row from items.' },
    {
      name: 'oncommand',
      type: '(id) => void',
      description: 'Called with the id of a row from groups.'
    },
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
      <DemoButton onclick={() => (results = true)}>Browse everything</DemoButton>
    </State>
    <State label="No matches">
      <DemoButton
        onclick={() => {
          noneQuery = 'zebra';
          none = true;
        }}>Search for zebra</DemoButton
      >
    </State>
    <State label="Empty">
      <DemoButton onclick={() => (empty = true)}>Search a new project</DemoButton>
    </State>
    <State label="Opens with the / key">
      <DemoButton onclick={() => (slash = true)}>Find a project</DemoButton>
    </State>
    <State label="Loading">
      <DemoButton onclick={() => (loading = true)}>Open before it loads</DemoButton>
    </State>
  </StateGrid>
  <p class="text-callout text-muted" class:mt-4={picked} role="status">{picked}</p>
</ComponentDoc>

<CommandPalette
  bind:open={main}
  {groups}
  items={items.slice(0, 4)}
  {actions}
  onSelect={(item) => (picked = `Chose ${item.label}`)}
  oncommand={(id) => (picked = `Chose ${id}`)}
/>
<CommandPalette
  bind:open={results}
  shortcut={null}
  {groups}
  {items}
  {actions}
  limit={20}
  onSelect={(item) => (picked = `Chose ${item.label}`)}
  oncommand={(id) => (picked = `Chose ${id}`)}
/>
<CommandPalette
  bind:open={none}
  bind:query={noneQuery}
  shortcut={null}
  {items}
  {actions}
  onSelect={(item) => (picked = `Chose ${item.label}`)}
/>
<CommandPalette bind:open={empty} shortcut={null} />
<CommandPalette bind:open={loading} shortcut={null} loading />
<CommandPalette
  bind:open={slash}
  shortcut="/"
  label="Find a project"
  placeholder="Find a project"
  items={items.filter((item) => item.kind === 'project')}
  onSelect={(item) => (picked = `Chose ${item.label}`)}
/>
