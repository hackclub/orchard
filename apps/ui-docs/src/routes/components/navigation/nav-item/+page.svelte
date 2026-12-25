<script lang="ts">
  import { NavItem } from '@orchardlabs/ui';
  import { Bell, Clock, LayoutGrid, LogOut } from 'lucide-svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const here = '/components/navigation/nav-item';
  let on = $state(false);

  const usage = `<script lang="ts">
  import { NavItem } from '@orchardlabs/ui';
  import { Clock } from 'lucide-svelte';
<${'/script'}>

<NavItem label="Jobs" href="/jobs" icon={Clock} count={3} active />`;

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
</script>

<ComponentDoc title="Nav item" description="One row of a sidebar." {usage} {props}>
  <StateGrid>
    <State label="Default"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Projects" href={here} icon={LayoutGrid} />
      </div></State
    >
    <State label="Active"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Projects" href={here} icon={LayoutGrid} active />
      </div></State
    >
    <State label="Count"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Jobs" href={here} icon={Clock} count={3} />
      </div></State
    >
    <State label="Count that needs attention"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Alerts" href={here} icon={Bell} count={12} countTone="danger" />
      </div></State
    >
    <State label="Danger"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Leave organization" href={here} icon={LogOut} tone="danger" />
      </div></State
    >
    <State label="Button"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Notifications" icon={Bell} active={on} onclick={() => (on = !on)} />
      </div></State
    >
    <State label="Long name, shown in full on hover"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem
          label="background-image-processing-pipeline-us-east"
          href={here}
          icon={LayoutGrid}
          count={128}
        />
      </div></State
    >
    <State label="Collapsed"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Jobs" href={here} icon={Clock} collapsed />
      </div></State
    >
    <State label="Collapsed and active"
      ><div class="w-0 min-w-0 flex-1">
        <NavItem label="Projects" href={here} icon={LayoutGrid} active collapsed />
      </div></State
    >
  </StateGrid>
</ComponentDoc>
