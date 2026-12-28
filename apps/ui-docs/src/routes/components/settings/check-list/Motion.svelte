<script lang="ts">
  import { CheckList, statusMeta } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const STATES = [
    { value: '42 of 100 GB', ratio: 0.42, meta: statusMeta('success', 'Fine') },
    { value: '86 of 100 GB', ratio: 0.86, meta: statusMeta('warning', 'Filling up') },
    { value: '98 of 100 GB', ratio: 0.98, meta: statusMeta('error', 'Almost full') }
  ];
  const checks = $derived(
    ['Primary', 'Standby', 'Backup'].map((label, i) => ({
      id: label,
      label,
      ...STATES[(i + turn) % STATES.length]
    }))
  );
</script>

<div class="w-full max-w-72"><CheckList label="Storage" items={checks} /></div>
