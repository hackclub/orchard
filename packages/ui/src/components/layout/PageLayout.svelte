<script lang="ts">
  import type { PageLayoutProps } from './types';

  let {
    width = 'grid',
    density = undefined,
    flush = false,
    header = undefined,
    children,
    class: className = ''
  }: PageLayoutProps = $props();
</script>

<div
  class="page page--{width} {className}"
  class:page--flush={flush}
  class:page--compact={density === 'compact'}
  class:page--comfortable={density === 'comfortable'}
>
  {#if header}<div class="head">{@render header()}</div>{/if}
  <div class="body">{@render children()}</div>
</div>

<style>
  .page {
    --page-w: 84rem;
    container: page / inline-size;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: 100%;
    min-width: 0;
    max-width: calc(var(--page-w) + var(--page-gutter) * 2);
    margin-inline: auto;
    padding: var(--space-4) var(--page-gutter) var(--gap-page-end);
  }
  .page--form {
    --page-w: 48rem;
  }
  .page--flush {
    max-width: var(--page-w);
    padding: 0;
  }
  .page--compact,
  :global([data-layout-density='compact']) .page:not(.page--comfortable) {
    --row-menu: 2rem;
    --row-table: 2rem;
    --row-list: 2.25rem;
    --row-list-lg: 3rem;
    --inset-card: max(var(--space-3), round(up, calc(var(--radius-card) * 0.5), var(--space-1)));
    --card-pad: var(--inset-card);
    --card-pad-sm: var(--inset-card);
  }
  @media (pointer: coarse) {
    .page--compact,
    :global([data-layout-density='compact']) .page:not(.page--comfortable) {
      --row-menu: 2.75rem;
      --row-table: 2.75rem;
      --row-list: 3rem;
      --row-list-lg: 3.5rem;
    }
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: var(--gap-group);
    min-width: 0;
  }
</style>
