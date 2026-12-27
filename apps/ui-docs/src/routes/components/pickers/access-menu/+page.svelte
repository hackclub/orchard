<script lang="ts">
  import { AccessMenu, Button, List, ListRow } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG, eightProjects, manyProjects, projects } from '../samples';

  let one = $state(projects.slice(0, 1));
  let slow = $state(projects);
  let revoking = $state<string | null>(null);
  let many = $state(manyProjects);
  let eight = $state(eightProjects);
  let long = $state([
    { id: 'long', name: LONG, role: 'Security manager', href: '#long' },
    ...projects
  ]);

  function revokeSlowly(id: string) {
    revoking = id;
    setTimeout(() => {
      slow = slow.filter((item) => item.id !== id);
      revoking = null;
    }, 900);
  }

  const props = [
    {
      name: 'items',
      type: 'AccessItem[]',
      description: 'Each has an id and a name, with an optional role and href.'
    },
    { name: 'label', type: 'string', description: 'Name of the menu for screen readers.' },
    { name: 'summary', type: 'string', description: 'Text on the button, such as 3 projects.' },
    {
      name: 'onrevoke',
      type: '(item) => void',
      description: 'Adds Revoke to every row. Leave it out when the person may not revoke.'
    },
    {
      name: 'revoking',
      type: 'string | null',
      description: 'The id being revoked. Its row shows a spinner and the others wait.'
    },
    { name: 'onopen', type: '(item) => void', description: 'Called when a row is opened.' },
    { name: 'open', type: 'boolean', description: 'Whether the menu is open. Bindable.' },
    { name: 'loading', type: 'boolean', default: 'false', description: 'No items yet.' },
    { name: 'empty', type: 'string', default: 'No access', description: 'Shown with no items.' },
    {
      name: 'search',
      type: 'boolean',
      description: 'Puts a search on top. On from 8 items unless you set it.'
    },
    {
      name: 'revokeLabel',
      type: 'string',
      default: 'Revoke',
      description: 'A different word on the button in each row.'
    },
    { name: 'size', type: "'sm' | 'md'", default: 'sm', description: 'Size of the button.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Turns it off.' }
  ];

  const keys = [
    { keys: ['Enter', '↓'], action: 'Opens the menu on the first row' },
    { keys: ['↑', '↓'], action: 'Moves between names and their Revoke buttons' },
    { keys: ['Enter'], action: 'Opens the item, or revokes it' },
    { keys: ['Esc'], action: 'Closes the menu and goes back to the button' }
  ];
</script>

<ComponentDoc
  title="Access menu"
  {props}
  {keys}
  guide={['Draw it from the same rows as every menu.', 'Put a list card inside a popover.']}
>
  <StateGrid>
    <State label="One item">
      <AccessMenu
        items={one}
        label="One project"
        summary={one.length ? '1 project' : 'No projects'}
        empty="No projects"
        onrevoke={() => (one = [])}
      />
    </State>
    <State label="Revoking takes a moment">
      <AccessMenu
        items={slow}
        label="Slow projects"
        summary="Slow projects"
        {revoking}
        onrevoke={({ id }) => revokeSlowly(id)}
      />
    </State>
    <State label="Nothing to revoke">
      <AccessMenu items={projects} label="Read only projects" summary="Read only" />
    </State>
    <State label="Many, with search">
      <AccessMenu
        items={many}
        label="Many sites"
        summary="{many.length} sites"
        searchPlaceholder="Search sites"
        onrevoke={({ id }) => (many = many.filter((item) => item.id !== id))}
      />
    </State>
    <State label="Keeps its search">
      <AccessMenu
        items={eight}
        label="Kept projects"
        summary="{eight.length} projects"
        searchPlaceholder="Search projects"
        onrevoke={({ id }) => (eight = eight.filter((item) => item.id !== id))}
      />
    </State>
    <State label="Loading">
      <AccessMenu items={[]} label="Loading projects" summary="All projects" loading />
    </State>
    <State label="Empty">
      <AccessMenu items={[]} label="No projects" summary="0 projects" empty="No projects yet" />
    </State>
    <State label="Medium">
      <AccessMenu items={projects} label="Medium projects" summary="Projects" size="md" />
    </State>
    <State label="Disabled">
      <AccessMenu items={projects} label="Locked projects" summary="Locked" disabled />
    </State>
    <State label="Long name">
      <AccessMenu
        items={long}
        label="Long projects"
        summary="Long names"
        onrevoke={({ id }) => (long = long.filter((item) => item.id !== id))}
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <AccessMenu items={projects} label="Projects" summary="3 projects" />
  {/snippet}
  {#snippet bad()}
    <div class="w-full max-w-72 rounded-panel border border-edge bg-raised p-3">
      <List inset={false}>
        {#each projects.slice(0, 2) as project (project.id)}
          {#snippet revoke()}<Button variant="ghost" size="sm">Revoke</Button>{/snippet}
          <ListRow flush pinned title={project.name} subtitle={project.role} actions={revoke} />
        {/each}
      </List>
    </div>
  {/snippet}
</ComponentDoc>
