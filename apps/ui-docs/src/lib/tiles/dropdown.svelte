<script lang="ts">
  import { Dropdown, MenuItem } from '@orchardlabs/ui';
  import Panel from '$lib/Panel.svelte';

  const options = ['main', 'staging', 'release'].map((name) => ({ value: name, label: name }));
</script>

<div class="grid w-full max-w-52 gap-2">
  <Dropdown list="control" value="main" {options} ariaLabel="Branch" />
  <Panel pad={false}>
    <div>
      {#each options as { label } (label)}
        <MenuItem checked={label === 'main'}>{label}</MenuItem>
      {/each}
    </div>
  </Panel>
</div>
