<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ArrowDownRight, ArrowRight, ArrowUpRight } from '@lucide/svelte';
  import { swap } from '../content/swap.svelte';
  import { tip } from '../overlays/tip.svelte';
  import { changeText, deltaOf } from './chart-data';
  import type { DeltaChipProps } from './types';

  let {
    value,
    previous,
    format = String,
    better = 'neither',
    label = undefined,
    size = 'md',
    class: className = ''
  }: DeltaChipProps = $props();

  const ICONS = { up: ArrowUpRight, down: ArrowDownRight, flat: ArrowRight };

  const delta = $derived(deltaOf(value, previous));
  const tone = $derived(
    !delta || delta.direction === 'flat' || better === 'neither'
      ? 'neutral'
      : delta.direction === better
        ? 'success'
        : 'error'
  );
  const text = $derived(delta ? changeText(delta, format) : '');
  const spoken = $derived(
    delta
      ? `${delta.direction === 'flat' ? 'No change' : `${delta.direction === 'up' ? 'Up' : 'Down'} ${text}`}${label ? ` from ${label}` : ''}`
      : ''
  );
</script>

{#if delta && previous !== null}
  {@const Mark = ICONS[delta.direction]}
  <span
    class="delta delta--{tone} delta--{size} {className}"
    {@attach tip(() =>
      previous === null ? null : label ? `${format(previous)}, ${label}` : format(previous)
    )}
  >
    <Icon icon={Mark} text={size === 'sm' ? 'micro' : 'footnote'} />
    <span aria-hidden="true" {@attach swap(() => text)}>{text}</span>
    <span class="spoken">{spoken}</span>
  </span>
{/if}

<style>
  .delta {
    --tone: var(--text-muted);
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.125rem;
    height: 1.25rem;
    padding: 0 0.375rem 0 0.25rem;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: color-mix(in oklab, var(--tone) 12%, transparent);
    color: var(--tone);
    font-size: var(--text-footnote);
    font-variant-numeric: tabular-nums;
    font-weight: var(--weight-medium);
    line-height: var(--lh-callout);
    white-space: nowrap;
    transition: color var(--fade-color) var(--curve-out);
    --rond: var(--rond-data);
  }
  .delta--sm {
    height: 1rem;
    padding: 0;
    background: none;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .delta--success {
    --tone: var(--status-success);
  }
  .delta--error {
    --tone: var(--status-error);
  }
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
