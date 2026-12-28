<script lang="ts">
  import { StatusDot, statusMeta } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const live = statusMeta('success', 'Live');
  const busy = statusMeta('progress', 'Deploying', true);
  const failed = statusMeta('error', 'Failed');
  const scenes = [
    [live, busy, failed],
    [busy, live, busy],
    [failed, live, live]
  ];
  let step = $state(0);
  const names = ['web', 'worker', 'cron'];

  $effect(() => {
    void run;
    return play([() => (step = 1), () => (step = 2), () => (step = 0)], 1300);
  });
</script>

<ul class="grid gap-3 text-body text-fg">
  {#each names as name, i (name)}
    {@const meta = scenes[step][i]}
    <li class="flex items-center gap-3"><StatusDot {meta} label={meta.label} /> {name}</li>
  {/each}
</ul>
