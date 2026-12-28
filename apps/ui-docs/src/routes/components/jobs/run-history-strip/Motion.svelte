<script lang="ts">
  import { RunHistoryStrip } from '@orchardlabs/ui';
  import { marks } from '../demo';

  let { turn }: { turn: number } = $props();

  const runs = $derived(
    marks(
      [
        'succeeded',
        'succeeded',
        'failed',
        'succeeded',
        'succeeded',
        ...(turn % 2 ? (['running'] as const) : [])
      ],
      43 + (turn % 2)
    )
  );
</script>

<RunHistoryStrip {runs} />
