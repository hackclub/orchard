<script lang="ts">
  import { NeedsAttention } from '@orchardlabs/ui';
  import { attention } from '../demo';

  let { turn }: { turn: number } = $props();

  const items = $derived(turn % 2 ? attention.slice(1) : attention.slice(0, 2));
</script>

<div class="w-full max-w-sm"><NeedsAttention {items} /></div>
