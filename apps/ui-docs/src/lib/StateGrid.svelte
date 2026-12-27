<script lang="ts">
  import type { Snippet } from 'svelte';
  import { inSheet } from './sheet';

  let { columns = 3, children }: { columns?: 1 | 2 | 3; children: Snippet } = $props();

  const spacing = inSheet() ? 'gap-x-8 gap-y-8' : 'gap-x-4 gap-y-6';
  const layout = $derived(
    { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3' }[columns]
  );
</script>

<div class="grid grid-cols-1 {spacing} {layout}">
  {@render children()}
</div>
