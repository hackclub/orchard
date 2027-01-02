<script lang="ts">
  import type { ItemLabelProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    title,
    detail = undefined,
    leading = undefined,
    mono = false,
    wrap = false,
    done = false
  }: ItemLabelProps = $props();
</script>

<span class="item" class:item--wrap={wrap} class:item--done={done}>
  {#if leading}<span class="lead">{@render leading()}</span>{/if}
  <span class="text">
    <span class="title" class:title--mono={mono} {@attach tip(() => (wrap ? undefined : title))}
      >{title}</span
    >
    {#if typeof detail === 'function'}
      <span class="detail">{@render detail()}</span>
    {:else if detail}
      <span class="detail" {@attach tip(() => (wrap ? undefined : detail))}>{detail}</span>
    {/if}
  </span>
</span>

<style>
  .item {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
    padding-block: calc(var(--space-1) * 2.5);
  }
  .lead {
    display: inline-flex;
    flex-shrink: 0;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) / 2);
    min-width: 0;
  }
  .title,
  .detail {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .item--wrap :is(.title, .detail) {
    overflow: visible;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .title {
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
    text-decoration: line-through transparent;
    transition:
      color var(--fade-color) var(--curve-out),
      text-decoration-color var(--fade-color) var(--curve-out);
  }
  .item--done .title {
    color: var(--text-muted);
    text-decoration-color: currentColor;
  }
  .title--mono {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-footnote);
  }
  .detail {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
</style>
