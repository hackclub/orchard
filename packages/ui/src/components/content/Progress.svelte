<script lang="ts">
  import type { ProgressProps } from '../../contracts';
  import { fade } from './flow';
  import { swap } from './swap.svelte';

  let {
    value = null,
    max = 100,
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
  class="progress progress--{size} progress--{tone} {className}"
  class:progress--delayed={delay > 0}
  style:--delay={delay > 0 ? `${delay}ms` : undefined}
>
  {#if showHead}
    <div class="head">
      <span class="label" title={label}>{label}</span>
      {#if detail}
        <span class="value" title={detail} {@attach swap(() => detail)}>{detail}</span>
      {:else if showValue && !indeterminate}
        <span class="value value--percent" {@attach swap(() => percent)}>{percent}%</span>
      {/if}
    </div>
  {/if}
  <div
    class="track"
    role="progressbar"
    aria-label={label ?? 'Progress'}
    aria-valuemin={indeterminate ? undefined : 0}
    aria-valuemax={indeterminate ? undefined : 100}
    aria-valuenow={indeterminate ? undefined : percent}
    aria-valuetext={detail}
    aria-busy={indeterminate || undefined}
  >
    {#if indeterminate}
      <span class="sweep" data-motion="progress" in:fade out:fade></span>
    {:else}
      <span class="fill" style:--ratio={ratio} in:fade out:fade></span>
    {/if}
  </div>
</div>

<style>
  .progress {
    --bar: var(--space-1);
    --tone: var(--accent);
    display: flex;
    flex-direction: column;
    gap: var(--gap-label);
    min-width: 0;
  }
  .progress--delayed {
    animation: progress-appear 1ms linear both;
    animation-delay: var(--delay) !important;
  }
  .progress--sm {
    --bar: 0.125rem;
  }
  .progress--lg {
    --bar: var(--space-2);
  }
  .progress--neutral {
    --tone: var(--neutral-8);
  }
  .progress--success {
    --tone: var(--status-success-solid);
  }
  .progress--warning {
    --tone: var(--status-warning-solid);
  }
  .progress--error {
    --tone: var(--status-error-solid);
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
  .track {
    position: relative;
    height: var(--bar);
    border-radius: var(--radius-pill);
    background: var(--bg-active);
    overflow: hidden;
    isolation: isolate;
  }
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -100%;
    width: 200%;
    border-radius: inherit;
    background: var(--tone);
    transform: translateX(calc((var(--ratio) - 1) * 50%));
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      background-color var(--fade-color) var(--curve-out);
  }
  .sweep {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 40%;
    border-radius: inherit;
    background: linear-gradient(
      90deg,
      color-mix(in oklab, var(--tone) 0%, transparent),
      var(--tone) 30%,
      var(--tone) 70%,
      color-mix(in oklab, var(--tone) 0%, transparent)
    );
    animation: progress-sweep 1.5s cubic-bezier(0.45, 0, 0.35, 1) infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .sweep {
      width: 100%;
      background: var(--tone);
      animation: progress-pulse 1.4s ease-in-out infinite alternate;
      animation-duration: 1.4s !important;
    }
  }
  @keyframes progress-appear {
    from {
      visibility: hidden;
    }
  }
  @keyframes progress-pulse {
    from {
      opacity: 0.35;
    }
  }
  @keyframes progress-sweep {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(250%);
    }
  }
</style>
