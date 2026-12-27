<script lang="ts">
  import { NavItem } from '@orchardlabs/ui';
  import { Clock, Globe, Settings } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';
</script>

<Panel pad={false} width="13rem">
  <div class="grid gap-1">
    <p class="px-2 py-1.5 text-body font-semibold text-fg">North Pier</p>
    <NavItem label="Sites" icon={Globe} active />
    <NavItem label="Schedules" icon={Clock} count={3} />
    <NavItem label="Settings" icon={Settings} />
  </div>
</Panel>
