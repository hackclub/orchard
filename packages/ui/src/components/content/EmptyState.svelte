<script lang="ts">
  import type { EmptyStateProps } from '../../contracts';

  let {
    title,
    description = undefined,
    icon = undefined,
    children = undefined,
    class: className = ''
  }: EmptyStateProps = $props();
</script>

<div class="empty {className}">
  {#if icon}<div class="icon" aria-hidden="true">{@render icon()}</div>{/if}
  <h3 class="title">{title}</h3>
  {#if description}<p class="desc">{description}</p>{/if}
  {#if children}<div class="action">{@render children()}</div>{/if}
</div>

<style>
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 3rem 1.5rem;
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .icon {
    display: flex;
    place-items: center;
    width: auto;
    height: auto;
    margin-bottom: 0.5rem;
    border-radius: 0;
    corner-shape: var(--corner);
    background: none;
    color: var(--text-faint);
  }
  .title {
    --rond: var(--rond-hero);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
    color: var(--text-default);
  }
  .desc {
    max-width: 44ch;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    color: var(--text-muted);
  }
  .action {
    display: flex;
    gap: 0.5rem;
    margin-top: 1rem;
    flex-wrap: wrap;
    justify-content: center;
  }
</style>
