<script lang="ts">
  import { TimeChart } from '@orchardlabs/ui';
  import { bytes, HOUR, memory, NOW } from '../samples';
</script>

<TimeChart
  series={memory()}
  from={NOW - 6 * HOUR}
  to={NOW}
  label="Memory"
  format={bytes}
  compare={{ label: 'previous 6 hours', offset: 6 * HOUR }}
  class="w-full"
/>
