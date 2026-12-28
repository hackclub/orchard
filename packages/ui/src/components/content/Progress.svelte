<script lang="ts">
  import type { ProgressProps } from '../../contracts';
  import { shareOf } from './share.svelte';
  import Track from './Track.svelte';
  import TrackHead from './TrackHead.svelte';

  let {
    value = null,
    max = 100,
    size = 'md',
    tone = 'neutral',
    label = undefined,
    labelHidden = false,
    showValue = false,
    detail = undefined,
    working = false,
    marker = undefined,
    delay = 0,
    class: className = ''
  }: ProgressProps = $props();

  const indeterminate = $derived(value == null);
  const ratio = $derived(shareOf(value, max));
  const percent = $derived(Math.round(ratio * 100));
</script>

<div
  class="progress {className}"
  class:progress--delayed={delay > 0}
  style:--delay={delay > 0 ? `${delay}ms` : undefined}
>
  {#if label && !labelHidden}
    <TrackHead
      {label}
      detail={indeterminate ? undefined : detail}
      percent={showValue && !indeterminate ? percent : undefined}
    />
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
    <Track
      value={indeterminate ? null : ratio}
      {size}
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
    gap: var(--gap-hint);
    min-width: 0;
  }
  .progress--delayed {
    animation: progress-appear 1ms linear both;
    animation-delay: var(--delay) !important;
  }
  @keyframes progress-appear {
    from {
      visibility: hidden;
    }
  }
</style>
