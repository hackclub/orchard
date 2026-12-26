<script lang="ts">
  import { StatusBadge, Table, resourceStatus, type TableColumn } from '@orchardlabs/ui';

  type App = { name: string; status: string; region: string; visits: number };

  const apps: App[] = [
    { name: 'storefront', status: 'running', region: 'Helsinki', visits: 48210 },
    { name: 'checkout', status: 'running', region: 'Frankfurt', visits: 12904 },
    { name: 'image-resizer', status: 'failed', region: 'Ashburn', visits: 3120 },
    { name: 'nightly-export', status: 'stopped', region: 'Helsinki', visits: 0 }
  ];

  const columns: TableColumn<App>[] = [
    { id: 'name', label: 'App', width: 'minmax(9rem, 1.5fr)', sortable: true },
    { id: 'status', label: 'Status', width: 'minmax(8rem, 1fr)' },
    { id: 'region', label: 'Location', width: 'minmax(7rem, 1fr)' },
    { id: 'visits', label: 'Visits', numeric: true, sortable: true }
  ];
</script>

<div class="w-full min-w-0">
  <Table {columns} rows={apps} rowKey={(app) => app.name} label="Apps">
    {#snippet cell(app, column)}
      {#if column.id === 'status'}
        <StatusBadge meta={resourceStatus(app.status)} variant="plain" />
      {:else if column.id === 'visits'}
        {app.visits.toLocaleString('en')}
      {:else}
        {app[column.id as 'name' | 'region']}
      {/if}
    {/snippet}
  </Table>
</div>
