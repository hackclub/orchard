<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import { fold } from './motion.svelte';
  import type { DisclosureProps } from './types';

  let {
    title,
    note = undefined,
    size = 'md',
    open = $bindable(false),
    children
  }: DisclosureProps = $props();

  const uid = $props.id();
  const startsClosed = untrack(() => !open);
</script>

<div class="disclosure disclosure--{size}">
  <button
    type="button"
    class="summary"
    aria-expanded={open}
    aria-controls="{uid}-body"
    onclick={() => (open = !open)}
  >
    <span class="chevron" aria-hidden="true"><ChevronRight size={16} /></span>
    <span class="title">{title}</span>
    {#if note}<span class="note">{note}</span>{/if}
  </button>
  <div
    id="{uid}-body"
    class="fold"
    class:fold--closed={startsClosed}
    {@attach fold(() => open, { open: 'glide', close: 'settle' })}
  >
    <div class="body">{@render children()}</div>
  </div>
</div>

<style>
  .disclosure {
    min-width: 0;
  }
  .summary {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    width: calc(100% + 1rem);
    min-height: var(--control-md);
    margin: 0 -0.5rem;
    padding: 0.25rem 0.5rem;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    text-align: start;
    cursor: pointer;
    transition: background-color var(--dur-fast) ease;
  }
  .summary:hover {
    background: color-mix(in oklab, var(--neutral-10) 5%, transparent);
  }
  .summary:active {
    background: color-mix(in oklab, var(--neutral-10) 9%, transparent);
  }
  .summary:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .chevron {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--text-muted);
    transition: transform var(--spring-snap-duration) var(--spring-snap);
  }
  .summary[aria-expanded='true'] .chevron {
    transform: rotate(90deg);
  }
  .title {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .note {
    flex-shrink: 0;
    margin-left: auto;
    padding-left: 0.5rem;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .fold {
    overflow-clip-margin: 0.375rem;
  }
  .fold--closed {
    height: 0;
    overflow: clip;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding-top: 0.75rem;
  }
  .disclosure--lg .summary {
    min-height: var(--control-lg);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
  }
</style>
