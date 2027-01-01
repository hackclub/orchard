<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import './internal/controls.css';
  import type { SegmentedControlProps, SegmentedOption, Size } from '../../contracts';
  import { group as grouped, indicator } from '../../motion/index';
  import { fullText } from './internal/clipped';
  import { ids, useField } from './internal/field.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    options,
    value = $bindable(''),
    label,
    onchange = undefined,
    grow = false,
    size = 'md',
    shape: _shape = 'rounded',
    iconOnly = false,
    truncate = false,
    focusRing: _focusRing = 'slide',
    disabled = false,
    class: className = '',
    tooltip = undefined
  }: Omit<SegmentedControlProps, 'size'> & { size?: Size } = $props();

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
    if (e.ctrlKey || e.metaKey || e.altKey) return;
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

  const GLYPH = { sm: 'micro', md: 'footnote', lg: 'title-3' } as const;
</script>

{#snippet option(opt: SegmentedOption, tipId?: string)}
  <button
    bind:this={buttons[opt.value]}
    type="button"
    role="radio"
    tabindex={opt.value === stop ? 0 : -1}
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
      <Icon icon={Glyph} text={iconOnly ? GLYPH[size] : size === 'lg' ? 'title-3' : 'body'} />
    {/if}
    {#if !iconOnly}<span class="ui-held" data-label={opt.label}
        ><span class="text" {@attach opt.tip ? undefined : fullText}>{opt.label}</span></span
      >{/if}
  </button>
{/snippet}

{#snippet group(tipId?: string)}
  <div
    class="seg ui-control ui-control--{size} seg--{size} {className}"
    class:seg--grow={grow}
    class:seg--icons={iconOnly}
    class:seg--truncate={truncate}
    class:seg--disabled={disabled}
    data-switcher
    role="radiogroup"
    aria-label={label}
    aria-describedby={ids(field.describedby, tipId)}
    aria-invalid={field.invalid || undefined}
    aria-required={field.required}
    aria-disabled={disabled || undefined}
    {@attach disabled ? undefined : grouped('plate', { rows: '.opt' })}
  >
    <span
      class="thumb"
      aria-hidden="true"
      {@attach indicator(() => buttons[value], { stretch: 0.36 })}
    ></span>
    {#each options as opt (opt.value)}
      {#if opt.tip || iconOnly}
        <Tip text={opt.tip ?? opt.hint ?? opt.label} placement="bottom"
          >{#snippet children(optionTip)}{@render option(opt, optionTip)}{/snippet}</Tip
        >
      {:else}
        {@render option(opt)}
      {/if}
    {/each}
    <span
      class="focus-ring-slide"
      aria-hidden="true"
      {@attach indicator(() => buttons[focused ?? value], { stretch: 0.36 })}
    ></span>
  </div>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} block={grow}>{#snippet children(tipId)}{@render group(tipId)}{/snippet}</Tip>
{:else}
  {@render group()}
{/if}

<style>
  .seg {
    --seg-pad: calc(var(--space-1) / 2);
    --seg-radius: var(--radius-switch);
    --radius-inner: calc(var(--seg-radius) - var(--seg-pad));
    --seg-inner: var(--radius-inner);
    position: relative;
    max-width: 100%;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    width: fit-content;
    height: var(--ctl-h);
    padding: var(--seg-pad);
    border-radius: var(--seg-radius);
    corner-shape: var(--corner-capsule);
    background: var(--bg-active);
    box-shadow: var(--depth-recessed);
    isolation: isolate;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .seg--sm {
    --seg-radius: var(--radius-switch-sm);
  }
  .seg--lg {
    --seg-radius: var(--radius-switch-lg);
  }
  .seg--grow {
    display: flex;
    width: 100%;
    min-width: 0;
  }
  .seg--grow > .opt,
  .seg--grow > :global(.anchor) {
    flex: 1;
  }
  .seg--grow.seg .opt {
    width: 100%;
  }
  .seg--disabled .opt {
    color: var(--text-faint);
  }
  .seg--disabled .thumb {
    background: transparent;
    box-shadow: none;
  }
  .thumb {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: var(--seg-inner);
    corner-shape: var(--corner-capsule);
    background: var(--depth-sheen), color-mix(in oklab, var(--bg-raised), var(--on-solid) 16%);
    box-shadow: var(--depth-raised);
    transition: box-shadow var(--fade-color) var(--curve-out);
    pointer-events: none;
    will-change: transform;
  }
  .seg--icons:not(.seg--disabled) .thumb {
    background: var(--neutral-solid);
  }
  .thumb::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: var(--elev-2);
    opacity: 0;
    transition: opacity var(--spring-lift-duration) var(--spring-lift);
  }
  .seg:has(.opt--active:focus-visible) .thumb::after {
    opacity: 1;
  }
  .opt {
    --opt-gap: var(--gap-control-sm);
    --opt-pad: var(--ctl-pad);
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--opt-gap);
    height: calc(var(--ctl-h) - var(--seg-pad) * 2);
    min-width: var(--ctl-h);
    padding: 0;
    border: none;
    border-radius: var(--seg-inner);
    corner-shape: var(--corner-capsule);
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
    transition:
      color var(--fade-color) var(--curve-out),
      background-color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out);
  }
  .seg--sm .opt {
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .seg--lg .opt {
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .seg:not(.seg--icons) .opt::before,
  .seg:not(.seg--icons) .opt::after {
    content: '';
    flex-shrink: 9999;
    width: calc(var(--opt-pad) - var(--opt-gap));
  }
  .seg--icons .opt {
    flex-shrink: 0;
    width: calc(var(--ctl-h) - var(--seg-pad) * 2);
    min-width: 0;
  }
  .opt:disabled,
  .opt[aria-disabled='true'] {
    color: var(--text-faint);
    cursor: not-allowed;
  }
  .opt--active,
  .opt:active:not(:disabled, [aria-disabled='true']) {
    color: var(--text-default);
  }
  .opt--active {
    font-weight: var(--weight-semibold);
  }
  .seg--icons:not(.seg--disabled) .opt--active {
    color: var(--on-solid);
  }
  .opt:focus-visible {
    outline: var(--focus-ring-width) solid transparent;
  }
  .focus-ring-slide {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: var(--seg-inner);
    corner-shape: var(--corner-capsule);
    pointer-events: none;
    will-change: transform;
  }
  .seg:has(.opt:focus-visible) .focus-ring-slide {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  .seg--truncate {
    max-width: 100%;
  }
  .seg--truncate > .opt,
  .seg--truncate > :global(.anchor) {
    min-width: 0;
  }
  .opt > :global(svg) {
    flex-shrink: 0;
  }
  .text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  @media (hover: hover) and (pointer: fine) {
    .opt:hover:not(:disabled, [aria-disabled='true']) {
      color: var(--text-default);
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .opt:active:not(:disabled, [aria-disabled='true']) {
      background-color: color-mix(in oklab, var(--neutral-10) 11%, transparent);
    }
  }
</style>
