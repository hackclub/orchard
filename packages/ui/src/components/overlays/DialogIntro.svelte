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
    <span class="icon" data-tone={tone} aria-hidden="true"
      ><Icon icon={Mark} text="title-2" weight="regular" /></span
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
    color: var(--text-link);
  }
  .icon[data-tone='error'] {
    color: var(--status-error);
  }
  .icon[data-tone='warning'] {
    color: var(--status-warning);
  }
  .icon[data-tone='success'] {
    color: var(--status-success);
  }
  .icon[data-tone='info'] {
    color: var(--status-info);
  }
  .icon[data-tone='progress'] {
    color: var(--status-progress);
  }
  .icon[data-tone='neutral'] {
    color: var(--material-text-muted, var(--text-muted));
  }
  .copy {
    display: flex;
    flex-direction: column;
    gap: var(--gap-hint);
    min-width: 0;
  }
  .title {
    margin: 0;
    font-size: var(--text-title-2);
    line-height: var(--lh-title-2);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title-2);
    color: inherit;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  .desc {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--material-text-muted, var(--text-muted));
    text-wrap: pretty;
  }
  .desc :global(strong) {
    color: var(--material-text, var(--text-default));
    font-weight: var(--weight-semibold);
  }
  .desc :global(code) {
    font-family: var(--font-mono);
    font-size: 0.92em;
    color: var(--material-text, var(--text-default));
  }
</style>
