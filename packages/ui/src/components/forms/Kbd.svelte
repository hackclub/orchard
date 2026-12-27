<script lang="ts">
  import type { KbdProps } from '../../contracts';

  let { keys, class: className = '' }: KbdProps = $props();
  const list = $derived(Array.isArray(keys) ? keys : [keys]);
</script>

<span class="kbds {className}">
  {#each list as key, i (i)}<kbd class="kbd">{key}</kbd>{/each}
</span>

<style>
  .kbds {
    display: inline-flex;
    gap: calc(var(--space-1) / 2);
  }
  .kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--space-5);
    height: var(--space-5);
    padding: 0 var(--space-1);
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow:
      inset 0 0 0 1px var(--border-default),
      inset 0 -1px 0 var(--border-default);
    color: var(--text-muted);
    font-family: inherit;
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: 1;
  }
  :global(:where(html.ui-refined)) .kbds {
    flex-shrink: 0;
    white-space: nowrap;
  }
</style>
