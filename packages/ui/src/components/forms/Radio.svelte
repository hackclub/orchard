<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import type { RadioProps } from '../../contracts';
  import { indicator, lift, press } from '../../motion/index';
  import { ids, useField } from './internal/field.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    options,
    value = $bindable(''),
    label,
    name = undefined,
    variant = 'list',
    columns = undefined,
    disabled = false,
    onchange = undefined,
    extra = undefined,
    class: className = '',
    tooltip = undefined
  }: RadioProps = $props();

  const uid = $props.id();
  const field = useField(
    () => undefined,
    () => !!label,
    () => true
  );
  const groupName = $derived(name ?? `radio-${uid}`);
  const cols = $derived(columns ?? Math.min(options.length, 3));

  const cards: Record<string, HTMLElement | null> = $state({});
  let focused = $state<string>();

  function select(next: string) {
    value = next;
    onchange?.(next);
  }
</script>

{#snippet radio(opt: RadioProps['options'][number], id: string)}
  <input
    {id}
    type="radio"
    class="native"
    name={groupName}
    value={opt.value}
    checked={value === opt.value}
    disabled={disabled || opt.disabled}
    aria-describedby={ids(
      opt.meta ? `${id}-meta` : undefined,
      opt.description ? `${id}-desc` : undefined
    )}
    aria-labelledby="{id}-label"
    onchange={() => select(opt.value)}
    onfocus={() => (focused = opt.value)}
    onblur={() => (focused = undefined)}
  />
{/snippet}

{#snippet details(opt: RadioProps['options'][number], id: string)}
  {#if opt.meta}<span class="meta" id="{id}-meta">{opt.meta}</span>{/if}
  {#if opt.description}<span class="desc" id="{id}-desc">{opt.description}</span>{/if}
{/snippet}

{#snippet group(tipId?: string)}
  <div
    class="choices choices--{variant} {className}"
    class:choices--error={field.invalid}
    style:--cols={variant === 'cards' ? cols : undefined}
    style:--cols-narrow={variant === 'cards' ? Math.min(cols, 2) : undefined}
    role="radiogroup"
    aria-label={label}
    aria-describedby={ids(field.describedby, tipId)}
    aria-invalid={field.invalid || undefined}
    aria-required={field.required}
    aria-disabled={disabled || undefined}
  >
    {#each options as opt, index (opt.value)}
      {@const off = disabled || !!opt.disabled}
      {@const id = `${uid}-${index}`}
      {@const card = variant === 'cards' && !off}
      <label
        bind:this={cards[opt.value]}
        class="opt"
        class:opt--off={off}
        class:opt--on={value === opt.value}
        for={id}
        data-lift={card ? 'control' : undefined}
        {@attach card ? lift('control') : undefined}
        {@attach card ? press('tint') : undefined}
      >
        {@render radio(opt, id)}
        {#if variant === 'cards'}
          {@const Glyph = opt.icon}
          {#if Glyph && opt.tone}
            <span class="tile tile--{opt.tone}" aria-hidden="true"
              ><Icon icon={Glyph} text="body" /></span
            >
          {/if}
          <span class="card-head">
            {#if Glyph && !opt.tone}
              <span class="glyph"><Icon icon={Glyph} text="body" /></span>
            {/if}
            <span class="title" id="{id}-label">{opt.label}</span>
            <span class="dot" aria-hidden="true"></span>
          </span>
          {@render details(opt, id)}
          {#if extra}<span class="extra">{@render extra(opt)}</span>{/if}
        {:else}
          <span class="dot" aria-hidden="true"></span>
          <span class="title" id="{id}-label">{opt.label}</span>
          {@render details(opt, id)}
        {/if}
      </label>
    {/each}
    {#if variant === 'cards'}
      <span class="picked" aria-hidden="true" {@attach indicator(() => cards[value])}></span>
      <span
        class="focus-frame"
        aria-hidden="true"
        {@attach indicator(() => cards[focused ?? value])}
      ></span>
    {/if}
  </div>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} block>{#snippet children(tipId)}{@render group(tipId)}{/snippet}</Tip>
{:else}
  {@render group()}
{/if}

<style>
  .choices {
    position: relative;
  }
  .choices--list {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .choices--cards {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: var(--gap-row);
  }
  @media (max-width: 48rem) {
    .choices--cards {
      grid-template-columns: repeat(var(--cols-narrow), minmax(0, 1fr));
    }
  }
  @media (max-width: 30rem) {
    .choices--cards {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .native {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    opacity: 0;
    pointer-events: none;
  }
  .opt {
    position: relative;
    min-width: 0;
    cursor: pointer;
    user-select: none;
  }
  .opt--off {
    cursor: not-allowed;
  }

  .choices--list .opt {
    display: grid;
    grid-template-columns: var(--space-4) minmax(0, 1fr) auto;
    align-items: start;
    column-gap: var(--space-2);
    row-gap: calc(var(--space-1) * 1.25);
  }
  .choices--list .desc {
    grid-column: 2 / -1;
  }
  .choices--list .opt::before {
    content: '';
    position: absolute;
    inset: calc(var(--space-4) / -2) 0;
  }

  .dot {
    position: relative;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: var(--space-4);
    height: var(--space-4);
    border-radius: 50%;
    background-color: var(--bg-raised);
    box-shadow:
      var(--ring-open),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
    transition:
      background-color var(--fade-color) var(--curve-out),
      box-shadow var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out),
      transform calc(var(--hover-out) * var(--motion-move)) var(--curve-out);
  }
  .dot::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: var(--lift-shadow-control);
    opacity: 0;
    transition: opacity var(--hover-out) var(--curve-out);
  }
  .dot::after {
    content: '';
    width: calc(var(--space-1) * 1.5);
    height: calc(var(--space-1) * 1.5);
    border-radius: 50%;
    background: var(--text-on-accent);
    opacity: 0;
    transform: scale(calc(1 - 0.8 * var(--motion-move)));
    transition:
      opacity var(--fade-out) var(--curve-in),
      transform calc(var(--spring-pop-exit-duration) * var(--motion-move)) var(--spring-pop-exit);
  }
  .opt--on .dot {
    background: var(--accent);
    box-shadow:
      inset 0 0 0 0.5px color-mix(in oklab, var(--accent-10) 30%, transparent),
      inset 0 1px 0 color-mix(in oklab, var(--accent-contrast) 18%, transparent),
      0 1px 2px color-mix(in oklab, var(--accent-10) 24%, transparent);
  }
  .opt--on .dot::after {
    opacity: 1;
    transform: none;
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop);
  }
  .choices--list .native:focus-visible ~ .dot {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .choices--list .native:focus-visible ~ .dot {
    box-shadow: none;
  }
  .choices--list .opt:not(.opt--on) .native:focus-visible ~ .dot {
    outline-offset: 0;
  }
  .choices--list .native:focus-visible ~ .dot::before {
    opacity: 1;
  }
  .opt--off .dot {
    opacity: 0.4;
  }
  @media (hover: hover) and (pointer: fine) {
    .opt:hover:not(.opt--off, .opt--on) .dot {
      box-shadow: var(--ring-open-hover);
    }
    .choices--list .opt:hover:not(.opt--off) .dot::before {
      opacity: 1;
    }
  }
  .choices--list .opt:active:not(.opt--off) .dot {
    transform: scale(calc(1 - 0.1 * var(--motion-move)));
    transition: transform calc(var(--spring-press-duration) * var(--motion-move))
      var(--spring-press);
  }
  .choices--list .opt:active:not(.opt--off, .opt--on) .dot {
    box-shadow: var(--ring-open-hover);
  }

  .title {
    display: block;
    min-width: 0;
    margin-block: calc((var(--space-4) - 1cap) / 2);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
    text-box: trim-both cap alphabetic;
    overflow-wrap: anywhere;
  }
  .choices--list .title {
    font-weight: var(--weight-regular);
  }
  .title,
  .meta,
  .desc {
    transition: color var(--fade-color) var(--curve-out);
  }
  .choices--list .meta {
    margin-block: calc((var(--space-4) - 1cap) / 2);
  }
  .meta {
    display: block;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
  }
  .desc {
    display: block;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
    text-box: trim-both cap alphabetic;
    overflow-wrap: anywhere;
  }
  .opt--off .title,
  .opt--off .meta,
  .opt--off .desc {
    color: var(--text-faint);
  }

  .choices--cards {
    --card-r: calc(
      max(var(--radius-tile-lg), var(--radius-inner, var(--radius-card))) * var(--corner-scale)
    );
  }
  .choices--cards .opt {
    --lift-wash: var(--wash-hover);
    --motion-also: background-color var(--fade-color) var(--curve-out);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: calc(var(--space-1) * 3.5) var(--space-4) var(--space-4);
    border-radius: var(--card-r);
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
  }
  .choices--cards .opt:has(.native:focus-visible)::after {
    opacity: 1;
  }
  .choices--cards .opt--off {
    background-color: var(--bg-sunken);
  }
  .choices--cards .opt > :not(.native) {
    position: relative;
  }
  .picked,
  .focus-frame {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: var(--card-r);
    corner-shape: var(--corner);
    pointer-events: none;
    transition: translate calc(var(--hover-out) * var(--motion-move)) var(--curve-out);
  }
  .picked {
    background: color-mix(in oklab, var(--accent-solid) 10%, transparent);
  }
  .choices:has(.native:focus-visible) .focus-frame {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    align-self: flex-start;
    width: calc(var(--space-1) * 7);
    height: calc(var(--space-1) * 7);
    margin-bottom: var(--space-1);
    border-radius: calc(var(--radius-tile-md) * var(--corner-scale));
    corner-shape: var(--corner);
    overflow: hidden;
    background: var(--fill-quiet);
    color: var(--text-muted);
  }
  .tile--success {
    background: var(--status-success-bg);
    color: var(--status-success);
  }
  .tile--error {
    background: var(--status-error-bg);
    color: var(--status-error);
  }
  .tile--warning {
    background: var(--status-warning-bg);
    color: var(--status-warning);
  }
  .tile--info {
    background: var(--status-info-bg);
    color: var(--status-info);
  }
  .tile--progress {
    background: var(--status-progress-bg);
    color: var(--status-progress);
  }
  .tile--accent {
    background: color-mix(in oklab, var(--accent-solid) 12%, transparent);
    color: var(--accent-9);
  }
  .card-head {
    display: flex;
    align-items: flex-start;
    gap: var(--gap-control);
    min-width: 0;
    height: auto;
    min-height: var(--space-4);
  }
  .card-head .title {
    flex: 1;
  }
  .glyph {
    display: flex;
    flex-shrink: 0;
    color: var(--text-muted);
    transition: color var(--fade-color) var(--curve-out);
  }
  .opt--on .glyph {
    color: var(--accent);
  }
  .choices--cards .meta {
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
  }
  .choices--cards .desc {
    margin-top: calc(var(--space-1) / 2);
  }
  .extra {
    display: flex;
    flex-wrap: wrap;
    gap: calc(var(--space-1) * 1.5);
    margin-top: var(--space-1);
  }
  .choices--error .opt:not(.opt--on) .dot {
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  @media (pointer: coarse) {
    .choices--list {
      gap: 0;
      margin-block: calc(var(--space-2) * -1);
    }
    .choices--list .opt {
      padding-block: 0.875rem;
    }
  }
</style>
