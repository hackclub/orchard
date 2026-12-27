<script lang="ts">
  import { resourceStatus, statusMeta, ItemGroup, ItemLine } from '@orchardlabs/ui';
  import { ArrowRight, Box, Database, Plus, Sprout } from 'lucide-svelte';
</script>

<div class="w-full max-w-xl">
  <ItemGroup
    name="Riverside Kitchen"
    icon={Sprout}
    details={['1 app', '1 database']}
    status={statusMeta('success', 'All running')}
    layout="lines"
    size="sm"
    actions={[
      { label: 'Create in Riverside Kitchen', icon: Plus },
      { label: 'Open Riverside Kitchen', icon: ArrowRight, href: '#riverside' }
    ]}
  >
    <ItemLine
      name="menu-planner"
      icon={Box}
      status={resourceStatus('running')}
      detail="menu.example.com"
      meta="4m ago"
      href="#menu"
    />
    <ItemLine
      name="menu-data"
      icon={Database}
      status={resourceStatus('running')}
      detail="Postgres 17"
      meta="2d ago"
      href="#data"
    />
  </ItemGroup>
</div>
