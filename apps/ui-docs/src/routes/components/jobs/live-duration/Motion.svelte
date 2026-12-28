<script lang="ts">
  import { LiveDuration } from '@orchardlabs/ui';
  import { at } from '../demo';

  let { turn }: { turn: number } = $props();

  const startedAt = at(3);
  const finishedAt = $derived(at([2.2, 1.6, 0.5][turn % 3]));
</script>

<LiveDuration {startedAt} {finishedAt} />
