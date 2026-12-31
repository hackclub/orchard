<script lang="ts">
  import { swap } from '../content/swap.svelte';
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
    {title}{#if count !== undefined}&nbsp;<span class="count" {@attach swap(() => count)}
        >{count.toLocaleString('en-US')}</span
      >{/if}
  </svelte:element>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-card);
    min-width: 0;
  }
  .row:has(> .actions) {
    min-height: var(--control-sm);
  }
  .row:has(+ :global(.list--inset)),
  .row:has(+ :global([data-shape] > .real > .list--inset)) {
    padding-inline: var(--card-pad);
  }
  .title {
    min-width: 0;
    overflow-wrap: anywhere;
    font-weight: var(--weight-medium);
  }
  .title--sm {
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .title--md {
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
  }
  .count {
    margin-left: var(--gap-hint);
    color: var(--text-faint);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-related);
  }
</style>
