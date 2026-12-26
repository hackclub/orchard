<script lang="ts">
  import { NavItem } from '@orchardlabs/ui';
  import { Clock, Database, Globe } from 'lucide-svelte';

  let place = $state('Sites');

  const places = [
    { label: 'Sites', icon: Globe },
    { label: 'Databases', icon: Database },
    { label: 'Schedules', icon: Clock, count: 3 }
  ];
</script>

<div class="grid w-full max-w-60 gap-0.5 rounded-card border border-edge bg-app p-2">
  {#each places as item (item.label)}
    <NavItem {...item} active={place === item.label} onclick={() => (place = item.label)} />
  {/each}
</div>
