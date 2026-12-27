<script lang="ts">
  import { ItemTile, Widget } from '../lists';
  import { arrivals } from './motion.svelte';
  import type { NeedsAttentionProps } from './types';

  let { items, title = 'Needs attention', arriving = [] }: NeedsAttentionProps = $props();

  const rise = arrivals();
</script>

{#if items.length > 0}
  <Widget {title}>
    <div class="rows">
      {#each items as item (item.id)}
        <a
          class="row"
          class:row--arriving={arriving.includes(item.id)}
          data-attention={item.id}
          href={item.href}
          {@attach rise(() => arriving.includes(item.id))}
        >
          <ItemTile icon={item.icon} image={item.image} />
          <span class="text">
            <span class="name" title={item.title}>{item.title}</span>
            {#if item.reason}<span class="reason" title={item.reason}>{item.reason}</span>{/if}
          </span>
        </a>
      {/each}
    </div>
  </Widget>
{/if}

<style>
  .rows {
    display: flex;
    flex-direction: column;
    margin: 0 -0.5rem -0.5rem;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem;
    border-radius: calc((var(--widget-r) - var(--widget-pad) + 0.5rem) * var(--corner-scale));
    corner-shape: var(--corner);
    color: inherit;
    text-decoration: none;
    transition: background-color var(--dur-fast) ease;
  }
  .row--arriving {
    opacity: 0;
  }
  .row:hover {
    background: var(--bg-hover);
  }
  .row:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.375rem;
    min-width: 0;
  }
  .name,
  .reason {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .name {
    font-size: var(--text-body);
  }
  .reason {
    color: var(--status-error);
    font-size: var(--text-caption);
  }
</style>
