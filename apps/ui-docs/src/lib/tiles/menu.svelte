<script lang="ts">
  import { MenuItem, MenuSeparator } from '@orchardlabs/ui';
  import { Copy, Pencil, RotateCcw, Trash2 } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';
</script>

<Panel pad={false} width="13rem">
  <div>
    <MenuItem icon={Pencil}>Rename</MenuItem>
    <MenuItem icon={Copy}>Duplicate</MenuItem>
    <MenuItem icon={RotateCcw}>Restart</MenuItem>
    <MenuSeparator />
    <MenuItem icon={Trash2} danger>Delete</MenuItem>
  </div>
</Panel>
