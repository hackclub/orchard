<script lang="ts">
  import { Metric, Sparkline } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const VISITS = [32, 44, 38, 56, 62, 48, 70, 82, 76, 94, 88, 103, 97, 118, 109, 131];
  const visits = $derived(VISITS.slice((turn % 4) + 0, (turn % 4) + 12));
</script>

<Metric class="w-full max-w-56" label="Visitors" value="{visits.at(-1)}k" detail="This month" roll>
  {#snippet chart()}
    <Sparkline values={visits} label="Visitors by month" />
  {/snippet}
</Metric>
