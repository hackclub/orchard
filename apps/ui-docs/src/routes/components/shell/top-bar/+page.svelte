<script lang="ts">
  import { Breadcrumbs, IconButton, NavItem, TopBar } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LayoutGrid, Share2 } from 'lucide-svelte';

  const props = [
    { name: 'org', type: '{ name, avatar? }', description: 'The organization people are in.' },
    { name: 'onMenu', type: '() => void', description: 'Opens the sidebar in a sheet.' },
    {
      name: 'onSearch',
      type: '() => void',
      description: 'Opens search. Without it there is no search button.'
    },
    {
      name: 'scrolled',
      type: 'boolean',
      default: 'false',
      description: 'Turns the bar to glass and shows the name once the page has scrolled.'
    },
    {
      name: 'attached',
      type: 'boolean',
      default: 'false',
      description: 'Makes room for the part of a phone screen the system keeps at the top.'
    },
    {
      name: 'children',
      type: 'Snippet',
      description: 'Where people are, often breadcrumbs. Takes the place of the name.'
    },
    { name: 'actions', type: 'Snippet', description: 'Buttons on the right, before search.' }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves between the buttons' },
    { keys: ['Enter'], action: 'Opens navigation or search' }
  ];

  const org = { name: 'North Pier' };
  const nothing = () => {};
</script>

<ComponentDoc
  title="Top bar"
  {props}
  {keys}
  guide={['Put it in the topbar of an app frame.', 'Squeeze it in beside a loose list of links.']}
>
  <StateGrid columns={2}>
    <State label="At the top" align="fill">
      <TopBar {org} onMenu={nothing} onSearch={nothing} />
    </State>
    <State label="Scrolled" align="fill">
      <TopBar {org} scrolled onMenu={nothing} onSearch={nothing} />
    </State>
    <State label="Without search" align="fill">
      <TopBar {org} scrolled onMenu={nothing} />
    </State>
    <State label="Long name" align="fill">
      <TopBar
        org={{ name: 'The Very Long Named Community Robotics Collective' }}
        scrolled
        onMenu={nothing}
        onSearch={nothing}
      />
    </State>
    <State label="With breadcrumbs and a button" align="fill">
      <TopBar {org} scrolled onMenu={nothing} onSearch={nothing}
        ><Breadcrumbs
          label="Top bar example"
          crumbs={[{ label: 'North Pier', href: '#pier' }, { label: 'storefront' }]}
        />{#snippet actions()}<IconButton icon={Share2} label="Share" />{/snippet}</TopBar
      >
    </State>
    <State label="Attached to the window" align="fill">
      <TopBar {org} attached onMenu={nothing} onSearch={nothing} />
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <TopBar {org} scrolled onMenu={nothing} onSearch={nothing} />
    </div>{/snippet}
  {#snippet bad()}<div class="flex w-full gap-2">
      <div class="w-32 shrink-0"><NavItem label="Projects" icon={LayoutGrid} active /></div>
      <div class="min-w-0 flex-1"><TopBar {org} scrolled onMenu={nothing} /></div>
    </div>{/snippet}
</ComponentDoc>
