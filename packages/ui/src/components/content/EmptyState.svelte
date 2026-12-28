<script lang="ts">
  import type { EmptyStateProps } from '../../contracts';
  import { appear, vanish } from './flow';

  let {
    title,
    description = undefined,
    icon = undefined,
    children = undefined,
    class: className = ''
  }: EmptyStateProps = $props();

  const said = $derived(description?.trim().replace(/\.$/, '') === title.trim().replace(/\.$/, ''));
</script>

<div class="empty {className}" in:appear out:vanish>
  {#if icon}<div class="icon" aria-hidden="true">{@render icon()}</div>{/if}
  <h3 class="title">{title}</h3>
  {#if description && !said}<p class="desc">{description}</p>{/if}
  {#if children}<div class="action">{@render children()}</div>{/if}
</div>

<style>
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--gap-hint);
    padding: var(--space-12) var(--space-6);
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .icon {
    display: flex;
    margin-bottom: var(--space-2);
    color: var(--text-muted);
  }
  .icon > :global(svg) {
    width: 1.5rem;
    height: 1.5rem;
    stroke-width: 1.75;
  }
  .title {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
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
    gap: var(--gap-related);
    margin-top: var(--space-4);
    flex-wrap: wrap;
    justify-content: center;
  }
</style>
