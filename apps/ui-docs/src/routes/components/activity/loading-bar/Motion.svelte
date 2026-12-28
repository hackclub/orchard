<script lang="ts">
  import { LoadingBar } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const DAYS = [3, 5, 7, 1];
  const days = $derived(DAYS[turn % DAYS.length]);
</script>

<div class="w-full max-w-xs">
  <LoadingBar delay={0} label="Usage this week" detail="{days} of 7 days" value={days / 7} />
</div>
