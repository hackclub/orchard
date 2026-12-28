<script lang="ts">
  import { lift } from '../../motion/index';
  import CopyButton from '../data/CopyButton.svelte';
  import type { ColorFieldProps } from './types';

  let {
    label,
    description = '',
    value = $bindable(),
    disabled = false,
    onchange = undefined
  }: ColorFieldProps = $props();

  let draft = $state('');
  let editing = $state(false);
  let picker = $state<HTMLInputElement>();

  const shown = $derived(editing ? draft : value);
  const invalid = $derived(editing && normalize(draft) === null);

  function normalize(raw: string) {
    const hex = raw.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(hex)) return `#${hex.replace(/./g, '$&$&').toLowerCase()}`;
    if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toLowerCase()}`;
    return null;
  }

  function set(next: string) {
    if (next === value.toLowerCase()) return;
    value = next;
    onchange?.(next);
  }

  function commit() {
    if (!editing) return;
    const next = normalize(draft);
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

<div class="root" class:root--disabled={disabled}>
  <button
    type="button"
    class="swatch"
    style:--color={value}
    {disabled}
    onclick={() => picker?.click()}
    aria-label="Pick {label}"
    {@attach lift('control')}
  >
    <input
      bind:this={picker}
      class="picker"
      type="color"
      {value}
      {disabled}
      tabindex="-1"
      aria-hidden="true"
      oninput={(e) => set(e.currentTarget.value)}
    />
  </button>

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
    gap: var(--gap-row);
    min-height: var(--row-list-lg);
    padding: var(--space-2) var(--space-2);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .root:hover {
    background-color: var(--fill-quiet);
  }
  .swatch {
    position: relative;
    width: var(--control-lg);
    height: var(--control-lg);
    flex-shrink: 0;
    --motion-also: background-color var(--fade-color) var(--curve-out);
    border-radius: calc((var(--radius-card) - var(--space-2)) * var(--corner-scale));
    corner-shape: var(--corner);
    border: none;
    padding: 0;
    cursor: pointer;
    background-color: var(--color);
    box-shadow:
      inset 0 0 0 1px var(--rule-strong),
      var(--elev-1);
  }
  .picker {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    border: none;
    padding: 0;
    pointer-events: none;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .label {
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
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
    gap: var(--gap-hint);
    flex-shrink: 0;
  }
  .hex {
    width: 5.5rem;
    height: var(--control-sm);
    padding: 0 var(--control-pad-sm);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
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
  .hex:hover:not(:disabled) {
    border-color: var(--border-default);
  }
  .hex:focus {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    background-color: var(--bg-surface);
    color: var(--text-default);
    text-align: left;
  }
  .hex--invalid:focus {
    border-color: var(--status-error);
    color: var(--status-error);
  }
  .root--disabled {
    opacity: 0.5;
  }
  .root--disabled:hover {
    background-color: transparent;
  }
  .swatch:disabled,
  .hex:disabled {
    cursor: not-allowed;
  }
  @media (pointer: coarse) {
    .hex {
      font-size: 1rem;
    }
  }
  @media (max-width: 640px) {
    .hex {
      width: 4.75rem;
    }
  }
</style>
