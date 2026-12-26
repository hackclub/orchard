<script lang="ts">
  import { Button, Menu, MenuItem, MenuSeparator } from '@orchardlabs/ui';
  import { ChevronDown, Copy, Pencil, RotateCcw, Trash2 } from 'lucide-svelte';
</script>

<Menu label="Project actions" placement="bottom">
  {#snippet trigger(attrs)}
    <Button {...attrs} iconRight={ChevronDown}>Manage project</Button>
  {/snippet}
  <MenuItem icon={Pencil} shortcut="mod+e">Rename</MenuItem>
  <MenuItem icon={Copy} shortcut="mod+d">Duplicate</MenuItem>
  <MenuItem icon={RotateCcw}>Restart</MenuItem>
  <MenuSeparator />
  <MenuItem icon={Trash2} danger>Delete</MenuItem>
</Menu>
