<script lang="ts">
  import { MetricPanel } from '@orchardlabs/ui';
  import type { ChartNote } from '@orchardlabs/ui/components/data/types.ts';
  import { deploys, errorRate, HOUR, MINUTE, NOW, percent } from '../samples';

  let notes = $state.raw<ChartNote[]>([
    { id: 'first', t: NOW - 80 * MINUTE, text: 'Payment provider timing out', author: 'wren' }
  ]);

  const add = (t: number, text: string) =>
    (notes = [...notes, { id: String(notes.length), t, text, author: 'you' }]);
</script>

<MetricPanel
  title="Error rate"
  series={errorRate()}
  from={NOW - 6 * HOUR}
  to={NOW}
  format={percent}
  mode="areas"
  aggregate="max"
  events={deploys}
  thresholds={[{ value: 5, tone: 'error', label: 'Alert, 5%' }]}
  {notes}
  onnote={add}
  link={(from, to) => `${location.origin}${location.pathname}?from=${from}&to=${to}`}
  table={false}
  class="w-full"
/>
