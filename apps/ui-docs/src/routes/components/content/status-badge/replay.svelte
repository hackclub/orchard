<script lang="ts">
  import { StatusBadge, resourceStatus } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const live = resourceStatus('running');
  const busy = resourceStatus('running', 'building');
  const failed = resourceStatus('failed');
  const scenes = [
    [live, busy, failed],
    [busy, live, busy],
    [failed, live, live]
  ];
  let step = $state(0);

  $effect(() => {
    void run;
    return play([() => (step = 1), () => (step = 2), () => (step = 0)], 1300);
  });
</script>

<div class="flex flex-wrap justify-center gap-2">
  {#each scenes[step] as meta, i (i)}<StatusBadge {meta} />{/each}
</div>
