<script lang="ts">
  import Figure from './Figure.svelte';
  import { capacityTone } from './capacity';
  import type { RingProps } from './types';

  let {
    value,
    max = 100,
    size = 48,
    thickness = undefined,
    tone = 'neutral',
    label = undefined,
    labelHidden = false,
    detail = undefined,
    showValue = true,
    children = undefined,
    class: className = ''
  }: RingProps = $props();

  const share = $derived(value === null || max <= 0 ? null : Math.max(0, value / max));
  const ratio = $derived(Math.min(1, share ?? 0));
  const percent = $derived(share === null ? null : Math.round(share * 100));
  const shown = $derived(tone === 'auto' ? capacityTone(share ?? 0) : tone);
  const stroke = $derived(thickness ?? Math.max(3, Math.round(size / 11)));
  const radius = $derived((size - stroke) / 2);
  const step = $derived(size < 56 ? 'sm' : size < 80 ? 'md' : 'lg');
</script>

<div class="gauge gauge--{shown} {className}">
  <div
    class="dial"
    style:width="{size}px"
    style:height="{size}px"
    role="meter"
    aria-label={label ?? 'Usage'}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(ratio * 100)}
    aria-valuetext={percent === null
      ? 'Not measured'
      : [`${percent}%`, detail].filter(Boolean).join(', ')}
  >
    <svg width={size} height={size} viewBox="0 0 {size} {size}" aria-hidden="true">
      <circle
        class="track"
        class:track--missing={share === null}
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke-width={stroke}
      />
      <circle
        class="arc"
        class:arc--none={ratio === 0}
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke-width={stroke}
        pathLength="100"
        style:stroke-dashoffset={100 - ratio * 100}
      />
    </svg>
    {#if children}
      <span class="center">{@render children()}</span>
    {:else if showValue && size >= 40}
      <span class="center center--{step}" aria-hidden="true"
        >{#if percent === null}–{:else}<Figure text={String(percent)} /><span class="unit">%</span
          >{/if}</span
      >
    {/if}
  </div>
  {#if (label && !labelHidden) || detail}
    <div class="caption">
      {#if label && !labelHidden}<span class="label">{label}</span>{/if}
      {#if detail}<span class="detail">{detail}</span>{/if}
    </div>
  {/if}
</div>

<style>
  .gauge {
    --tone: var(--accent);
    display: inline-flex;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
    max-width: 100%;
  }
  .gauge--neutral {
    --tone: var(--neutral-8);
  }
  .gauge--success {
    --tone: var(--status-success-solid);
  }
  .gauge--warning {
    --tone: var(--status-warning-solid);
  }
  .gauge--error {
    --tone: var(--status-error-solid);
  }
  .dial {
    display: grid;
    flex-shrink: 0;
    place-items: center;
  }
  .dial > * {
    grid-area: 1 / 1;
  }
  svg {
    display: block;
    transform: rotate(-90deg);
  }
  .track,
  .arc {
    fill: none;
  }
  .track {
    stroke: var(--bg-active);
  }
  .track--missing {
    stroke: var(--border-strong);
    stroke-dasharray: 2 4;
  }
  .arc {
    stroke: var(--tone);
    stroke-dasharray: 100 100;
    stroke-linecap: round;
    transition:
      stroke var(--fade-color) var(--curve-out),
      opacity var(--fade-in) var(--curve-out),
      stroke-dashoffset var(--spring-glide-duration) var(--spring-glide);
  }
  .arc--none {
    opacity: 0;
  }
  .center {
    display: flex;
    align-items: baseline;
    color: var(--text-default);
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    line-height: 1;
  }
  .center--sm {
    font-size: var(--text-micro);
  }
  .center--md {
    font-size: var(--text-headline);
  }
  .center--lg {
    font-size: var(--text-title-2);
  }
  .unit {
    color: var(--text-muted);
    font-size: var(--text-micro);
    font-weight: var(--weight-medium);
  }
  .caption {
    display: flex;
    flex-direction: column;
    gap: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .label {
    color: var(--text-default);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    line-height: var(--lh-body);
  }
  .detail {
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    line-height: var(--lh-callout);
  }
  :global(html.motion-reduce) .arc {
    transition-property: stroke, opacity;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .arc {
      transition-property: stroke, opacity;
    }
  }
</style>
