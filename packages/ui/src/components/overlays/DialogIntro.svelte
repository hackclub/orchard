<script lang="ts">
  import Icon from '../icons/Icon.svelte';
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

  const Mark = $derived(icon);
</script>

<div class="intro">
  {#if media}
    <div class="media">{@render media()}</div>
  {:else if Mark}
    <span class="icon" data-tone={tone} aria-hidden="true"><Icon icon={Mark} text="title-3" /></span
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
    gap: var(--gap-field);
  }
  .media {
    display: flex;
  }
  .icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: calc(var(--space-1) * 11);
    height: calc(var(--space-1) * 11);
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
  .copy {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
  }
  .title {
    margin: 0;
    font-size: var(--text-title-3);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-headline);
    color: var(--text-default);
    overflow-wrap: anywhere;
  }
  .desc {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: var(--text-callout);
    line-height: var(--lh-body);
    color: var(--text-muted);
    text-wrap: pretty;
  }
  .desc :global(strong) {
    color: var(--text-default);
    font-weight: var(--weight-semibold);
  }
  .desc :global(code) {
    font-family: var(--font-mono);
    font-size: var(--text-code-inline);
    color: var(--text-default);
  }
</style>
