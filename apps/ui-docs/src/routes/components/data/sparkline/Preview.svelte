<script lang="ts">
  import { Metric, Sparkline } from '@orchardlabs/ui';

  const visits = [32, 44, 38, 56, 62, 48, 70, 82, 76, 94, 88, 103];

  let at = $state<number | null>(null);
</script>

<Metric
  class="w-full max-w-56"
  label="Visitors"
  value="{visits[at ?? visits.length - 1]}k"
  detail={at === null ? 'This month' : `${visits.length - 1 - at} months ago`}
>
  {#snippet chart()}
    <Sparkline
      values={visits}
      label="Visitors by month"
      interactive
      format={(value) => `${value}k`}
      onscrub={(index) => (at = index)}
    />
  {/snippet}
</Metric>
