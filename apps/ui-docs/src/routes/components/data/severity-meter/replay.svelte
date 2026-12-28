<script lang="ts">
  import { SeverityMeter } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const levels = ['critical', 'high', 'medium', 'low'] as const;
  let step = $state(0);

  $effect(() => {
    void run;
    return play([() => (step = 1), () => (step = 2), () => (step = 3), () => (step = 0)]);
  });
</script>

<div class="flex flex-wrap justify-center gap-6">
  {#each levels as _, i (i)}<SeverityMeter severity={levels[(i + step) % 4]} />{/each}
</div>
