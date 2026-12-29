<script lang="ts">
  import { TimeChart } from '@orchardlabs/ui';
  import { count, HOUR, NOW, requests } from '../samples';
</script>

<TimeChart
  series={requests().slice(0, 1)}
  from={NOW - 6 * HOUR}
  to={NOW}
  label="Requests to the home page"
  format={count}
  display="areas"
  drag="measure"
  class="w-full"
/>
