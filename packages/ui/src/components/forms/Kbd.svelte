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
    flex-shrink: 0;
    white-space: nowrap;
  }
  .kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--space-5);
    height: var(--space-5);
    padding: 0 calc(var(--space-1) * 1.5);
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-muted);
    font-family: inherit;
    font-size: var(--text-kbd);
    font-weight: var(--wt-kbd);
    letter-spacing: var(--track-kbd);
    font-feature-settings: var(--font-features-caps);
    line-height: 1;
  }
  :global(.ui-control) .kbd {
    background: color-mix(in oklab, currentColor 12%, transparent);
    box-shadow: none;
    color: inherit;
  }
  :global(.ui-control:disabled) .kbd {
    background: color-mix(in oklab, currentColor 6%, transparent);
  }
  :global(.ui-textbox) .kbd {
    background: color-mix(in oklab, currentColor 12%, transparent);
    box-shadow: none;
  }
</style>
