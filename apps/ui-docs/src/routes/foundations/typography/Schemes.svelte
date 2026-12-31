<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="schemes">
  {#each ['light', 'dark'] as scheme (scheme)}
    <div
      class="panel"
      data-surface="card"
      data-scheme={scheme}
      role="group"
      aria-label={scheme === 'light' ? 'Light' : 'Dark'}
    >
      {@render children()}
    </div>
  {/each}
</div>

<style>
  .schemes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
    gap: var(--gap-card);
  }
  .panel {
    box-sizing: border-box;
    min-width: 0;
    padding: var(--space-6);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
    color: var(--text-default);
    font-weight: var(--weight-regular);
  }
</style>
