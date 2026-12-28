<script lang="ts">
  import { LiveDuration } from '@orchardlabs/ui';
  import { at } from '../demo';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  let live = $state<string | null>(null);

  $effect(() => {
    void run;
    return play(
      [
        () => (live = new Date(Date.now() - 8_000).toISOString()),
        () => {},
        () => {},
        () => {},
        () => (live = null)
      ],
      1000
    );
  });
</script>

<LiveDuration startedAt={live ?? at(3)} finishedAt={live ? null : at(2.2)} />
