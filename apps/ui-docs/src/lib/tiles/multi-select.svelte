<script lang="ts">
  import { Input, MultiSelect } from '@orchardlabs/ui';
  import { Check, Search } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';

  const names = ['storefront', 'receipts'];
  const options = names.map((name) => ({ value: name, label: name }));
</script>

<div class="grid w-full max-w-52 gap-2">
  <MultiSelect block values={['storefront']} {options} label="Apps" />
  <Panel pad={false}>
    <div>
      <div class="p-0.5 pb-1.5"><Input icon={Search} size="sm" placeholder="Search" /></div>
      {#each names as name (name)}
        <div class="ui-dropdown-option">
          <span class="ui-picker-box" data-checked={name === 'storefront' || undefined}>
            <Check size={12} strokeWidth={3} />
          </span>
          <span class="ui-dropdown-text">{name}</span>
        </div>
      {/each}
    </div>
  </Panel>
</div>
