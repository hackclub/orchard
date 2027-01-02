<script lang="ts">
  import {
    Button,
    MenuItem,
    NavItem,
    Sidebar,
    type SidebarSection,
    type StatusMeta
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import {
    CircleAlert,
    CircleCheck,
    CirclePause,
    Clock,
    Gauge,
    LayoutGrid,
    LogOut,
    Plus,
    Settings,
    Users
  } from 'lucide-svelte';

  const live: StatusMeta = { kind: 'success', label: 'Live', icon: CircleCheck };
  const down: StatusMeta = { kind: 'error', label: 'Down', icon: CircleAlert };
  const paused: StatusMeta = { kind: 'neutral', label: 'Paused', icon: CirclePause };

  const pages = [
    { label: 'Projects', icon: LayoutGrid },
    { label: 'Jobs', icon: Clock, count: 3 },
    { label: 'Usage', icon: Gauge },
    { label: 'Members', icon: Users },
    { label: 'Settings', icon: Settings }
  ];
  const projects = [
    { label: 'flavortown', status: live, kind: 'project' as const },
    { label: 'mercury', status: down, image: '/favicon.svg' },
    { label: 'background-image-processing-pipeline', status: live },
    { label: 'terra', status: paused, kind: 'database' as const }
  ];

  const slug = (label: string) => `#${label.toLowerCase().replaceAll(' ', '-')}`;

  function sectionsFor(name: string, open: string): SidebarSection[] {
    const withLink = <T extends { label: string }>(item: T) => ({
      ...item,
      href: `${slug(name)}-${slug(item.label).slice(1)}`,
      active: item.label === open
    });
    return [
      { items: pages.map(withLink) },
      { label: 'Pinned', tiles: true, items: projects.map(withLink) }
    ];
  }

  let pinned = $state(['flavortown', 'mercury']);
  let broken = $state(false);
  const changing = $derived<SidebarSection[]>([
    {
      label: 'Pinned',
      items: pinned.map((label) => ({
        label,
        href: slug(`changing-${label}`),
        icon: LayoutGrid,
        active: label === 'mercury',
        status: label === 'mercury' && broken ? down : live
      }))
    },
    { label: 'Team', items: [{ label: 'Members', href: '#changing-members', icon: Users }] }
  ]);

  let main = $state('Projects');
  let mainCollapsed = $state(false);
  let folded = $state('mercury');
  let foldedCollapsed = $state(true);
  let liquid = $state('Usage');
  let liquidCollapsed = $state(false);
  let drawer = $state('Projects');
  let searches = $state(0);

  const activity = [
    ['web deployed', '2 min ago'],
    ['mercury stopped responding', '18 min ago'],
    ['marlowe invited two people', '1 hour ago'],
    ['Nightly backup finished', '9 hours ago'],
    ['terra paused', 'Yesterday'],
    ['api scaled to 3 copies', 'Yesterday'],
    ['flavortown moved to us-east', '3 days ago']
  ];

  const org = { name: 'Flavortown Kitchen', plan: 'Team' };
  const long = { name: 'The Very Long Named Community Robotics Collective', plan: 'Open source' };
  const user = { handle: 'marlowe' };

  function follow(event: MouseEvent, pick: (label: string) => void) {
    const link = (event.target as Element).closest('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    const label = link.querySelector('[data-allow-clip]')?.textContent;
    if (label) pick(label);
  }

  const catching = (pick: (label: string) => void) => (node: HTMLElement) => {
    const handler = (event: MouseEvent) => follow(event, pick);
    node.addEventListener('click', handler);
    return () => node.removeEventListener('click', handler);
  };

  const props = [
    { name: 'org', type: '{ name, plan?, avatar? }', description: 'Shown at the top.' },
    {
      name: 'user',
      type: '{ name?, handle?, avatar? }',
      description:
        'Shown at the bottom, a handle after an @. Leave it out in an app without accounts.'
    },
    {
      name: 'sections',
      type: 'SidebarSection[]',
      description:
        'Groups of links. Set tiles to draw each one as an app icon, from its kind, image and name.'
    },
    {
      name: 'collapsed',
      type: 'boolean',
      default: 'false',
      description: 'Icons only, each named by a tooltip. Bindable.'
    },
    {
      name: 'onToggle',
      type: '() => void',
      description: 'Runs in place of flipping collapsed when the fold button is pressed.'
    },
    { name: 'onSearch', type: '() => void', description: 'Adds a search button.' },
    { name: 'searchShortcut', type: 'string', description: 'Keys shown in the search button.' },
    {
      name: 'variant',
      type: "'panel' | 'drawer'",
      default: 'panel',
      description: 'drawer is raised and has no fold button, for a menu that slides over a phone.'
    },
    {
      name: 'liquid',
      type: 'boolean',
      default: 'false',
      description: 'Stretches the highlight while it slides to the item you open.'
    },
    {
      name: 'orgMenu, userMenu',
      type: 'Snippet',
      description: 'Opens from the top or bottom row, which becomes a button.'
    },
    { name: 'userBadge', type: 'number', default: '0', description: 'A count on the avatar.' }
  ];

  const keys = [
    { keys: ['↑', '↓'], action: 'Moves between rows' },
    { keys: ['Enter'], action: 'Opens the page' }
  ];
</script>

{#snippet frame(name: string, open: string)}
  <div class="@container min-w-0 flex-1 rounded-floor bg-surface p-4">
    <div class="hidden gap-4 @min-[6rem]:grid">
      <p class="truncate text-headline" data-allow-clip data-testid="{name}-open">{open}</p>
      <ul class="hidden @min-[9rem]:grid">
        {#each activity as [what, when] (what)}
          <li
            class="flex flex-wrap items-center justify-between gap-x-4 border-t border-edge py-3 text-callout"
          >
            <span>{what}</span>
            <span class="text-muted">{when}</span>
          </li>
        {/each}
      </ul>
    </div>
  </div>
{/snippet}

{#snippet orgMenu()}
  <MenuItem icon={Plus}>Switch organization</MenuItem>
  <MenuItem icon={Settings}>Organization settings</MenuItem>
{/snippet}

{#snippet userMenu()}
  <MenuItem icon={Settings}>Account settings</MenuItem>
  <MenuItem icon={LogOut}>Sign out</MenuItem>
{/snippet}

<ComponentDoc
  title="Sidebar"
  {props}
  guide={['Keep the places people visit every day.', 'List every page the app has.']}
  {keys}
>
  <StateGrid columns={1}>
    <State label="Open, with sections, search and menus. Searched {searches} times">
      <div
        class="flex h-[38rem] w-full min-w-0 gap-2 overflow-hidden rounded-card bg-app p-1.5 [--sidebar-radius:calc((var(--radius-card)-0.375rem)*var(--corner-scale))]"
        data-testid="open"
        {@attach catching((label) => (main = label))}
      >
        <Sidebar
          {org}
          {user}
          sections={sectionsFor('open', main)}
          bind:collapsed={mainCollapsed}
          onSearch={() => searches++}
          searchShortcut="mod+k"
          {orgMenu}
          {userMenu}
          label="Open example"
        />
        {@render frame('open', main)}
      </div>
    </State>
    <State label="Collapsed to icons">
      <div
        class="flex h-[42rem] w-full min-w-0 gap-2 overflow-hidden rounded-card bg-app p-1.5 [--sidebar-radius:calc((var(--radius-card)-0.375rem)*var(--corner-scale))]"
        data-testid="collapsed"
        {@attach catching((label) => (folded = label))}
      >
        <Sidebar
          {org}
          {user}
          userBadge={4}
          sections={sectionsFor('collapsed', folded)}
          bind:collapsed={foldedCollapsed}
          onSearch={() => searches++}
          label="Collapsed example"
        />
        {@render frame('collapsed', folded)}
      </div>
    </State>
    <State label="Stretching highlight, long names, no search">
      <div
        class="flex h-[34rem] w-full min-w-0 gap-2 overflow-hidden rounded-card bg-app p-1.5 [--sidebar-radius:calc((var(--radius-card)-0.375rem)*var(--corner-scale))]"
        data-testid="liquid"
        {@attach catching((label) => (liquid = label))}
      >
        <Sidebar
          org={long}
          user={{ handle: 'marlowe-the-exceptionally-verbose' }}
          sections={sectionsFor('liquid', liquid)}
          bind:collapsed={liquidCollapsed}
          liquid
          label="Stretching example"
        />
        {@render frame('liquid', liquid)}
      </div>
    </State>
    <State label="Rows and statuses that change">
      <div class="grid w-full min-w-0 gap-3" data-testid="changing">
        <div
          class="flex h-[24rem] w-full min-w-0 overflow-hidden rounded-card bg-app p-1.5 [--sidebar-radius:calc((var(--radius-card)-0.375rem)*var(--corner-scale))]"
        >
          <Sidebar {org} sections={changing} label="Changing example" />
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            size="sm"
            onclick={() =>
              (pinned = pinned.includes('api')
                ? pinned.filter((label) => label !== 'api')
                : ['api', ...pinned])}>{pinned.includes('api') ? 'Unpin api' : 'Pin api'}</Button
          >
          <Button size="sm" onclick={() => (broken = !broken)}
            >{broken ? 'Bring mercury back' : 'Take mercury down'}</Button
          >
        </div>
      </div>
    </State>
    <State label="Drawer, for phones">
      <div
        class="flex h-[36rem] w-full min-w-0 overflow-hidden rounded-card bg-app [--sidebar-radius:calc(var(--radius-card)*var(--corner-scale))]"
        data-testid="drawer"
        {@attach catching((label) => (drawer = label))}
      >
        <Sidebar
          {org}
          {user}
          variant="drawer"
          sections={sectionsFor('drawer', drawer)}
          onSearch={() => searches++}
          {orgMenu}
          {userMenu}
          label="Drawer example"
        />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="grid w-full max-w-52 rounded-card shadow-(--elev-1) bg-app p-2">
      <NavItem label="Projects" icon={LayoutGrid} active />
      <NavItem label="Jobs" icon={Clock} />
      <NavItem label="Settings" icon={Settings} />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full max-w-52 rounded-card shadow-(--elev-1) bg-app p-2">
      {#each ['Projects', 'Jobs', 'Job history', 'Job settings', 'Usage', 'Usage by day'] as label (label)}
        <NavItem {label} icon={LayoutGrid} />
      {/each}
    </div>
  {/snippet}
</ComponentDoc>
