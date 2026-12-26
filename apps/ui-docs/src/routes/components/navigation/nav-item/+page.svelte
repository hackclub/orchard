<script lang="ts">
  import { NavItem } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Bell, Clock, LayoutGrid, LogOut } from 'lucide-svelte';

  const here = '/components/navigation/nav-item';
  let on = $state(false);

  const props = [
    { name: 'label', type: 'string', description: 'The name, and the tooltip when collapsed.' },
    { name: 'href', type: 'string', description: 'Makes it a link. Without it, a button.' },
    { name: 'icon', type: 'Component', description: 'Drawn before the label.' },
    { name: 'active', type: 'boolean', default: 'false', description: 'Marks the open page.' },
    { name: 'count', type: 'number', description: 'A number after the label.' },
    {
      name: 'tone',
      type: "'default' | 'danger'",
      default: "'default'",
      description: 'Danger for things that cannot be undone.'
    },
    { name: 'collapsed', type: 'boolean', default: 'false', description: 'Icon only.' },
    { name: 'tooltip', type: 'string', description: 'Replaces the tooltip text.' },
    { name: 'leading, trailing', type: 'Snippet', description: 'Drawn at either end.' }
  ];

  const keys = [
    { keys: ['Enter'], action: 'Opens the page' },
    { keys: ['Tab'], action: 'Moves to the next row' }
  ];
</script>

<ComponentDoc
  title="Nav item"
  description="One row of a sidebar."
  {props}
  guide={['Name the place in a word or two.', 'Write an instruction in the row.']}
  {keys}
>
  <StateGrid>
    <State ground="app" label="Default"
      ><div class="w-full min-w-0">
        <NavItem label="Projects" href={here} icon={LayoutGrid} />
      </div></State
    >
    <State ground="app" label="Active"
      ><div class="w-full min-w-0">
        <NavItem label="Projects" href={here} icon={LayoutGrid} active />
      </div></State
    >
    <State ground="app" label="Count"
      ><div class="w-full min-w-0">
        <NavItem label="Jobs" href={here} icon={Clock} count={3} />
      </div></State
    >
    <State ground="app" label="Count that needs attention"
      ><div class="w-full min-w-0">
        <NavItem label="Alerts" href={here} icon={Bell} count={12} countTone="danger" />
      </div></State
    >
    <State ground="app" label="Danger"
      ><div class="w-full min-w-0">
        <NavItem label="Leave organization" href={here} icon={LogOut} tone="danger" />
      </div></State
    >
    <State ground="app" label="Button"
      ><div class="w-full min-w-0">
        <NavItem label="Notifications" icon={Bell} active={on} onclick={() => (on = !on)} />
      </div></State
    >
    <State ground="app" label="Long name, shown in full on hover"
      ><div class="w-full min-w-0">
        <NavItem
          label="background-image-processing-pipeline-us-east"
          href={here}
          icon={LayoutGrid}
          count={128}
        />
      </div></State
    >
    <State ground="app" label="Collapsed"
      ><div class="w-full min-w-0">
        <NavItem label="Jobs" href={here} icon={Clock} collapsed />
      </div></State
    >
    <State ground="app" label="Collapsed and active"
      ><div class="w-full min-w-0">
        <NavItem label="Projects" href={here} icon={LayoutGrid} active collapsed />
      </div></State
    >
  </StateGrid>

  {#snippet good()}
    <div class="grid w-full max-w-56 gap-0.5 rounded-card border border-edge bg-app p-2">
      <NavItem label="Projects" icon={LayoutGrid} active />
      <NavItem label="Jobs" icon={Clock} />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full max-w-56 gap-0.5 rounded-card border border-edge bg-app p-2">
      <NavItem label="View your projects" icon={LayoutGrid} active />
      <NavItem label="Manage your jobs" icon={Clock} />
    </div>
  {/snippet}
</ComponentDoc>
