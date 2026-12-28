<script lang="ts">
  import { MetricPanel } from '@orchardlabs/ui';
  import { bytes, HOUR_AGO, NOW, wave } from '../samples';

  let { turn }: { turn: number } = $props();

  const web = { id: 'web', label: 'web', points: wave(61, 420, 60, 1) };
  const worker = { id: 'worker', label: 'worker', points: wave(61, 210, 40, 4) };
  const series = $derived(turn % 2 ? [web] : [web, worker]);
</script>

<MetricPanel
  title="Memory"
  {series}
  from={HOUR_AGO}
  to={NOW}
  format={bytes}
  height={112}
  table={false}
  class="w-full"
/>
