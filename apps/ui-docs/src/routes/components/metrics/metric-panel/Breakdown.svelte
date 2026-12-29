<script lang="ts">
  import { MetricPanel } from '@orchardlabs/ui';
  import { count, HOUR, NOW, requests } from '../samples';
</script>

<MetricPanel
  title="Requests"
  series={requests()}
  from={NOW - 6 * HOUR}
  to={NOW}
  format={count}
  mode="stackedAreas"
  modes={['stackedAreas', 'stacked', 'lines', 'top', 'data']}
  split="route"
  most={5}
  aggregate="sum"
  sum
  class="w-full"
/>
