<script lang="ts">
  import { RunHistoryStrip } from '@orchardlabs/ui';
  import { marks } from '../demo';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const past = marks(['succeeded', 'succeeded', 'failed', 'succeeded', 'succeeded']);
  let runs = $state(past);

  $effect(() => {
    void run;
    return play(
      [
        () => (runs = [...past, ...marks(['running'], 44)]),
        () => (runs = [...past, ...marks(['succeeded'], 44)]),
        () => (runs = past)
      ],
      1200
    );
  });
</script>

<RunHistoryStrip {runs} />
