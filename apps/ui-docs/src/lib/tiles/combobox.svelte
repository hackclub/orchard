<script lang="ts">
  import { Combobox, MenuItem } from '@orchardlabs/ui';
  import Panel from '$lib/Panel.svelte';
</script>

<div class="grid w-full max-w-52 gap-2">
  <Combobox options={[]} placeholder="Name or email" label="Member" />
  <Panel pad={false}>
    <div>
      <MenuItem>Marlowe Finch</MenuItem>
      <MenuItem>Jo Li</MenuItem>
      <MenuItem>Priya Raman</MenuItem>
    </div>
  </Panel>
</div>
