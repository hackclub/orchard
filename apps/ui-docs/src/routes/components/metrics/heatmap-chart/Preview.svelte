<script lang="ts">
  import { HeatmapChart } from '@orchardlabs/ui';
  import { latencyCells, ms } from '../samples';
</script>

<HeatmapChart cells={latencyCells()} label="Latency" format={ms} class="w-full" />
