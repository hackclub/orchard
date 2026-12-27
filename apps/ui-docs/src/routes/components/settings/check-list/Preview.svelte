<script lang="ts">
  import { CheckList, statusMeta } from '@orchardlabs/ui';

  const checks = [
    { id: 'primary', label: 'Primary', value: 'Ready', meta: statusMeta('success', 'Ready') },
    { id: 'standby', label: 'Standby', value: '3 s behind', meta: statusMeta('warning', 'Behind') },
    { id: 'backup', label: 'Backup', value: 'Failed', meta: statusMeta('error', 'Failed') }
  ];
</script>

<div class="w-full max-w-72"><CheckList label="Health" items={checks} /></div>
