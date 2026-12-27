<script lang="ts">
  import type { SegmentedControlProps, SegmentedOption } from '../../contracts';
  import { ui } from '../../config.svelte';
  import { fullText, titleWhenClipped } from './internal/clipped';
  import { ids, useField } from './internal/field.svelte';
  import { stretchIndicator } from '../../indicator.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    options,
    value = $bindable(''),
    label,
    onchange = undefined,
    grow = false,
    size = 'md',
    shape = 'rounded',
    iconOnly = false,
    truncate = false,
    focusRing = 'jump',
    disabled = false,
    class: className = '',
    tooltip = undefined
  }: SegmentedControlProps = $props();

  const field = useField(
    () => undefined,
    () => !!label,
    () => true
  );
  const buttons: Record<string, HTMLButtonElement | null> = $state({});
  const reachable = $derived(disabled ? [] : options.filter((opt) => !opt.disabled || opt.tip));
  let focused = $state<string>();
  const stop = $derived(
    (
      reachable.find((opt) => opt.value === focused) ??
      reachable.find((opt) => opt.value === value) ??
      reachable.find((opt) => !opt.disabled) ??
      reachable[0]
    )?.value
  );

  $effect(() => {
    if (!reachable.some((opt) => opt.value === focused)) focused = undefined;
  });

  function select(next: string) {
    if (disabled || options.find((opt) => opt.value === next)?.disabled) return;
    value = next;
    onchange?.(next);
  }

  function keydown(e: KeyboardEvent, current: string) {
    if (!ui.refined || e.ctrlKey || e.metaKey || e.altKey) return;
    const at = reachable.findIndex((opt) => opt.value === current);
    const last = reachable.length - 1;
    const to = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowDown: at === last ? 0 : at + 1,
      ArrowLeft: at <= 0 ? last : at - 1,
      ArrowUp: at <= 0 ? last : at - 1,
      Home: 0,
      End: last
    }[e.key];
    if (to === undefined || at < 0) return;
    e.preventDefault();
    buttons[reachable[to].value]?.focus();
  }
</script>

