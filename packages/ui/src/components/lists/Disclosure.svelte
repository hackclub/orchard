<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ChevronRight } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { fold } from './motion.svelte';
  import type { DisclosureProps } from './types';
  import { tip } from '../overlays/tip.svelte';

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
    data-lift="row"
    aria-expanded={open}
    aria-controls="{uid}-body"
    onclick={() => (open = !open)}
  >
    <span class="chevron" aria-hidden="true"><Icon icon={ChevronRight} text="body" /></span>
    <span class="title">{title}</span>
    {#if note}<span class="note" data-allow-clip {@attach tip(() => note)}>{note}</span>{/if}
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
    gap: var(--gap-control-sm);
    width: calc(100% + var(--space-4));
    min-height: var(--control-md);
    margin: 0 calc(var(--space-2) * -1);
    padding: var(--space-1) var(--space-2);
    border: none;
    border-radius: var(--radius-row);
    corner-shape: var(--corner-capsule);
    background: none;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    text-align: start;
    cursor: pointer;
  }
  .chevron {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--text-muted);
    transition: transform calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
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
    max-width: 50%;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin-left: auto;
    padding-left: var(--gap-related);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .fold {
    overflow-clip-margin: var(--space-2);
  }
  .fold--closed {
    height: 0;
    overflow: clip;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: var(--gap-field);
    padding-top: var(--space-3);
  }
  .disclosure--lg .summary {
    gap: var(--gap-control);
    min-height: calc(var(--control-md) + var(--space-1));
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
  }
  .disclosure--lg .chevron {
    color: var(--text-faint);
  }
  .disclosure--lg .note {
    margin-left: var(--space-1);
    padding-left: 0;
    color: var(--text-faint);
  }
  .disclosure--lg .body {
    padding-top: var(--space-2);
  }
</style>
