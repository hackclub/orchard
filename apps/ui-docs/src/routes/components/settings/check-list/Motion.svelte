<script lang="ts">
  import { CheckList, statusMeta } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const STATES = [
    { value: 'Ready', meta: statusMeta('success', 'Ready') },
    { value: '3 s behind', meta: statusMeta('warning', 'Behind') },
    { value: 'Failed', meta: statusMeta('error', 'Failed') }
  ];
  const checks = $derived(
    ['Primary', 'Standby', 'Backup'].map((label, i) => ({
      id: label,
      label,
      ...STATES[(i + turn) % STATES.length]
    }))
  );
</script>

<div class="w-full max-w-72"><CheckList label="Health" items={checks} /></div>
