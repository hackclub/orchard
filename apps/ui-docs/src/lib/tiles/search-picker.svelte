<script lang="ts">
  import { Input, MenuItem, SearchPicker } from '@orchardlabs/ui';
  import { Search } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';

  const names = ['storefront', 'receipts'];
  const options = names.map((name) => ({ value: name, label: name }));
</script>

<div class="grid w-full max-w-52 gap-2">
  <SearchPicker block value="storefront" {options} label="Repository" />
  <Panel pad={false}>
    <div>
      <div class="p-0.5 pb-1.5"><Input icon={Search} size="sm" placeholder="Search" /></div>
      {#each names as name (name)}
        <MenuItem checked={name === 'storefront'}>{name}</MenuItem>
      {/each}
    </div>
  </Panel>
</div>
