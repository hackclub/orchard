<script lang="ts">
  import { LiquidNewButton, MenuItem } from '@orchardlabs/ui';
  import { FileText, Folder } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';
</script>

<div class="grid w-full max-w-52 justify-items-end gap-2">
  <LiquidNewButton items={[]} />
  <Panel pad={false}>
    <div>
      <MenuItem icon={Folder}>Project</MenuItem>
      <MenuItem icon={FileText}>Page</MenuItem>
    </div>
  </Panel>
</div>