{#snippet option(opt: SegmentedOption, tipId?: string)}
  <button
    bind:this={buttons[opt.value]}
    type="button"
    role="radio"
    tabindex={!ui.refined || opt.value === stop ? 0 : -1}
    aria-checked={value === opt.value}
    aria-label={iconOnly ? opt.label : opt.hint}
    aria-describedby={opt.tip ? tipId : undefined}
    class="opt {opt.optionClass ?? ''}"
    class:opt--active={value === opt.value}
    disabled={disabled || (opt.disabled && !opt.tip)}
    aria-disabled={opt.disabled && opt.tip ? 'true' : undefined}
    onclick={() => select(opt.value)}
    onfocus={() => (focused = opt.value)}
    onblur={() => (focused = undefined)}
    onkeydown={(e) => keydown(e, opt.value)}
  >
    {#if opt.icon}
      {@const Glyph = opt.icon}
      <Glyph size={size === 'sm' ? 14 : 16} strokeWidth={1.75} aria-hidden="true" />
    {/if}
    {#if !iconOnly}<span
        class="text"
        {@attach opt.tip ? undefined : truncate ? titleWhenClipped : fullText}>{opt.label}</span
      >{/if}
  </button>
{/snippet}

{#snippet group(tipId?: string)}
  <div
    class="seg seg--{size} {className}"
    class:seg--capsule={shape === 'capsule'}
    class:seg--grow={grow}
    class:seg--icons={iconOnly}
    class:seg--truncate={truncate}
    class:seg--slide={focusRing === 'slide'}
    class:seg--disabled={disabled}
    role="radiogroup"
    aria-label={label}
    aria-describedby={ids(field.describedby, tipId)}
    aria-invalid={field.invalid || undefined}
    aria-required={field.required}
    aria-disabled={disabled || undefined}
  >
    <span class="thumb" aria-hidden="true" {@attach stretchIndicator(() => buttons[value])}></span>
    {#each options as opt (opt.value)}
      {#if opt.tip || iconOnly}
        <Tip text={opt.tip ?? opt.hint ?? opt.label} placement="bottom"
          >{#snippet children(optionTip)}{@render option(opt, optionTip)}{/snippet}</Tip
        >
      {:else}
        {@render option(opt)}
      {/if}
    {/each}
    {#if focusRing === 'slide'}
      <span
        class="ring"
        aria-hidden="true"
        {@attach stretchIndicator(() => buttons[focused ?? value])}
      ></span>
    {/if}
  </div>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} block={grow}>{#snippet children(tipId)}{@render group(tipId)}{/snippet}</Tip>
{:else}
  {@render group()}
{/if}

<style>
  .seg {
    position: relative;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    width: fit-content;
    padding: calc(var(--space-1) / 2);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
  }
  .seg--grow {
    display: flex;
    width: 100%;
  }
  .seg--grow > .opt,
  .seg--grow > :global(.anchor) {
    flex: 1;
  }
  .seg--grow.seg .opt {
    width: 100%;
  }
  .seg--disabled {
    opacity: 0.5;
  }
  .thumb {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: calc((var(--radius-control) - var(--space-1) / 2) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow:
      0 0 0 0.5px rgb(0 0 0 / 0.06),
      0 1px 2px rgb(0 0 0 / 0.1),
      0 2px 6px rgb(0 0 0 / 0.04);
    pointer-events: none;
    will-change: transform;
  }
  .opt {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    --opt-gap: calc(var(--space-1) * 1.5);
    --opt-pad: var(--space-3);
    gap: var(--opt-gap);
    height: calc(var(--space-1) * 7);
    min-width: var(--space-8);
    padding: 0 var(--opt-pad);
    border: none;
    border-radius: calc((var(--radius-control) - var(--space-1) / 2) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
    transition:
      color var(--dur-fast) ease,
      transform var(--spring-press-duration) var(--spring-press),
      font-variation-settings var(--spring-smooth-duration) var(--spring-smooth);
  }
  .opt:active:not(:disabled):not([aria-disabled='true']) {
    transform: scale(0.96);
  }
  :global(html.motion-reduce:where(.ui-refined))
    .opt:active:not(:disabled):not([aria-disabled='true']) {
    transform: none;
  }
  .opt:disabled,
  .opt[aria-disabled='true'] {
    cursor: not-allowed;
  }
  .seg:not(.seg--disabled) .opt:disabled,
  .opt[aria-disabled='true'] {
    opacity: 0.4;
  }
  .seg--sm .opt {
    --opt-pad: var(--space-2);
    height: var(--space-6);
    font-size: var(--text-caption);
  }
  .seg--icons .opt {
    width: var(--space-8);
    min-width: 0;
    padding: 0;
  }
  .seg--icons.seg--sm .opt {
    width: calc(var(--space-1) * 7);
  }
  .seg--capsule,
  .seg--capsule .thumb,
  .seg--capsule .ring,
  .seg--capsule .opt {
    border-radius: var(--radius-pill);
    corner-shape: round;
  }
  .opt:hover:not([aria-disabled='true']),
  .opt--active {
    color: var(--text-default);
  }
  .opt:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .ring {
    opacity: 0;
    position: absolute;
    top: 0;
    left: 0;
    border-radius: calc((var(--radius-control) - var(--space-1) / 2) * var(--corner-scale));
    corner-shape: var(--corner);
    pointer-events: none;
    will-change: transform;
  }
  .seg--slide .opt:focus-visible {
    outline: none;
  }
  .seg--slide:has(.opt:focus-visible) .ring {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  :global(:where(html.ui-refined)) .seg--slide:has(.opt:focus-visible) .ring {
    outline-offset: 0;
  }
  .seg--truncate {
    max-width: 100%;
  }
  .seg--truncate > .opt,
  .seg--truncate > :global(.anchor) {
    min-width: 0;
  }
  .seg--truncate .text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .seg--truncate .opt > :global(svg) {
    flex-shrink: 0;
  }
  :global(:where(html.ui-refined)) .seg {
    max-width: 100%;
  }
  :global(:where(html.ui-refined)) .opt {
    padding: 0;
  }
  :global(:where(html.ui-refined)) .seg:not(.seg--icons) .opt::before,
  :global(:where(html.ui-refined)) .seg:not(.seg--icons) .opt::after {
    content: '';
    flex-shrink: 9999;
    width: calc(var(--opt-pad) - var(--opt-gap));
  }
  :global(:where(html.ui-refined)) .opt > :global(svg) {
    flex-shrink: 0;
  }
  :global(:where(html.ui-refined)) .text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  :global(:where(html.ui-refined)) .opt:focus-visible {
    outline-offset: 0;
  }
</style>
