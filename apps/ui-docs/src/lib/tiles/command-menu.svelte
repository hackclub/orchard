<script lang="ts">
  import { Kbd, MenuItem, MenuSeparator } from '@orchardlabs/ui';
  import { House, Search, Users } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';
</script>

<Panel pad={false} width="15rem">
  <div>
    <p class="flex h-9 items-center gap-2.5 px-2 text-body text-faint">
      <Search size={16} />
      <span class="flex-1">Search pages</span>
      <Kbd keys="Esc" />
    </p>
    <MenuSeparator />
    <MenuItem icon={House}>Home</MenuItem>
    <MenuItem icon={Users}>Members</MenuItem>
  </div>
</Panel>
