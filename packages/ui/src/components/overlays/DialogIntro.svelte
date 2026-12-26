<script lang="ts">
  import { ui } from '../../config.svelte';
  import type { DialogIntroProps } from './types';

  let {
    id = undefined,
    title,
    description = undefined,
    icon = undefined,
    media = undefined,
    tone = 'accent',
    children = undefined
  }: DialogIntroProps = $props();

  const Icon = $derived(icon);
</script>

<div class="intro">
  {#if media}
    <div class="media">{@render media()}</div>
  {:else if Icon}
    <span class="icon" data-tone={tone} aria-hidden="true"
      ><Icon size={ui.refined ? 24 : 20} /></span
    >
  {/if}
  <div class="copy">
    <h2 class="title" {id}>{title}</h2>
    {#if typeof description === 'string'}
      <p class="desc">{description}</p>
    {:else if description}
      <div class="desc">{@render description()}</div>
    {/if}
    {#if children}<div class="desc">{@render children()}</div>{/if}
  </div>
</div>

<style>
  .intro {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .media {
    display: flex;
  }
  .icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: calc(var(--radius-md) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--accent-solid) 12%, transparent);
    color: var(--accent-9);
  }
  .icon[data-tone='error'] {
    background: var(--status-error-bg);
    color: var(--status-error);
  }
  .icon[data-tone='warning'] {
    background: var(--status-warning-bg);
    color: var(--status-warning);
  }
  .icon[data-tone='success'] {
    background: var(--status-success-bg);
    color: var(--status-success);
  }
  .icon[data-tone='info'] {
    background: var(--status-info-bg);
    color: var(--status-info);
  }
  .icon[data-tone='progress'] {
    background: var(--status-progress-bg);
    color: var(--status-progress);
  }
  .icon[data-tone='neutral'] {
    background: var(--fill-quiet);
    color: var(--text-muted);
  }
  :global(:where(html.ui-refined)) .icon.icon[data-tone] {
    width: auto;
    height: auto;
    background: none;
  }
  :global(:where(html.ui-refined)) .icon.icon[data-tone='error'] {
    color: var(--red-9);
  }
  .copy {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
  }
  .title {
    font-size: calc(var(--text-headline) * 1.125);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-headline);
    color: var(--text-default);
    overflow-wrap: anywhere;
  }
  .desc {
    overflow-wrap: anywhere;
    font-size: var(--text-callout);
    line-height: 1.25rem;
    color: var(--text-muted);
    text-wrap: pretty;
  }
  .desc :global(strong) {
    color: var(--text-default);
    font-weight: var(--weight-semibold);
  }
  .desc :global(code) {
    font-family: var(--font-mono);
    font-size: 0.92em;
    color: var(--text-default);
  }
</style>
