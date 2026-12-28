<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="label" role="none">{@render children()}</div>

<style>
  .label {
    padding: var(--space-3) var(--float-item-px) var(--space-2);
    color: var(--material-text-muted, var(--text-muted));
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-medium);
    text-box: trim-both cap alphabetic;
    user-select: none;
  }
  .label:first-child {
    padding-top: var(--space-2);
  }
</style>
