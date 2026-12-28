<script lang="ts">
  import { LiveDuration } from '@orchardlabs/ui';
  import { at } from '../demo';

  let { turn }: { turn: number } = $props();

  const startedAt = at(3);
  const finishedAt = $derived(turn % 2 ? null : at(2.2));
</script>

<LiveDuration {startedAt} {finishedAt} />
