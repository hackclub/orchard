<script lang="ts">
  import { LoadingBar } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  let days = $state<number | null>(3);

  $effect(() => {
    void run;
    return play([
      () => (days = null),
      () => (days = 1),
      () => (days = 3),
      () => (days = 5),
      () => (days = 7),
      () => (days = 3)
    ]);
  });
</script>

<div class="w-full max-w-xs">
  <LoadingBar
    delay={0}
    label={days === null ? 'Loading usage' : 'Usage this week'}
    detail="{days} of 7 days"
    value={days === null ? null : days / 7}
  />
</div>
