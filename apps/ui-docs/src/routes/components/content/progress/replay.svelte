<script lang="ts">
  import { Progress } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  let value = $state<number | null>(64);

  $effect(() => {
    void run;
    return play([
      () => (value = null),
      () => (value = 12),
      () => (value = 38),
      () => (value = 80),
      () => (value = 100),
      () => (value = 64)
    ]);
  });
</script>

<div class="w-full max-w-xs">
  <Progress label="Uploading backup" {value} showValue working={value !== 100} />
</div>
