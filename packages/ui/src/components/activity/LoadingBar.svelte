<script lang="ts">
  import { tip } from '../overlays/tip.svelte';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { swap } from '../content/swap.svelte';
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

  const percent = $derived(
    value == null ? null : Math.round(Math.min(1, Math.max(0, value)) * 100)
  );
  const fact = $derived(percent == null ? undefined : detail);
  const failed = $derived(tone === 'error');
  const busy = $derived(!failed && percent !== 100);
  const named = $derived(!!label && !labelHidden);
</script>

<div
  class="ui-loadbar {className}"
  class:ui-loadbar--shown={shown}
  role="progressbar"
  aria-label={label ?? 'Loading'}
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={percent ?? undefined}
  aria-valuetext={fact}
  aria-busy={busy}
>
  {#if named || fact}
    <div class="text">
      {#if named}<span class="label" {@attach tip(() => label)}>{label}</span>{/if}
      {#if fact}<span class="detail" {@attach swap(() => fact)}>{fact}</span>{/if}
    </div>
  {/if}
  <ProgressTrack value={failed ? (value ?? 0) : value} {tone} working={busy} />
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
    position: relative;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--gap-row);
    min-width: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .label,
  .detail {
    overflow-x: clip;
    padding-block: 0.3em;
    margin-block: -0.3em;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
  }
  .label {
    min-width: 0;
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
