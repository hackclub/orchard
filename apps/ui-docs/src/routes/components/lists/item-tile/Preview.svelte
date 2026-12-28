<script lang="ts">
  import { resourceStatus, ItemTile } from '@orchardlabs/ui';
  import { Box, Database, Timer } from 'lucide-svelte';

  const things = [
    { name: 'storefront', icon: Box, status: resourceStatus('running') },
    { name: 'orders', icon: Database, status: resourceStatus('restoring') },
    { name: 'nightly-export', icon: Timer, status: resourceStatus('failed') }
  ];
</script>

<ul class="flex flex-wrap items-center gap-6 text-body">
  {#each things as { name, icon, status } (name)}
    <li class="flex items-center gap-3"><ItemTile {icon} {status} />{name}</li>
  {/each}
</ul>
