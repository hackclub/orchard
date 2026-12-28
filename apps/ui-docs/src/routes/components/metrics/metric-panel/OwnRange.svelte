<script lang="ts">
  import { CHART_RANGES, MetricPanel, RangePicker } from '@orchardlabs/ui';
  import { bytes, HOUR, memory, NOW, sized } from '../samples';

  const ranges = CHART_RANGES.slice(0, 3);
  let range = $state<string | null>('6h');
  let window = $state.raw({ from: NOW - 6 * HOUR, to: NOW });
  const series = $derived(memory({ ...sized(window.to - window.from), end: window.to }));

  function show(from: number, to: number) {
    window = { from, to };
    range = ranges.find((option) => option.span === to - from && to === NOW)?.value ?? null;
  }
</script>

<div class="grid w-full gap-3">
  <RangePicker
    options={ranges}
    bind:value={range}
    {...window}
    onchange={(value) => show(NOW - ranges.find((option) => option.value === value)!.span, NOW)}
    oncustom={show}
  />
  <MetricPanel
    title="Memory"
    {series}
    {...window}
    format={bytes}
    aggregate="avg"
    table={false}
    zoomable
    onzoom={show}
  />
</div>
