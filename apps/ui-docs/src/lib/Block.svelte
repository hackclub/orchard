<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { inSheet } from './sheet';
  import { listed, slug } from './contents.svelte';

  let {
    title,
    id,
    label,
    actions,
    children
  }: { title?: string; id?: string; label?: string; actions?: Snippet; children: Snippet } =
    $props();

  const uid = $props.id();
  const sheet = inSheet();
  const name = $derived(title ?? label);
  const anchor = $derived(id ?? (name && !sheet ? slug(name) : undefined));
  listed(untrack(() => (anchor && name ? { id: anchor, title: name } : undefined)));
</script>

<section
  id={anchor}
  aria-label={title ? undefined : label}
  aria-labelledby={title ? uid : undefined}
>
  {#if title}
    <div class="head">
      <h2 id={uid} class="text-title-2 text-fg">{title}</h2>
      {#if actions}<div class="actions">{@render actions()}</div>{/if}
    </div>
  {/if}
  {@render children()}
</section>

<style>
  section {
    min-width: 0;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--gap-card);
    margin-bottom: var(--gap-row);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-related);
  }
</style>
