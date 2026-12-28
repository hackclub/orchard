<script lang="ts">
  import { Metric } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  let step = $state(0);
  const visitors = ['48.2k', '51.7k', '63.9k'];
  const times = [42, 57, 38];

  $effect(() => {
    void run;
    return play([() => (step = 1), () => (step = 2), () => (step = 0)]);
  });
</script>

<div class="flex flex-wrap justify-center gap-x-14 gap-y-6">
  <Metric roll label="Visitors" value={visitors[step]} detail="+12% this week" tone="success" />
  <Metric
    roll
    label="Response time"
    value={times[step]}
    unit="ms"
    detail="-6 ms this week"
    tone="success"
  />
</div>
