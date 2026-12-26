<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    label,
    align = 'center',
    children
  }: { label: string; align?: 'center' | 'start'; children: Snippet } = $props();
</script>

<figure class="m-0 grid min-w-0 grid-cols-1 grid-rows-[1fr_auto] gap-2">
  <div
    class="flex min-h-16 rounded-control border border-edge bg-surface p-3 {align === 'start'
      ? 'items-start'
      : 'items-center'}"
  >
    {@render children()}
  </div>
  <figcaption class="text-caption text-muted">{label}</figcaption>
</figure>
