<script lang="ts">
  import { Menu, MenuHeader, MenuItem, MenuLabel, MenuSeparator } from '@orchardlabs/ui';
  import {
    ArrowUpDown,
    ChevronDown,
    Copy,
    Ellipsis,
    ExternalLink,
    Pencil,
    RotateCcw,
    Trash2
  } from 'lucide-svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import DemoButton from '../DemoButton.svelte';

  const regions = [
    'Amsterdam',
    'Bangalore',
    'Cape Town',
    'Dublin',
    'Frankfurt',
    'Hong Kong',
    'Johannesburg',
    'London',
    'Mumbai',
    'New York',
    'Oregon',
    'Paris',
    'San Francisco',
    'Sao Paulo',
    'Singapore',
    'Stockholm',
    'Sydney',
    'Tokyo',
    'Toronto',
    'Warsaw'
  ];

  let sort = $state('newest');
  let region = $state('Frankfurt');
  let logs = $state(true);
  let metrics = $state(false);

  const usage = `<script lang="ts">
  import { Menu, MenuItem, MenuSeparator } from '@orchardlabs/ui';
  import { Pencil, Trash2 } from 'lucide-svelte';
</${'script'}>

<Menu label="Deployment actions">
  {#snippet trigger(props)}
    <button type="button" {...props}>Actions</button>
  {/snippet}
  <MenuItem icon={Pencil} shortcut="mod+e" onclick={edit}>Edit</MenuItem>
  <MenuSeparator />
  <MenuItem icon={Trash2} danger onclick={remove}>Delete</MenuItem>
</Menu>`;

  const props = [
    {
      name: 'trigger',
      type: 'Snippet<[props, open]>',
      description: 'The button that opens it. Spread props on it and give it a label.'
    },
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Whether it is open. Bindable.'
    },
    {
      name: 'label',
      type: 'string',
      description: 'Name read out for the menu. The trigger names it when left out.'
    },
    {
      name: 'placement',
      type: 'Placement',
      default: 'bottom-end',
      description: 'Preferred side and alignment. It flips when there is no room.'
    },
    { name: 'size', type: "'md' | 'lg'", default: 'md', description: 'Row height and padding.' },
    { name: 'sameWidth', type: 'boolean', default: 'false', description: 'Match the trigger.' },
    { name: 'width', type: 'number', description: 'Fixed width in pixels.' },
    { name: 'MenuItem onclick', type: '(event) => void', description: 'Called when it is picked.' },
    { name: 'MenuItem href', type: 'string', description: 'Makes the row a link.' },
    { name: 'MenuItem icon', type: 'IconComponent', description: 'Drawn before the text.' },
    { name: 'MenuItem description', type: 'string', description: 'A smaller line under the text.' },
    {
      name: 'MenuItem shortcut',
      type: 'string',
      description:
        'Keys shown at the end of the row. mod is ⌘ on a Mac, Ctrl elsewhere. The app still binds them.'
    },
    {
      name: 'MenuItem checked',
      type: 'boolean',
      description: 'Makes the row a choice with a check mark.'
    },
    {
      name: 'MenuItem keepOpen',
      type: 'boolean',
      default: 'false',
      description: 'Leave the menu open after a click.'
    },
    {
      name: 'MenuItem danger',
      type: 'boolean',
      default: 'false',
      description: 'Colours a destructive row.'
    },
    {
      name: 'MenuItem disabled',
      type: 'boolean',
      default: 'false',
      description: 'Turns the row off.'
    },
    {
      name: 'MenuLabel children',
      type: 'Snippet',
      description: 'A heading for the rows below it.'
    },
    {
      name: 'MenuHeader title, subtitle',
      type: 'string',
      description: 'Who or what the menu is about, at the top.'
    }
  ];
</script>

<ComponentDoc
  title="Menu"
  description="A short list of actions or choices that opens from a button."
  {usage}
  {props}
>
  <StateGrid>
    <State label="Actions with icons and shortcuts">
      <Menu label="Deployment actions" placement="bottom-start">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs}>Actions <ChevronDown size={14} /></DemoButton>
        {/snippet}
        <MenuItem icon={Pencil} shortcut="mod+e">Edit</MenuItem>
        <MenuItem icon={Copy} shortcut="mod+d">Duplicate</MenuItem>
        <MenuItem icon={RotateCcw} shortcut="mod+shift+r">Restart</MenuItem>
        <MenuItem icon={ExternalLink} disabled>Open site</MenuItem>
        <MenuSeparator />
        <MenuItem icon={Trash2} danger>Delete</MenuItem>
      </Menu>
    </State>

    <State label="Icon trigger">
      <Menu label="More actions" placement="bottom-start">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs} aria-label="More actions" title="More actions">
            <Ellipsis size={16} />
          </DemoButton>
        {/snippet}
        <MenuItem icon={Copy}>Copy link</MenuItem>
        <MenuItem icon={Trash2} danger>Remove</MenuItem>
      </Menu>
    </State>

    <State label="Labels and choices">
      <Menu label="View options" placement="bottom-start">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs}><ArrowUpDown size={14} /> View</DemoButton>
        {/snippet}
        <MenuLabel>Sort by</MenuLabel>
        <MenuItem checked={sort === 'newest'} onclick={() => (sort = 'newest')}>Newest</MenuItem>
        <MenuItem checked={sort === 'name'} onclick={() => (sort = 'name')}>Name</MenuItem>
        <MenuSeparator />
        <MenuLabel>Show</MenuLabel>
        <MenuItem checked={logs} keepOpen onclick={() => (logs = !logs)}>Logs</MenuItem>
        <MenuItem checked={metrics} keepOpen onclick={() => (metrics = !metrics)}>Metrics</MenuItem>
      </Menu>
    </State>

    <State label="Header, descriptions, large rows">
      <Menu label="Account" size="lg" width={280} placement="bottom-start">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs}>Account <ChevronDown size={14} /></DemoButton>
        {/snippet}
        <MenuHeader title="Riverside Labs" subtitle="ops@riverside-labs.example" />
        <MenuSeparator />
        <MenuItem description="Name, region and billing">Workspace settings</MenuItem>
        <MenuItem description="Invite people and set their role">Members</MenuItem>
        <MenuSeparator />
        <MenuItem>Sign out</MenuItem>
      </Menu>
    </State>

    <State label="Long list scrolls">
      <Menu label="Region" placement="bottom-start">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs}>{region} <ChevronDown size={14} /></DemoButton>
        {/snippet}
        {#each regions as name (name)}
          <MenuItem checked={region === name} onclick={() => (region = name)}>{name}</MenuItem>
        {/each}
      </Menu>
    </State>

    <State label="Long names truncate">
      <Menu label="Branches" width={240} placement="bottom-start">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs}>Branch <ChevronDown size={14} /></DemoButton>
        {/snippet}
        <MenuItem checked>main</MenuItem>
        <MenuItem checked={false}>
          feature/rewrite-the-checkout-flow-with-saved-addresses-and-cards
        </MenuItem>
      </Menu>
    </State>
  </StateGrid>
</ComponentDoc>
