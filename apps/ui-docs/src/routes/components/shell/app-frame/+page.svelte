<script lang="ts">
  import {
    AppFrame,
    Breadcrumbs,
    NavItem,
    Page,
    ProjectBackdrop,
    Sidebar,
    TopBar,
    type SidebarSection,
    Button
  } from '@orchardlabs/ui';
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Clock, LayoutGrid, Settings, Share } from 'lucide-svelte';
  import { cover } from '../../lists/art';
  import Stage from '../Stage.svelte';

  const props = [
    {
      name: 'sidebar',
      type: 'Snippet',
      description: 'The sidebar. It leaves the page under 900px, where a top bar takes over.'
    },
    { name: 'children', type: 'Snippet', description: 'The page. It scrolls on its own.' },
    { name: 'backdrop', type: 'Snippet', description: 'Art behind the page.' },
    {
      name: 'topbar',
      type: 'Snippet<[scrolled: boolean]>',
      description: 'The bar above the page under 900px. It is told when the page has scrolled.'
    },
    {
      name: 'wideBar',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the top bar at every width, level with the top of the sidebar.'
    },
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Shows the sidebar as a sheet under 900px. Bindable.'
    },
    {
      name: 'path',
      type: 'string',
      description:
        'The address of the open page. A new one starts at its top, and going back returns to where it was.'
    },
    {
      name: 'collapsed',
      type: 'boolean',
      default: 'false',
      description: 'Narrows the sidebar column to icons.'
    }
  ];

  let collapsed = $state(false);
  let barCollapsed = $state(false);
  let barOpen = $state(false);
  const path = $derived(browser ? page.url.hash : '');
  const org = { name: 'North Pier', plan: 'Team' };
  const user = { handle: 'marlowe' };
  const projects = [
    'web',
    'api',
    'mail-worker',
    'orders-primary',
    'docs',
    'nightly-report',
    'billing',
    'search-index',
    'status-page',
    'image-resizer'
  ];
  const sections: SidebarSection[] = [
    {
      items: [
        { label: 'Projects', href: '#projects', icon: LayoutGrid, active: true },
        { label: 'Jobs', href: '#jobs', icon: Clock },
        { label: 'Settings', href: '#settings', icon: Settings }
      ]
    }
  ];
</script>

{#snippet nav(label: string)}
  <Sidebar {org} {user} {sections} bind:collapsed {label} />
{/snippet}
{#snippet body()}
  <Page title="Projects" description="Everything North Pier runs.">
    {#snippet actions()}<Button variant="primary">New project</Button>{/snippet}
    <div class="grid grid-cols-2 gap-4">
      {#each projects as name (name)}
        <div class="h-32 rounded-card shadow-(--elev-1) bg-surface p-4 text-body">{name}</div>
      {/each}
    </div>
  </Page>
{/snippet}

<ComponentDoc
  title="App frame"
  {props}
  guide={['Collapse the sidebar inside with the frame.', 'Let the whole window scroll.']}
>
  <StateGrid columns={1}>
    <State label="With a sidebar" align="fill">
      <Stage
        ><AppFrame {collapsed} {path}
          >{#snippet sidebar()}{@render nav('Frame example')}{/snippet}{@render body()}</AppFrame
        ></Stage
      >
    </State>
    <State label="Collapsed" align="fill">
      <Stage
        ><AppFrame collapsed
          >{#snippet sidebar()}<Sidebar
              {org}
              {user}
              {sections}
              collapsed
              label="Collapsed frame example"
            />{/snippet}{@render body()}</AppFrame
        ></Stage
      >
    </State>
    <State label="With a bar at every width" align="fill">
      <Stage
        ><AppFrame collapsed={barCollapsed} wideBar bind:open={barOpen}
          >{#snippet sidebar()}<Sidebar
              {org}
              {user}
              {sections}
              bind:collapsed={barCollapsed}
              label="Bar frame example"
            />{/snippet}{#snippet topbar(scrolled)}<TopBar
              {org}
              {scrolled}
              onMenu={() => (barOpen = true)}
              onSearch={() => {}}
              ><Breadcrumbs
                label="Bar example"
                crumbs={[{ label: 'North Pier', href: '#pier' }, { label: 'Projects' }]}
              />{#snippet actions()}<Button
                  variant="ghost"
                  icon={Share}
                  label="Share"
                />{/snippet}</TopBar
            >{/snippet}{@render body()}</AppFrame
        ></Stage
      >
    </State>
    <State label="With a backdrop" align="fill">
      <Stage
        ><AppFrame
          >{#snippet sidebar()}<Sidebar
              {org}
              {user}
              {sections}
              label="Backdrop frame example"
            />{/snippet}{#snippet backdrop()}<ProjectBackdrop
              name="North Pier"
              image={cover}
            />{/snippet}{@render body()}</AppFrame
        ></Stage
      >
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-52 rounded-card shadow-(--elev-1) bg-app p-2">
      <NavItem label="Projects" icon={LayoutGrid} active />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-52 rounded-card shadow-(--elev-1) bg-app p-2">
      <NavItem label="Projects" icon={LayoutGrid} active /><NavItem
        label="Projects in another window"
        icon={LayoutGrid}
      />
    </div>{/snippet}
</ComponentDoc>
