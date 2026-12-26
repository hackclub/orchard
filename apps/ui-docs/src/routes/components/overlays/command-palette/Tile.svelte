<script lang="ts">
  import { MenuItem } from '@orchardlabs/ui';
  import { House, Search, Settings, Users } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';
</script>

<Panel pad={false} width="18rem">
  <div>
    <p
      class="mb-1 flex items-center gap-2 border-b border-edge px-2 pt-1.5 pb-2.5 text-body text-faint"
    >
      <Search size={16} /> Search
    </p>
    <MenuItem icon={House}>Home</MenuItem>
    <MenuItem icon={Users}>Members</MenuItem>
    <MenuItem icon={Settings}>Settings</MenuItem>
  </div>
</Panel>
