<script lang="ts">
  import type { CheckboxProps } from '../../contracts';
  import { ids, useField } from './internal/field.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    checked = $bindable(false),
    indeterminate = $bindable(false),
    disabled = false,
    label = undefined,
    hint = undefined,
    align = 'center',
    id = undefined,
    name = undefined,
    value = undefined,
    onchange = undefined,
    class: className = '',
    tooltip = undefined,
    'aria-label': ariaLabel = undefined
  }: CheckboxProps = $props();

  const uid = $props.id();
  const field = useField(
    () => id,
    () => !!(ariaLabel || label),
    () => !!label
  );
  const inputId = $derived(field.id ?? `cb-${uid}`);
  const hintId = $derived(hint ? `${inputId}-hint` : undefined);
</script>

{#snippet control(tipId?: string)}
  <label
    class="choice {className}"
    class:choice--disabled={disabled}
    class:choice--bare={!label}
    class:choice--start={align === 'start'}
    for={inputId}
  >
    <span class="control">
      <input
        id={inputId}
        type="checkbox"
        class="native"
        {name}
        {value}
        {disabled}
        aria-label={ariaLabel ?? (label || field.labelId ? undefined : (tooltip ?? 'Select'))}
        aria-invalid={field.invalid || undefined}
        aria-required={field.required}
        aria-describedby={ids(hintId, field.describedby, tipId)}
        bind:checked
        bind:indeterminate
        onchange={(e) => onchange?.(e.currentTarget.checked)}
      />
      <svg class="glyph" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path class="tick" d="M4.25 8.4 6.85 10.9 11.75 5.35" />
        <path class="dash" d="M4.75 8h6.5" />
      </svg>
    </span>
    {#if label}<span class="label">{label}</span>{/if}
    {#if hint}<span class="hint" id={hintId}>{hint}</span>{/if}
  </label>
{/snippet}

{#if tooltip}
  <Tip text={tooltip}>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .choice {
    display: inline-grid;
    grid-template-columns: var(--space-4) minmax(0, 1fr);
    align-items: center;
    column-gap: var(--space-2);
    row-gap: calc(var(--space-1) * 1.25);
    min-width: 0;
    cursor: pointer;
    user-select: none;
  }
  .choice--bare {
    display: inline-flex;
  }
  .choice--disabled {
    cursor: not-allowed;
  }
  .control {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--space-4);
    height: var(--space-4);
    transition: transform var(--spring-press-duration) var(--spring-press);
  }
  .choice:active:not(.choice--disabled) .control {
    transform: scale(0.9);
  }
  :global(html.motion-reduce:where(.ui-refined)) .choice:active:not(.choice--disabled) .control {
    transform: none;
  }
  .native {
    grid-area: 1 / 1;
    width: var(--space-4);
    height: var(--space-4);
    margin: 0;
    border-radius: calc(0.3125rem * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow:
      inset 0 0 0 1px var(--border-strong),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
    appearance: none;
    cursor: inherit;
    transition:
      background-color var(--dur-fast) ease,
      box-shadow var(--dur-fast) ease;
  }
  .choice:hover:not(.choice--disabled) .native:not(:checked, :indeterminate) {
    box-shadow:
      inset 0 0 0 1px var(--neutral-6),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
  }
  .native:checked,
  .native:indeterminate {
    background: var(--accent);
    box-shadow:
      inset 0 0 0 0.5px color-mix(in oklab, var(--accent-10) 30%, transparent),
      inset 0 1px 0 color-mix(in oklab, var(--accent-contrast) 18%, transparent),
      0 1px 2px color-mix(in oklab, var(--accent-10) 24%, transparent);
  }
  .choice:hover:not(.choice--disabled) .native:checked,
  .choice:hover:not(.choice--disabled) .native:indeterminate {
    background: var(--accent-hover);
  }
  :global(:where(html.ui-refined))
    .choice
    .native[aria-invalid='true']:not(:checked, :indeterminate),
  :global(:where(html.ui-refined))
    .choice:hover:not(.choice--disabled)
    .native[aria-invalid='true']:not(:checked, :indeterminate) {
    box-shadow: inset 0 0 0 1px var(--red-solid);
  }
  .native:focus-visible {
    outline: none;
    box-shadow:
      inset 0 0 0 1px var(--accent),
      0 0 0 3px var(--focus-ring);
  }
  .native:checked:focus-visible,
  .native:indeterminate:focus-visible {
    box-shadow: 0 0 0 3px var(--focus-ring);
  }
  .native:disabled {
    opacity: 0.4;
  }
  .glyph {
    position: relative;
    z-index: 1;
    grid-area: 1 / 1;
    width: var(--space-4);
    height: var(--space-4);
    color: var(--text-on-accent);
    pointer-events: none;
  }
  .tick,
  .dash {
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
    transform-origin: 8px 8px;
    opacity: 0;
    transform: scale(0.4);
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform var(--spring-pop-duration) var(--spring-pop);
  }
  .native:checked:not(:indeterminate) + .glyph .tick,
  .native:indeterminate + .glyph .dash {
    opacity: 1;
    transform: none;
  }
  .native:disabled + .glyph {
    opacity: 0.6;
  }
  .label {
    display: block;
    min-width: 0;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-regular);
    color: var(--text-default);
    text-box: trim-both cap alphabetic;
  }
  .hint {
    grid-column: 2;
    display: block;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
    text-box: trim-both cap alphabetic;
  }
  .choice--start {
    row-gap: var(--space-2);
  }
  .choice--start .label,
  .choice--start .hint {
    text-wrap: pretty;
  }
  .choice--start .control {
    align-self: start;
  }
  .choice--start .label {
    margin-block: calc((var(--space-4) - 1cap) / 2);
  }
  .choice--disabled .label,
  .choice--disabled .hint {
    color: var(--text-faint);
  }
  :global(:where(html.ui-refined)) .choice {
    position: relative;
    isolation: isolate;
  }
  :global(:where(html.ui-refined)) .choice::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: calc(var(--space-1) * -1);
  }
  :global(:where(html.ui-refined)) .control {
    align-self: start;
  }
  :global(:where(html.ui-refined)) .label {
    margin-block: calc((var(--space-4) - 1cap) / 2);
  }
  :global(:where(html.ui-refined)) .native {
    --border-strong: var(--neutral-8);
  }
  :global(:where(html.ui-refined))
    .choice:hover:not(.choice--disabled)
    .native:not(:checked, :indeterminate, [aria-invalid='true']) {
    box-shadow:
      inset 0 0 0 1px var(--neutral-9),
      0 1px 1px color-mix(in oklab, var(--neutral-10) 4%, transparent);
  }
  :global(:where(html.ui-refined)) .native:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
