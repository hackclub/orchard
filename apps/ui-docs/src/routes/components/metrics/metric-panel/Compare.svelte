<script lang="ts">
  import { MetricPanel } from '@orchardlabs/ui';
  import { bytes, HOUR, memory, NOW } from '../samples';
</script>

<MetricPanel
  title="Memory"
  series={memory()}
  from={NOW - 6 * HOUR}
  to={NOW}
  format={bytes}
  aggregate="max"
  better="down"
  compare={{ label: 'previous 6 hours', offset: 6 * HOUR }}
  class="w-full"
/>
