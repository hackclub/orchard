<script lang="ts">
  import { swap } from '../content/swap.svelte';
  import { fullText } from '../forms/internal/clipped';
  import type { SectionProps } from './types';

  let {
    title,
    level = 2,
    count = undefined,
    detail = undefined,
    actions = undefined,
    children,
    class: className = ''
  }: SectionProps = $props();

  const id = $props.id();
</script>

<section class="section {className}" aria-labelledby="{id}-title">
  <div class="head">
    <svelte:element this={`h${level}`} id="{id}-title" class="title">
      <span class="name" data-truncates {@attach fullText}>{title}</span
      >{#if count !== undefined}<span class="count" {@attach swap(() => count)}
          >{count.toLocaleString('en-US')}</span
        >{/if}
    </svelte:element>
    {#if detail}<span class="detail" data-allow-clip {@attach swap(() => detail)}>{detail}</span
      >{/if}
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
  </div>
  <div class="content">{@render children()}</div>
</section>

<style>
  .section {
    display: flex;
    flex-direction: column;
    gap: var(--gap-row);
    min-width: 0;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    min-width: 0;
    min-height: var(--control-sm);
  }
  .title {
    display: flex;
    flex: 1 1 6rem;
    align-items: baseline;
    min-width: 0;
    max-width: max-content;
    margin: 0;
    white-space: nowrap;
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .count {
    flex-shrink: 0;
    margin-left: var(--gap-related);
    color: var(--text-faint);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .detail {
    flex: 1 1 6rem;
    max-width: max-content;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin-left: auto;
    color: var(--text-faint);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-related);
    margin-left: auto;
  }
  .detail + .actions {
    margin-left: 0;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: var(--gap-card);
    min-width: 0;
  }
</style>
