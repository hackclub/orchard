<script lang="ts">
  import type { ListProps } from './types';

  let { inset = true, label = undefined, class: className = '', children }: ListProps = $props();
</script>

<div class="list {className}" class:list--inset={inset} role="list" aria-label={label}>
  {@render children()}
</div>

<style>
  .list {
    --list-r: var(--section-r, var(--radius-card));
    --list-gap: 0.375rem;
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding-bottom: 0.25rem;
  }
  .list--inset {
    padding-top: 0.25rem;
    border-radius: calc(var(--list-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
</style>
