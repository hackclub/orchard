<script lang="ts">
  import { flowIn, flowOut, sized } from '../content/flow';
  import type { WidgetProps } from './types';

  let {
    title = undefined,
    meta = undefined,
    fill = false,
    class: className = '',
    children
  }: WidgetProps = $props();
</script>

<section
  class="widget {className}"
  class:widget--fill={fill}
  aria-label={title}
  in:flowIn
  out:flowOut
  {@attach !fill && sized()}
>
  {#if title || meta}
    <header class="head">
      {#if title}<h2 class="title">{title}</h2>{/if}
      {#if meta}
        <div class="meta">
          {#if typeof meta === 'string'}{meta}{:else}{@render meta()}{/if}
        </div>
      {/if}
    </header>
  {/if}
  {#if fill}
    <div class="fill">{@render children()}</div>
  {:else}
    {@render children()}
  {/if}
</section>

<style>
  .widget {
    --widget-r: var(--radius-widget);
    --widget-pad: var(--card-pad);
    --widget-title-gap: var(--gap-row);
    --widget-control-shift: calc(var(--widget-r) - var(--radius-control-sm) - var(--widget-pad));
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--widget-title-gap);
    min-width: 0;
    padding: var(--widget-pad);
    border-radius: calc(var(--widget-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .widget--fill {
    flex: 1 1 auto;
    min-height: 0;
  }
  .fill {
    flex: 1 1 auto;
    min-height: 0;
    margin: calc(var(--space-1) * -1) calc(var(--widget-pad) * -1) calc(var(--widget-pad) * -1);
    padding: var(--space-1) var(--widget-pad) var(--widget-pad);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-row);
  }
  .head:not(:has(:global(.button))) {
    align-items: baseline;
  }
  .title {
    min-width: 0;
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
    overflow-wrap: anywhere;
  }
  .meta {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-hint);
    margin-left: auto;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .meta:has(:global(.button)) {
    margin-block: var(--widget-control-shift) calc(var(--space-1) * -1);
    margin-right: var(--widget-control-shift);
  }
</style>
