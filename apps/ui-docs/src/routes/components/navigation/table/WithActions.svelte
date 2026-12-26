<script lang="ts">
  import { IconButton, Table, type TableColumn } from '@orchardlabs/ui';
  import { Trash2 } from 'lucide-svelte';

  type Key = { name: string; used: string };

  let keys = $state<Key[]>([
    { name: 'ci-deploy', used: '2 minutes ago' },
    { name: 'backup-runner', used: 'Yesterday' },
    { name: 'laptop', used: 'Never' }
  ]);

  const columns: TableColumn<Key>[] = [
    { id: 'name', label: 'Key' },
    { id: 'used', label: 'Last used' }
  ];
</script>

<div class="w-full min-w-0">
  <Table {columns} rows={keys} rowKey={(key) => key.name} emptyText="No keys" label="API keys">
    {#snippet actions(key)}
      <IconButton
        icon={Trash2}
        label="Revoke {key.name}"
        onclick={() => (keys = keys.filter((other) => other.name !== key.name))}
      />
    {/snippet}
  </Table>
</div>
