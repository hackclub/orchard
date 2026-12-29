<script lang="ts">
  import { CHART_RANGES, TimeChart } from '@orchardlabs/ui';
  import { bytes, HOUR, memory, NOW, sized } from '../samples';

  let range = $state<string | null>('6h');
  let window = $state.raw({ from: NOW - 6 * HOUR, to: NOW });
  const series = $derived(memory({ ...sized(window.to - window.from), end: window.to }));
</script>

<TimeChart
  {series}
  {...window}
  label="Memory"
  format={bytes}
  ranges={CHART_RANGES}
  bind:range
  onrange={(from, to) => (window = { from, to })}
  class="w-full"
/>
