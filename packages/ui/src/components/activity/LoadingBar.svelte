<script lang="ts">
  import Meter from '../content/Meter.svelte';
  import type { LoadingBarProps } from './types';

  let {
    value = null,
    label = undefined,
    labelHidden = false,
    detail = undefined,
    tone = 'neutral',
    delay = 300,
    class: className = ''
  }: LoadingBarProps = $props();

  let shown = $state(false);

  $effect(() => {
    const timer = setTimeout(() => (shown = true), delay);
    return () => clearTimeout(timer);
  });

  const ratio = $derived(value == null ? null : Math.min(1, Math.max(0, value || 0)));
  const done = $derived(ratio === 1);
  const reading = $derived(ratio === null ? undefined : detail);
  const showLabel = $derived(!!label && !labelHidden);
</script>

<div
  class="ui-loadbar {className}"
  class:ui-loadbar--shown={shown}
  role="progressbar"
  aria-label={label ?? 'Loading'}
  aria-valuemin={ratio === null ? undefined : 0}
  aria-valuemax={ratio === null ? undefined : 100}
  aria-valuenow={ratio === null ? undefined : Math.round(ratio * 100)}
  aria-valuetext={reading}
  aria-busy={!done}
>
  {#if showLabel || reading}
    <div class="text">
      {#if showLabel}<span class="label" title={label}>{label}</span>{/if}
      {#if reading}<span class="detail">{reading}</span>{/if}
    </div>
  {/if}
  <Meter value={ratio} {tone} working={!done && tone !== 'error'} settle />
</div>

<style>
  .ui-loadbar {
    display: flex;
    flex-direction: column;
    gap: var(--gap-label);
    width: 100%;
    min-width: 0;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .ui-loadbar--shown {
    opacity: 1;
  }
  .text {
    display: flex;
    align-items: baseline;
    gap: var(--gap-row);
    min-width: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .label,
  .detail {
    padding-block: 0.3em;
    margin-block: -0.3em;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
  }
  .label {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    color: var(--text-default);
  }
  .detail {
    flex-shrink: 0;
    margin-left: auto;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
</style>
