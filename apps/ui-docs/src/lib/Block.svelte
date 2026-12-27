<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    id,
    label,
    actions,
    children
  }: { title?: string; id?: string; label?: string; actions?: Snippet; children: Snippet } =
    $props();

  const uid = $props.id();
</script>

<section
  class="block-row"
  {id}
  aria-label={title ? undefined : label}
  aria-labelledby={title ? uid : undefined}
>
  {#if title}
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h2 id={uid} class="text-title-1 text-fg">{title}</h2>
      {#if actions}<div class="flex flex-wrap gap-2">{@render actions()}</div>{/if}
    </div>
  {/if}
  {@render children()}
</section>

<style>
  .block-row {
    min-width: 0;
    padding: 2.5rem var(--page-x);
    border-top: 1px solid var(--border-default);
    scroll-margin-top: 4rem;
  }
</style>
