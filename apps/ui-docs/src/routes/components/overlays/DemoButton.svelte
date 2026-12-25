<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  let {
    primary = false,
    children,
    ...rest
  }: { primary?: boolean; children: Snippet } & HTMLButtonAttributes = $props();
</script>

<button type="button" class="demo" class:demo--primary={primary} {...rest}>
  {@render children()}
</button>

<style>
  .demo {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    max-width: 100%;
    height: 2.25rem;
    padding: 0 0.875rem;
    border: 1px solid var(--border-default);
    border-radius: 999px;
    background: var(--bg-surface);
    color: var(--text-default);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease-out);
  }
  .demo:hover {
    background: var(--bg-hover);
  }
  .demo[aria-expanded='true'] {
    background: var(--bg-active);
  }
  .demo--primary {
    border-color: transparent;
    background: var(--accent-solid);
    color: var(--on-solid);
  }
  .demo--primary:hover {
    background: var(--accent-solid-hover);
  }
</style>
