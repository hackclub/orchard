<script lang="ts">
  import { TimeChart } from '@orchardlabs/ui';
  import { deploys, HOUR, latency, ms, NOW, usualLatency } from '../samples';

  const series = latency();
</script>

<TimeChart
  {series}
  from={NOW - 6 * HOUR}
  to={NOW}
  label="Latency"
  format={ms}
  events={deploys}
  expected={[usualLatency(series[0].points)]}
  class="w-full"
/>
