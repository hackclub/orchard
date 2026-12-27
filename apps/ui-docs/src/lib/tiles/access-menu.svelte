<script lang="ts">
  import { AccessMenu, MenuItem } from '@orchardlabs/ui';
  import Panel from '$lib/Panel.svelte';

  const items = [
    { id: 'storefront', name: 'Storefront', role: 'Admin' },
    { id: 'rota', name: 'Staff rota', role: 'Member' }
  ];
</script>

<div class="grid w-full max-w-56 justify-items-start gap-2">
  <AccessMenu {items} label="Projects" summary="2 projects" />
  <Panel pad={false}>
    <div>
      {#each items as item (item.id)}
        <MenuItem>
          {item.name}
          {#snippet trailing()}<span class="text-callout text-muted">{item.role}</span>{/snippet}
        </MenuItem>
      {/each}
    </div>
  </Panel>
</div>
