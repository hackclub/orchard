<script lang="ts">
  import { StatusBadge, Table, resourceStatus } from '@orchardlabs/ui';

  const rows = [
    { name: 'storefront', status: 'running' },
    { name: 'checkout', status: 'running' },
    { name: 'resizer', status: 'failed' }
  ];
</script>

<div class="w-full min-w-0">
  <Table
    label="Apps"
    {rows}
    columns={[
      { id: 'name', label: 'App' },
      { id: 'status', label: 'Status' }
    ]}
  >
    {#snippet cell(app, column)}
      {#if column.id === 'status'}
        <StatusBadge meta={resourceStatus(app.status)} variant="plain" />
      {:else}
        {app.name}
      {/if}
    {/snippet}
  </Table>
</div>
