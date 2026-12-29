<script lang="ts">
  import { ChartData } from '@orchardlabs/ui';
  import { bytes, HOUR, memory, NOW } from '../samples';
</script>

<ChartData
  series={memory()}
  from={NOW - HOUR}
  to={NOW}
  format={bytes}
  label="Memory"
  height={220}
  class="w-full"
/>
