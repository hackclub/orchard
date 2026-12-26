<script lang="ts">
  import type { Snippet } from 'svelte';

  let { columns = 3, children }: { columns?: 1 | 2 | 3; children: Snippet } = $props();

  const layout = $derived(
    { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3' }[columns]
  );
</script>

<div class="grid grid-cols-1 gap-x-4 gap-y-6 {layout}">
  {@render children()}
</div>
