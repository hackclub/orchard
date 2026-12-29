<script lang="ts">
  import { NavItem, group } from '@orchardlabs/ui';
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
  {props}
  guide={['Name the place in a word or two.', 'Write an instruction in the row.']}
  {keys}
>
  <StateGrid>
    <State ground="app" label="Default"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Projects" href={here} icon={LayoutGrid} />
      </nav></State
    >
    <State ground="app" label="Active"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Projects" href={here} icon={LayoutGrid} active />
      </nav></State
    >
    <State ground="app" label="Count"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Jobs" href={here} icon={Clock} count={3} />
      </nav></State
    >
    <State ground="app" label="Count that needs attention"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Alerts" href={here} icon={Bell} count={12} countTone="danger" />
      </nav></State
    >
    <State ground="app" label="Danger"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Leave organization" href={here} icon={LogOut} tone="danger" />
      </nav></State
    >
    <State ground="app" label="Button"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Notifications" icon={Bell} active={on} onclick={() => (on = !on)} />
      </nav></State
    >
    <State ground="app" label="Long name, shown in full on hover"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem
          label="background-image-processing-pipeline-us-east"
          href={here}
          icon={LayoutGrid}
          count={128}
        />
      </nav></State
    >
    <State ground="app" label="Collapsed"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Jobs" href={here} icon={Clock} collapsed />
      </nav></State
    >
    <State ground="app" label="Collapsed and active"
      ><nav aria-label="Places" class="w-full min-w-0" {@attach group('plate')}>
        <NavItem label="Projects" href={here} icon={LayoutGrid} active collapsed />
      </nav></State
    >
  </StateGrid>

  {#snippet good()}
    <nav
      aria-label="Places"
      class="grid w-full max-w-56 rounded-card border border-edge bg-app p-2"
      {@attach group('plate')}
    >
      <NavItem label="Projects" icon={LayoutGrid} active />
      <NavItem label="Jobs" icon={Clock} />
    </nav>
  {/snippet}
  {#snippet bad()}
    <nav
      aria-label="Places"
      class="grid w-full max-w-56 rounded-card border border-edge bg-app p-2"
      {@attach group('plate')}
    >
      <NavItem label="View your projects" icon={LayoutGrid} active />
      <NavItem label="Manage your jobs" icon={Clock} />
    </nav>
  {/snippet}
</ComponentDoc>
