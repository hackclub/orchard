<script lang="ts">
  import type { SectionTitleProps } from './types';

  let {
    title,
    count = undefined,
    size = 'sm',
    level = 2,
    actions = undefined
  }: SectionTitleProps = $props();
</script>

<div class="row">
  <svelte:element this={`h${level}`} class="title title--{size}">
    {title}{#if count !== undefined}&nbsp;<span class="count">{count}</span>{/if}
  </svelte:element>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-width: 0;
    min-height: 1.75rem;
  }
  .title {
    min-width: 0;
    overflow-wrap: anywhere;
    font-weight: var(--weight-medium);
  }
  .title--sm {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .title--md {
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
  }
  .count {
    margin-left: 0.25rem;
    color: var(--text-faint);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.5rem;
  }
</style>
