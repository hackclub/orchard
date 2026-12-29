<script lang="ts">
  import { resourceStatus, ItemTile } from '@orchardlabs/ui';
  import { Box, Database, Timer } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const STATES = ['running', 'restoring', 'failed'];
  const things = [
    { name: 'storefront', icon: Box },
    { name: 'orders', icon: Database },
    { name: 'nightly-export', icon: Timer }
  ];
  const state = (at: number) => resourceStatus(STATES[(at + turn) % STATES.length]);
</script>

<ul class="flex flex-wrap items-center gap-6 text-body">
  {#each things as { name, icon }, at (name)}
    <li class="flex items-center gap-3"><ItemTile {icon} status={state(at)} />{name}</li>
  {/each}
</ul>
