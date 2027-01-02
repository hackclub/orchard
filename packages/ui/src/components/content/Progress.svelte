<script lang="ts">
  import { tip } from '../overlays/tip.svelte';
  import type { ProgressProps } from '../../contracts';
  import NumberRoll from './NumberRoll.svelte';
  import ProgressTrack from './ProgressTrack.svelte';
  import { swap } from './swap.svelte';

  let {
    value = null,
    max = 100,
    working = false,
    marker = undefined,
    size = 'md',
    tone = 'accent',
    label = undefined,
    labelHidden = false,
    showValue = false,
    detail = undefined,
    delay = 0,
    class: className = ''
  }: ProgressProps = $props();

  const indeterminate = $derived(value == null);
  const share = $derived(max > 0 ? (value ?? 0) / max : 0);
  const ratio = $derived(Number.isNaN(share) ? 0 : Math.min(1, Math.max(0, share)));
  const percent = $derived(Math.round(ratio * 100));
  const showHead = $derived(!!label && !labelHidden);
</script>

<div
  class="progress progress--{size} {className}"
  class:progress--delayed={delay > 0}
  style:--delay={delay > 0 ? `${delay}ms` : undefined}
>
  {#if showHead}
    <div class="head">
      <span class="label" {@attach tip(() => label)}>{label}</span>
      {#if detail && !indeterminate}
        <span class="value" {@attach tip(() => detail)} {@attach swap(() => detail)}>{detail}</span>
      {:else if showValue && !indeterminate}
        <span class="value value--percent"><NumberRoll value="{percent}%" /></span>
      {/if}
    </div>
  {/if}
  <div
    role="progressbar"
    aria-label={label ?? 'Progress'}
    aria-valuemin={indeterminate ? undefined : 0}
    aria-valuemax={indeterminate ? undefined : 100}
    aria-valuenow={indeterminate ? undefined : percent}
    aria-valuetext={indeterminate ? undefined : detail}
    aria-busy={indeterminate || undefined}
  >
    <ProgressTrack
      value={indeterminate ? null : ratio}
      {tone}
      {working}
      marker={marker === undefined ? undefined : marker / max}
    />
  </div>
</div>

<style>
  .progress {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
  }
  .progress--delayed {
    animation: progress-appear 1ms linear both;
    animation-delay: var(--delay) !important;
  }
  .progress--sm {
    --track-height: calc(var(--progress-height) / 2);
  }
  .progress--lg {
    --track-height: calc(var(--progress-height) * 1.5);
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--gap-card);
    min-width: 0;
  }
  .label {
    display: block;
    min-width: 0;
    overflow-x: clip;
    padding-block: 0.3em;
    margin-block: -0.3em;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-default);
    white-space: nowrap;
    text-overflow: ellipsis;
    text-box: trim-both cap alphabetic;
  }
  .value {
    display: block;
    flex-shrink: 1;
    min-width: 0;
    overflow-x: clip;
    padding-block: 0.3em;
    margin-block: -0.3em;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-box: trim-both cap alphabetic;
  }
  .value--percent {
    flex-shrink: 0;
  }
  @keyframes progress-appear {
    from {
      visibility: hidden;
    }
  }
</style>
