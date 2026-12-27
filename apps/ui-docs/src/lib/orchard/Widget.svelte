<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, meta, children }: { title: string; meta?: Snippet; children: Snippet } = $props();
</script>

<section class="widget" aria-label={title}>
  <header class="flex min-h-5 items-center justify-between gap-3">
    <p class="text-headline font-medium text-fg">{title}</p>
    {#if meta}<span class="flex items-center text-caption text-muted">{@render meta()}</span>{/if}
  </header>
  {@render children()}
</section>

<style>
  .widget {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
    min-width: 0;
    padding: 1rem;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
</style>
