<script lang="ts">
  import {
    Button,
    CommandPalette,
    MenuItem,
    type CommandGroup,
    type PaletteAction,
    type PaletteItem
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import CornerCompare from '$lib/CornerCompare.svelte';
  import Panel from '$lib/Panel.svelte';
  import { CircleCheck, CircleX, House, Moon, Plus, Search, Settings, Users } from 'lucide-svelte';

  let main = $state(false);
  let results = $state(false);
  let none = $state(false);
  let noneQuery = $state('');
  let empty = $state(false);
  let loading = $state(false);
  let slash = $state(false);
  let failing = $state(false);
  let partial = $state(false);
  let retrying = $state(false);
  let loaded = $state(false);

  function retry() {
    retrying = true;
    setTimeout(() => {
      retrying = false;
      loaded = true;
    }, 900);
  }

  function openFailed(which: 'all' | 'some') {
    loaded = false;
    if (which === 'all') failing = true;
    else partial = true;
  }
  let plain = $state(false);
  let flush = $state(false);
  let everything = $state(false);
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

  const regions: CommandGroup[] = [
    {
      label: 'Regions',
      items: ['Amsterdam', 'Frankfurt', 'Singapore'].map((label) => ({ id: label, label }))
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
      href: '#',
      url: `https://${name}.example.com`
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
    {
      name: 'error',
      type: 'string',
      description: 'Says that something failed to load. What did load stays usable.'
    },
    {
      name: 'onretry',
      type: '() => void',
      description: 'Adds a Try again button beside the error.'
    },
    {
      name: 'limit',
      type: 'number | { apps, projects, actions }',
      default: '8',
      description: 'Most rows under one heading.'
    },
    {
      name: 'recentKey',
      type: 'string',
      description: 'Starts with what was opened last, kept in the browser under this name.'
    },
    {
      name: 'joinApps',
      type: 'boolean',
      default: 'false',
      description: 'Lists apps, databases and jobs under one heading.'
    },
    {
      name: 'answers',
      type: 'boolean',
      default: 'false',
      description: 'Works out sums like 12*4 and units like 5gb in mb.'
    },
    {
      name: 'flush',
      type: 'boolean',
      default: 'false',
      description: 'Drops the icon column from lists where no row has an icon.'
    },
    { name: 'placeholder', type: 'string', description: 'Hint in the search field.' }
  ];

  const keys = [
    { keys: ['↑', '↓'], action: 'Moves between results' },
    { keys: ['Enter'], action: 'Opens the result' },
    { keys: ['⌘', 'Enter'], action: 'Opens the site of an app that has one' },
    { keys: ['>'], action: 'Typed first, shows only actions' },
    { keys: ['#'], action: 'Typed first, shows only projects' },
    { keys: ['Esc'], action: 'Closes the palette' }
  ];
</script>

<ComponentDoc
  title="Command palette"
  {props}
  {keys}
  guide={['Name commands with a verb.', 'List bare nouns that hide the action.']}
>
  <StateGrid columns={2}>
    <State label="Compare corners">
      <CornerCompare token="--radius-palette" label="Palette corners" choices={[20, 24, 28]} />
    </State>
    <State label="Grouped results, opens with ⌘J or Ctrl J">
      <Button icon={Search} onclick={() => (main = true)}>Search</Button>
    </State>
    <State label="Long list scrolls">
      <Button onclick={() => (results = true)}>Browse everything</Button>
    </State>
    <State label="No matches">
      <Button
        onclick={() => {
          noneQuery = 'zebra';
          none = true;
        }}>Search for zebra</Button
      >
    </State>
    <State label="Empty">
      <Button onclick={() => (empty = true)}>Search a new project</Button>
    </State>
    <State label="Opens with the / key">
      <Button onclick={() => (slash = true)}>Find a project</Button>
    </State>
    <State label="Loading">
      <Button onclick={() => (loading = true)}>Open before it loads</Button>
    </State>
    <State label="Nothing loaded">
      <Button onclick={() => openFailed('all')}>Open after it fails</Button>
    </State>
    <State label="Some of it loaded">
      <Button onclick={() => openFailed('some')}>Open after part of it fails</Button>
    </State>
    <State label="Rows without icons">
      <Button onclick={() => (plain = true)}>Pick a region</Button>
    </State>
    <State label="Rows without icons, flush">
      <Button onclick={() => (flush = true)}>Pick a flush region</Button>
    </State>
    <State label="Recent, sums and units">
      <Button onclick={() => (everything = true)}>Search or do a sum</Button>
    </State>
  </StateGrid>
  <p class="text-callout text-muted" class:sr-only={!picked} role="status">{picked}</p>

  {#snippet good()}
    <Panel pad={false}>
      <div>
        <MenuItem icon={Plus}>Create project</MenuItem>
        <MenuItem icon={Moon}>Switch theme</MenuItem>
      </div>
    </Panel>
  {/snippet}
  {#snippet bad()}
    <Panel pad={false}>
      <div>
        <MenuItem icon={Plus}>Project</MenuItem>
        <MenuItem icon={Moon}>Theme</MenuItem>
      </div>
    </Panel>
  {/snippet}
</ComponentDoc>

<CommandPalette
  bind:open={main}
  shortcut="mod+j"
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
  bind:open={failing}
  shortcut={null}
  items={loaded ? items : []}
  loading={retrying}
  error={loaded ? undefined : "Couldn't load your apps."}
  onretry={retry}
  onSelect={(item) => (picked = `Chose ${item.label}`)}
/>
<CommandPalette
  bind:open={partial}
  shortcut={null}
  items={loaded ? items : items.slice(0, 3)}
  {actions}
  loading={retrying}
  error={loaded ? undefined : "Couldn't load everything."}
  onretry={retry}
  onSelect={(item) => (picked = `Chose ${item.label}`)}
/>
<CommandPalette
  bind:open={slash}
  shortcut="/"
  label="Find a project"
  placeholder="riverside"
  items={items.filter((item) => item.kind === 'project')}
  onSelect={(item) => (picked = `Chose ${item.label}`)}
/>
<CommandPalette
  bind:open={plain}
  shortcut={null}
  label="Pick a region"
  placeholder="Frankfurt"
  groups={regions}
  oncommand={(id) => (picked = `Chose ${id}`)}
/>
<CommandPalette
  bind:open={flush}
  shortcut={null}
  flush
  label="Pick a flush region"
  placeholder="Frankfurt"
  groups={regions}
  oncommand={(id) => (picked = `Chose ${id}`)}
/>
<CommandPalette
  bind:open={everything}
  shortcut={null}
  label="Search or do a sum"
  {items}
  {actions}
  limit={{ apps: 6, projects: 3, actions: 4 }}
  recentKey="ui-docs:palette-recent"
  joinApps
  answers
  onSelect={(item) => (picked = `Chose ${item.label}`)}
/>
