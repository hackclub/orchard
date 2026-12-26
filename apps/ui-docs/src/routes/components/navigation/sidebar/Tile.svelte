<script lang="ts">
  import { NavItem } from '@orchardlabs/ui';
  import { Clock, Globe, Settings } from 'lucide-svelte';
</script>

<div class="flex h-40 w-full max-w-72 rounded-panel border border-edge bg-raised">
  <div class="grid w-40 content-start gap-0.5 rounded-l-[inherit] border-r border-edge bg-app p-2">
    <p class="px-2 pt-1 pb-2 text-headline text-fg">North Pier</p>
    <NavItem label="Sites" icon={Globe} active />
    <NavItem label="Schedules" icon={Clock} />
    <NavItem label="Settings" icon={Settings} />
  </div>
</div>
