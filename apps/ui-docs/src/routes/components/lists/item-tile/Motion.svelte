<script lang="ts">
  import { resourceStatus, ItemTile } from '@orchardlabs/ui';
  import { Box, Database, Timer } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const STATES = ['running', 'restoring', 'failed'];
  const state = (at: number) => resourceStatus(STATES[(at + turn) % STATES.length]);
</script>

<div class="flex items-center gap-4">
  <ItemTile icon={Box} status={state(0)} />
  <ItemTile icon={Database} status={state(1)} />
  <ItemTile icon={Timer} status={state(2)} />
</div>
