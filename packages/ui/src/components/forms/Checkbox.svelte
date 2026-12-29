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
    data-text-edge={label ? 'check' : undefined}
    for={inputId}
  >
    <span class="control">
      <input
        id={inputId}
        type="checkbox"
        class="native"
        class:native--mixed={indeterminate}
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
    align-items: start;
    column-gap: var(--gap-control);
    row-gap: var(--gap-related);
    min-width: 0;
    cursor: pointer;
    user-select: none;
    isolation: isolate;
    position: relative;
  }
  .choice--bare {
    display: inline-flex;
  }
  .choice--disabled {
    cursor: not-allowed;
  }
  .choice::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: calc(var(--space-1) * -1);
  }
  .control {
    --box-r: calc(var(--radius-check) * var(--corner-scale));
    position: relative;
    display: grid;
    place-items: center;
    align-self: start;
    width: var(--space-4);
    height: var(--space-4);
    transition: transform calc(var(--hover-out) * var(--motion-move)) var(--curve-out);
  }
  .control::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--box-r);
    corner-shape: var(--corner);
    box-shadow: var(--lift-shadow-control);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--hover-out) var(--curve-out);
  }
  .control:has(.native:focus-visible) {
    transform: translateY(calc(var(--lift-rise-control) * var(--motion-move) * -1));
  }
  .control:has(.native:focus-visible)::before {
    opacity: 1;
  }
  .native {
    grid-area: 1 / 1;
    position: relative;
    width: var(--space-4);
    height: var(--space-4);
    margin: 0;
    border-radius: var(--box-r);
    corner-shape: var(--corner);
    background-color: var(--bg-raised);
    box-shadow: var(--depth-open);
    appearance: none;
    cursor: inherit;
    transition:
      background-color var(--fade-color) var(--curve-out),
      box-shadow var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out);
  }
  .native:checked,
  .native--mixed {
    background: var(--depth-gloss), var(--accent-solid);
    box-shadow:
      inset 0 0 0 1px color-mix(in oklab, var(--accent-solid), var(--accent-10) 35%),
      var(--depth-solid);
  }
  .choice .native[aria-invalid='true']:not(:checked, .native--mixed) {
    background-color: color-mix(in oklab, var(--red-solid) 7%, var(--bg-raised));
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  .native:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .native:disabled {
    opacity: var(--opacity-disabled);
  }
  .glyph {
    position: relative;
    z-index: 1;
    grid-area: 1 / 1;
    width: var(--space-4);
    height: var(--space-4);
    color: var(--on-solid);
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
    transform: scale(calc(1 - 0.4 * var(--motion-move)));
    transition:
      opacity var(--fade-out) var(--curve-in),
      transform calc(var(--spring-pop-exit-duration) * var(--motion-move)) var(--spring-pop-exit);
  }
  .native:checked:not(.native--mixed) + .glyph .tick,
  .native--mixed + .glyph .dash {
    opacity: 1;
    transform: none;
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop);
  }
  .native:disabled + .glyph {
    opacity: var(--opacity-disabled);
  }
  .label {
    display: block;
    min-width: 0;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-regular);
    color: var(--text-default);
    text-box: trim-both cap alphabetic;
    margin-block: calc((var(--space-4) - 1cap) / 2);
    overflow-wrap: anywhere;
    transition: color var(--fade-color) var(--curve-out);
  }
  .hint {
    grid-column: 2;
    display: block;
    min-width: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
    text-box: trim-both cap alphabetic;
    overflow-wrap: anywhere;
    transition: color var(--fade-color) var(--curve-out);
  }
  .choice--start .label,
  .choice--start .hint {
    text-wrap: pretty;
  }
  .choice--disabled .label,
  .choice--disabled .hint {
    color: var(--text-faint);
  }
  @media (hover: hover) and (pointer: fine) {
    .choice:hover:not(.choice--disabled) .control {
      transform: translateY(calc(var(--lift-rise-control) * var(--motion-move) * -1));
    }
    .choice:hover:not(.choice--disabled) .control::before {
      opacity: 1;
    }
    .choice:hover:not(.choice--disabled)
      .native:not(:checked, .native--mixed, [aria-invalid='true']) {
      box-shadow: var(--depth-open-hover);
    }
    .choice:hover:not(.choice--disabled) .native:is(:checked, .native--mixed) {
      background-color: var(--accent-solid-hover);
    }
  }
  .choice:active:not(.choice--disabled) .control {
    transform: scale(calc(1 - (1 - var(--press-scale-control)) * var(--motion-move)));
    transition: transform calc(var(--spring-press-duration) * var(--motion-move))
      var(--spring-press);
  }
  .choice:active:not(.choice--disabled) .control::before {
    opacity: 0;
  }
  .choice:active:not(.choice--disabled)
    .native:not(:checked, .native--mixed, [aria-invalid='true']) {
    box-shadow: var(--depth-open-hover), var(--depth-pressed);
  }
  @media (pointer: coarse) {
    .choice::before {
      inset: calc(var(--space-2) * -1);
    }
    .choice--bare::before {
      inset: -0.875rem;
    }
  }
</style>
