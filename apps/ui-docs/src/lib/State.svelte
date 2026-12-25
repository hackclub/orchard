<script lang="ts">
  import type { Snippet } from 'svelte';

  let { label, children }: { label: string; children: Snippet } = $props();
</script>

<figure class="m-0 grid min-w-0 grid-cols-1 gap-2">
  <div class="flex min-h-16 items-center rounded-control border border-edge bg-sunken p-3">
    {@render children()}
  </div>
  <figcaption class="text-caption text-muted">{label}</figcaption>
</figure>
