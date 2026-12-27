<script lang="ts">
  import { Metric, Progress, Widget } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-xs">
  <Widget title="Usage" meta="Last hour">
    <div class="grid grid-cols-2 gap-4">
      <Metric label="CPU" value="0.42" unit="cores" />
      <Metric label="Memory" value="318" unit="MB" />
    </div>
    <Progress value={318} max={512} label="Memory limit" detail="318 of 512 MB" tone="neutral" />
  </Widget>
</div>
