<script lang="ts">
  import Figure from './Figure.svelte';
  import ProgressTrack from '../content/ProgressTrack.svelte';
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

  const share = $derived(
    value === null || max <= 0 || !Number.isFinite(value / max) ? null : Math.max(0, value / max)
  );
  const ratio = $derived(Math.min(1, share ?? 0));
  const percent = $derived(share === null ? null : Math.round(share * 100));
  const shown = $derived(tone === 'auto' ? capacityTone(share ?? 0) : tone);
  const stroke = $derived(thickness ?? Math.max(3, Math.round(size / 11)));
  const type = $derived(Math.max(10, Math.round(size * 0.27)));
  const unit = $derived(Math.round(type * 62) / 100);
</script>

<div class="gauge {className}">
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
    <ProgressTrack shape="ring" value={ratio} tone={shown} {size} thickness={stroke} />
    {#if children}
      <span class="center">{@render children()}</span>
    {:else if showValue && size >= 40}
      <span class="center" style:font-size="{type}px" aria-hidden="true"
        ><span class="num"
          >{#if percent === null}–{:else}<Figure text={String(percent)} /><span
              class="unit"
              style:font-size="{unit}px">%</span
            >{/if}</span
        ></span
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
    display: inline-flex;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
    max-width: 100%;
  }
  .dial {
    --progress-well: var(--bg-active);
    --progress-neutral: var(--neutral-8);
    display: grid;
    flex-shrink: 0;
    place-items: center;
  }
  .dial > :global(*) {
    grid-area: 1 / 1;
  }
  .center {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-default);
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    letter-spacing: var(--track-at-24);
  }
  .num {
    display: block;
    line-height: 1;
    text-box: trim-both cap alphabetic;
  }
  .unit {
    margin-left: 0.04em;
    color: var(--text-muted);
    font-weight: var(--weight-medium);
  }
  .caption {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .label {
    display: block;
    color: var(--text-default);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    line-height: var(--lh-body);
    text-box: trim-both cap alphabetic;
  }
  .detail {
    display: block;
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    line-height: var(--lh-callout);
    text-box: trim-both cap alphabetic;
  }
</style>
