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
    <Icon icon={Mark} text={size === 'sm' ? 'micro' : 'caption'} />
    <span aria-hidden="true" {@attach swap(() => text)}>{text}</span>
    <span class="spoken">{spoken}</span>
  </span>
{/if}

<style>
  .delta {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-hint);
    height: 1.25rem;
    padding: 0 var(--gap-control-sm);
    border-radius: calc(var(--radius-row) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    font-weight: var(--weight-medium);
    line-height: 1;
    white-space: nowrap;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
    --rond: var(--rond-data);
  }
  .delta--success {
    background: var(--green-3);
    color: var(--green-9);
  }
  .delta--error {
    background: var(--red-3);
    color: var(--red-9);
  }
  .delta--sm {
    height: 1rem;
    padding: 0;
    background: none;
    line-height: var(--lh-caption);
  }
  .delta--sm.delta--success {
    color: var(--status-success);
  }
  .delta--sm.delta--error {
    color: var(--status-error);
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
