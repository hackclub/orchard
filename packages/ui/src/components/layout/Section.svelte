<script lang="ts">
  import { swap } from '../content/swap.svelte';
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
      {title}{#if count !== undefined}<span class="count" {@attach swap(() => count)}
          >{count.toLocaleString('en-US')}</span
        >{/if}
    </svelte:element>
    {#if detail}<span class="detail" {@attach swap(() => detail)}>{detail}</span>{/if}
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
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
    min-height: var(--control-sm);
  }
  .title {
    flex-shrink: 0;
    max-width: 100%;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
  }
  .count {
    margin-left: var(--gap-label);
    color: var(--text-muted);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .detail {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-muted);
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
  .content {
    display: flex;
    flex-direction: column;
    gap: var(--gap-card);
    min-width: 0;
  }
</style>
