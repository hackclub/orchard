<script lang="ts">
  import type { RadioProps } from '../../contracts';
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
      <label class="opt" class:opt--off={off} class:opt--on={value === opt.value} for={id}>
        {@render radio(opt, id)}
        {#if variant === 'cards'}
          {@const Glyph = opt.icon}
          {#if Glyph && opt.tone}
            <span class="tile tile--{opt.tone}" aria-hidden="true"
              ><Glyph size={15} strokeWidth={2.25} /></span
            >
          {/if}
          <span class="card-head">
            {#if Glyph && !opt.tone}
              <span class="glyph"><Glyph size={16} aria-hidden="true" /></span>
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
  </div>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} block>{#snippet children(tipId)}{@render group(tipId)}{/snippet}</Tip>
{:else}
  {@render group()}
{/if}

<style>
  .choices--list {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .choices--cards {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: var(--space-3);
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
    align-items: center;
    column-gap: var(--space-2);
    row-gap: calc(var(--space-1) * 1.25);
  }
  .choices--list .desc {
    grid-column: 2 / -1;
  }

  .dot {
    position: relative;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: var(--space-4);
    height: var(--space-4);
    border-radius: 50%;
    background: var(--bg-raised);
    box-shadow:
      inset 0 0 0 1px var(--border-strong),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
    transition:
      background-color var(--dur-fast) ease,
      box-shadow var(--dur-fast) ease,
      transform var(--spring-press-duration) var(--spring-press);
  }
  .dot::after {
    content: '';
    width: calc(var(--space-1) * 1.5);
    height: calc(var(--space-1) * 1.5);
    border-radius: 50%;
    background: var(--on-solid);
    opacity: 0;
    transform: scale(0.2);
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform var(--spring-pop-duration) var(--spring-pop);
  }
  .opt:hover:not(.opt--off, .opt--on) .dot {
    box-shadow:
      inset 0 0 0 1px var(--neutral-6),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
  }
  .opt:active:not(.opt--off) .dot {
    transform: scale(0.9);
  }
  .opt--on .dot {
    background: var(--accent-solid);
    box-shadow:
      inset 0 0 0 0.5px color-mix(in oklab, var(--accent-10) 30%, transparent),
      inset 0 1px 0 color-mix(in oklab, var(--accent-contrast) 18%, transparent),
      0 1px 2px color-mix(in oklab, var(--accent-10) 24%, transparent);
  }
  .opt--on .dot::after {
    opacity: 1;
    transform: none;
  }
  .native:focus-visible ~ .dot,
  .native:focus-visible ~ .card-head .dot {
    box-shadow:
      inset 0 0 0 1px var(--accent),
      0 0 0 3px var(--focus-ring);
  }
  .opt--off .dot {
    opacity: 0.4;
  }

  .title {
    display: block;
    min-width: 0;
    overflow-x: clip;
    padding-block: 0.3em;
    margin-block: -0.3em;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
    white-space: nowrap;
    text-overflow: ellipsis;
    text-box: trim-both cap alphabetic;
  }
  .choices--list .title {
    font-weight: var(--weight-regular);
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
  }
  .opt--off .title,
  .opt--off .meta,
  .opt--off .desc {
    color: var(--text-faint);
  }

  .choices--cards .opt {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: calc(var(--space-1) * 3.5) var(--space-4) var(--space-4);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    transition: transform var(--spring-press-duration) var(--spring-press);
  }
  .choices--cards .opt::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    background: var(--bg-hover);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--dur-fast) ease;
  }
  .choices--cards .opt::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow:
      inset 0 0 0 1.5px var(--accent),
      0 0 0 3px color-mix(in oklab, var(--accent-7) 14%, transparent);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--dur-fast) ease;
  }
  .choices--cards .opt:hover:not(.opt--off, .opt--on)::before {
    opacity: 1;
  }
  .choices--cards .opt--on::after {
    opacity: 1;
  }
  .choices--cards .opt:active:not(.opt--off) {
    transform: scale(0.985);
  }
  .choices--cards .opt--off {
    background: var(--bg-sunken);
  }
  .choices--cards .opt > :not(.native) {
    position: relative;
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
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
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
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    height: var(--space-4);
  }
  .card-head .title {
    flex: 1;
  }
  .glyph {
    display: flex;
    flex-shrink: 0;
    color: var(--text-muted);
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
  :global(:where(html.ui-refined)) .dot {
    box-shadow:
      inset 0 0 0 1px var(--neutral-8),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
  }
  :global(:where(html.ui-refined)) .opt:hover:not(.opt--off, .opt--on) .dot {
    box-shadow:
      inset 0 0 0 1px var(--neutral-9),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
  }
  :global(:where(html.ui-refined)) .choices--error .opt:not(.opt--on) .dot {
    box-shadow: inset 0 0 0 1px var(--red-solid);
  }
  :global(:where(html.ui-refined)) .title {
    overflow-x: visible;
    overflow-wrap: anywhere;
    white-space: normal;
  }
  :global(:where(html.ui-refined)) .card-head {
    height: auto;
    min-height: var(--space-4);
  }
  :global(html.motion-reduce:where(.ui-refined)) .opt:active:not(.opt--off),
  :global(html.motion-reduce:where(.ui-refined)) .opt:active:not(.opt--off) .dot {
    transform: none;
  }
</style>
