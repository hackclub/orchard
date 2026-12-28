<script lang="ts">
  import { LiveDuration } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const startedAt = $derived(new Date(Date.now() - 52_000 - (turn % 5) * 17_000).toISOString());
</script>

<LiveDuration {startedAt} />
