<script lang="ts">
  import { Metric } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const visitors = $derived(['48.2k', '51.9k', '63.4k'][turn % 3]);
  const ms = $derived([42, 38, 57][turn % 3]);
</script>

<div class="flex flex-wrap justify-center gap-x-14 gap-y-6">
  <Metric label="Visitors" value={visitors} detail="+12% this week" tone="success" roll />
  <Metric label="Response time" value={ms} unit="ms" detail="-6 ms this week" tone="success" roll />
</div>
