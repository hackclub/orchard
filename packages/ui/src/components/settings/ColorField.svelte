<script lang="ts">
  import { lift } from '../../motion/index';
  import CopyButton from '../data/CopyButton.svelte';
  import { normalizeHex } from './color-space';
  import ColorPicker from './ColorPicker.svelte';
  import type { ColorFieldProps } from './types';

  let {
    label,
    description = '',
    value = $bindable(),
    against = undefined,
    againstRole = 'background',
    disabled = false,
    onchange = undefined
  }: ColorFieldProps = $props();

  let draft = $state('');
  let editing = $state(false);

  const shown = $derived(editing ? draft : value);
  const invalid = $derived(editing && normalizeHex(draft) === null);

  function set(next: string) {
    if (next === value.toLowerCase()) return;
    value = next;
    onchange?.(next);
  }

  function commit() {
    if (!editing) return;
    const next = normalizeHex(draft);
    editing = false;
    if (next) set(next);
  }

  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      editing = false;
      e.currentTarget.blur();
    }
  }
</script>

<div class="root" class:root--disabled={disabled} data-disabled={disabled || undefined}>
  <ColorPicker {label} {value} {against} {againstRole} {disabled} onchange={set}>
    {#snippet trigger(props)}
      <button
        {...props}
        type="button"
        class="swatch"
        style:--color={value}
        {disabled}
        aria-label="Pick {label}"
        {@attach lift('control')}
      ></button>
    {/snippet}
  </ColorPicker>

  <div class="text">
    <span class="label">{label}</span>
    {#if description}
      <span class="desc">{description}</span>
    {/if}
  </div>

  <div class="value">
    <input
      class="hex"
      class:hex--invalid={invalid}
      type="text"
      spellcheck="false"
      autocomplete="off"
      aria-label="{label} hex value"
      aria-invalid={invalid || undefined}
      value={shown}
      {disabled}
      oninput={(e) => {
        editing = true;
        draft = e.currentTarget.value;
        if (/^#[0-9a-f]{6}$/i.test(draft)) set(draft.toLowerCase());
      }}
      onfocus={() => {
        editing = true;
        draft = value;
      }}
      onblur={commit}
      {onkeydown}
    />
    <CopyButton text={value} label="Copy {label} hex value" />
  </div>
</div>

<style>
  .root {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--control-pad-sm) var(--space-3);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .root:hover {
      background-color: var(--fill-quiet);
    }
  }
  .swatch {
    position: relative;
    width: calc(var(--space-8) + var(--space-1));
    height: calc(var(--space-8) + var(--space-1));
    flex-shrink: 0;
    --motion-also: background-color var(--fade-color) var(--curve-out);
    border-radius: calc(
      max(var(--radius-floor), var(--radius-card) - var(--space-2)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    border: none;
    padding: 0;
    cursor: pointer;
    background-color: var(--color);
    box-shadow: var(--elev-1);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .label {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
    letter-spacing: var(--track-body);
    color: var(--text-default);
  }
  .desc {
    font-size: var(--text-footnote);
    color: var(--text-muted);
    line-height: var(--lh-footnote);
  }
  .value {
    display: flex;
    align-items: center;
    gap: calc(var(--space-1) / 2);
    flex-shrink: 0;
  }
  .hex {
    width: 5.5rem;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    border: 1px solid transparent;
    background-color: transparent;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    color: var(--text-muted);
    text-align: right;
    transition:
      border-color var(--fade-color) var(--curve-out),
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .hex:not(.hex--invalid):hover:not(:disabled) {
      border-color: var(--border-default);
    }
  }
  .hex:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    background-color: var(--bg-surface);
    color: var(--text-default);
  }
  .hex--invalid:not(:focus-visible) {
    border-color: var(--status-error);
  }
  .hex--invalid {
    color: var(--status-error);
  }
  .root--disabled :is(.label, .desc, .hex) {
    color: var(--text-faint);
  }
  .root--disabled .swatch {
    filter: grayscale(1);
  }
  @media (hover: hover) and (pointer: fine) {
    .root--disabled:hover {
      background-color: transparent;
    }
  }
  .swatch:disabled,
  .hex:disabled {
    cursor: not-allowed;
  }
  @media (pointer: coarse) {
    .hex {
      font-size: var(--text-touch);
    }
  }
  @media (max-width: 640px) {
    .hex {
      width: 4.75rem;
    }
  }
</style>
