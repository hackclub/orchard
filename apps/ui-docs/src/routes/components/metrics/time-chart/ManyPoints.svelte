<script lang="ts">
  import { TimeChart } from '@orchardlabs/ui';
  import { DAY, NOW, percent, walk } from '../samples';

  const SPAN = 7 * DAY;
  const series = Array.from({ length: 20 }, (_, i) => ({
    id: `pod-${i}`,
    label: `web-${i + 1}`,
    points: walk(100 + i, (t, n) => 6 + i * 4 + 2.5 * n + 2 * Math.sin(t / 9e6 + i), {
      span: SPAN / 2,
      step: SPAN / 10_000
    })
  }));
</script>

<TimeChart
  {series}
  from={NOW - SPAN}
  to={NOW}
  label="CPU by pod"
  format={percent}
  zoomable
  class="w-full"
/>
