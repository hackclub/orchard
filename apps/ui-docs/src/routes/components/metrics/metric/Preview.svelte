<script lang="ts">
  import { Metric } from '@orchardlabs/ui';
</script>

<div class="flex flex-wrap justify-center gap-x-14 gap-y-6">
  <Metric label="Visitors" value="48.2k" detail="+12% this week" tone="success" />
  <Metric label="Response time" value={42} unit="ms" detail="-6 ms this week" tone="success" />
</div>
