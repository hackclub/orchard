<script lang="ts">
  import { StatusDot, statusMeta } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const NAMES = ['web', 'worker', 'cron'];
  const STATES = [
    statusMeta('success', 'Live'),
    statusMeta('progress', 'Deploying', true),
    statusMeta('error', 'Failed')
  ];
  const services = $derived(
    NAMES.map((name, i) => ({ name, meta: STATES[(i + turn) % STATES.length] }))
  );
</script>

<ul class="grid gap-3 text-body text-fg">
  {#each services as { name, meta } (name)}
    <li class="flex items-center gap-3"><StatusDot {meta} label={meta.label} /> {name}</li>
  {/each}
</ul>
