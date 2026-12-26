<script lang="ts">
  import { StatusDot, statusMeta } from '@orchardlabs/ui';

  const services = [
    { name: 'web', meta: statusMeta('success', 'Live') },
    { name: 'worker', meta: statusMeta('progress', 'Deploying', true) },
    { name: 'cron', meta: statusMeta('error', 'Failed') }
  ];
</script>

<ul class="grid gap-3 text-body text-fg">
  {#each services as { name, meta } (name)}
    <li class="flex items-center gap-3"><StatusDot {meta} label={meta.label} /> {name}</li>
  {/each}
</ul>
