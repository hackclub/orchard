<script lang="ts">
  import { CheckList, statusMeta } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const ready = { value: 'Ready', meta: statusMeta('success', 'Ready') };
  const behind = { value: '3 s behind', meta: statusMeta('warning', 'Behind') };
  const failed = { value: 'Failed', meta: statusMeta('error', 'Failed') };
  const scenes = [
    [ready, behind, failed],
    [ready, ready, behind],
    [behind, ready, ready]
  ];
  let step = $state(0);
  const checks = $derived(
    ['Primary', 'Standby', 'Backup'].map((label, i) => ({ id: label, label, ...scenes[step][i] }))
  );

  $effect(() => {
    void run;
    return play([() => (step = 1), () => (step = 2), () => (step = 0)], 1200);
  });
</script>

<div class="w-full max-w-72"><CheckList label="Health" items={checks} /></div>
