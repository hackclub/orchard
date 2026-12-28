<script lang="ts">
  import { Metric, Progress, Widget } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const cpu = $derived(turn % 2 ? '0.88' : '0.42');
  const memory = $derived(turn % 2 ? 446 : 318);
</script>

<div class="w-full max-w-xs">
  <Widget title="Usage" meta="Last hour">
    <div class="grid grid-cols-2 gap-4">
      <Metric label="CPU" value={cpu} unit="cores" roll />
      <Metric label="Memory" value={memory} unit="MB" roll />
    </div>
    <Progress
      value={memory}
      max={512}
      label="Memory limit"
      detail="{memory} of 512 MB"
      tone="neutral"
    />
  </Widget>
</div>
