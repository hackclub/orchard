<script lang="ts">
  import { ToneTile } from '@orchardlabs/ui';
  import { Box, Check, CircleX } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const TONES = ['accent', 'success', 'error'] as const;
  const ICONS = [Box, Check, CircleX];
  const tiles = $derived([0, 1, 2].map((i) => (i + turn) % 3));
</script>

<div class="flex gap-3">
  {#each tiles as at, i (i)}
    {@const Icon = ICONS[at]}
    <ToneTile tone={TONES[at]}><Icon size={16} /></ToneTile>
  {/each}
</div>
