<script lang="ts">
  import { Minus, Plus } from 'lucide-svelte';
  import { press } from '../../motion/index';
  import type { StepperProps } from './types';

  let {
    value = $bindable(1),
    min = 1,
    max = 99,
    step = 1,
    disabled = false,
    label = undefined,
    suffix = undefined,
    size = 'md',
    shape: _shape = 'rounded',
    id = undefined,
    onchange = undefined
  }: StepperProps = $props();

  let hold: ReturnType<typeof setTimeout> | undefined;
  let repeat: ReturnType<typeof setInterval> | undefined;
  let repeated = false;
  let typed: { from: number; to: number } | undefined;
  let draft = $state<number | null | undefined>();

  const shown = $derived(draft === undefined ? value : draft);

  $effect(() => stopHold);

  function clamp(n: number): number {
    if (!Number.isFinite(n)) return min;
    const snapped = min + Math.round((n - min) / step) * step;
    return Number(Math.min(max, Math.max(min, snapped)).toFixed(6));
  }

  const reported = () => (typed && Object.is(typed.to, value) ? typed.from : value);

  function type(next: number | null) {
    const from = reported();
    draft = next;
    value = next ?? from;
    typed = { from, to: value };
  }

  function apply(next: number, before: number) {
    const from = reported();
    typed = undefined;
    draft = undefined;
    value = clamp(next);
    if (value !== from || value !== before) onchange?.(value);
  }

  function settle() {
    if (draft === undefined) return;
    const next = draft ?? reported();
    apply(next, clamp(next));
  }

  function nudge(dir: 1 | -1) {
    const before = draft ?? value;
    apply(before + dir * step, before);
    if (value <= min || value >= max) stopHold();
  }

  function startHold(dir: 1 | -1, event: PointerEvent) {
    if (event.button !== 0) return;
    stopHold();
    repeated = false;
    hold = setTimeout(() => {
      repeat = setInterval(() => {
        repeated = true;
        nudge(dir);
      }, 70);
    }, 420);
  }

  function stopHold() {
    clearTimeout(hold);
    clearInterval(repeat);
  }

  function click(dir: 1 | -1) {
    if (repeated) {
      repeated = false;
      return;
    }
    nudge(dir);
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      nudge(1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      nudge(-1);
    } else if (event.key === 'Enter') {
      settle();
    }
  }
</script>

<div
  class="stepper stepper--{size} "
  class:stepper--disabled={disabled}
  data-disabled={disabled || undefined}
  role="group"
  aria-label={label}
>
  <button
    type="button"
    class="step"
    aria-label="Decrease"
    disabled={disabled || value <= min}
    onclick={() => click(-1)}
    onpointerdown={(e) => startHold(-1, e)}
    onpointerup={stopHold}
    onpointerleave={stopHold}
    onpointercancel={stopHold}
    {@attach press('control')}
  >
    <Minus size={14} strokeWidth={2.25} />
  </button>
  <span class="field">
    <input
      {id}
      type="number"
      class="num"
      inputmode="numeric"
      {min}
      {max}
      {step}
      {disabled}
      aria-label={label}
      bind:value={() => shown, type}
      onkeydown={onKey}
      onblur={settle}
      style:width="{Math.max(String(max).length, String(shown ?? '').length, 1) + 0.5}ch"
    />
    {#if suffix}<span class="suffix">{suffix}</span>{/if}
  </span>
  <button
    type="button"
    class="step"
    aria-label="Increase"
    disabled={disabled || value >= max}
    onclick={() => click(1)}
    onpointerdown={(e) => startHold(1, e)}
    onpointerup={stopHold}
    onpointerleave={stopHold}
    onpointercancel={stopHold}
    {@attach press('control')}
  >
    <Plus size={14} strokeWidth={2.25} />
  </button>
</div>

<style>
  .stepper {
    --stepper-r: var(--radius-control);
    --stepper-pad: 0.125rem;
    --step: 1.75rem;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    width: fit-content;
    height: var(--control-md);
    padding: var(--stepper-pad);
    border-radius: calc(var(--stepper-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
  }
  .stepper--sm {
    --stepper-r: var(--radius-control-sm);
    --step: 1.5rem;
    height: var(--control-sm);
  }
  .stepper--sm .num,
  .stepper--sm .suffix {
    font-size: var(--text-footnote);
  }
  .stepper--disabled,
  .stepper--disabled :is(.num, .suffix) {
    color: var(--text-faint);
  }
  .step {
    display: grid;
    place-items: center;
    width: var(--step);
    height: var(--step);
    padding: 0;
    border: none;
    border-radius: calc((var(--stepper-r) - var(--stepper-pad)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    --motion-also:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .step:hover:not(:disabled) {
      background: var(--bg-hover);
      color: var(--text-default);
    }
  }
  .step:active:not(:disabled) {
    background: var(--bg-active);
  }
  .step:disabled {
    color: var(--text-faint);
    cursor: default;
  }
  .step:focus-visible {
    background: var(--bg-hover);
    color: var(--text-default);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  .field {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--gap-hint);
    min-width: 2.25rem;
    padding: 0 var(--space-1);
    cursor: text;
  }
  .num {
    min-width: 1.5ch;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-align: center;
    appearance: textfield;
    -moz-appearance: textfield;
  }
  .num::-webkit-outer-spin-button,
  .num::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  .num:focus {
    outline: var(--focus-ring-width) solid transparent;
  }
  .stepper:has(.num:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .stepper:has(:global([aria-invalid='true'])) {
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  .stepper:has(:global([aria-invalid='true']:focus-visible)) {
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  .suffix {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
    white-space: nowrap;
  }
  @media (pointer: coarse) {
    .num {
      font-size: 1rem;
    }
    .step {
      position: relative;
    }
    .step::after {
      content: '';
      position: absolute;
      inset: calc(var(--reach) * -1);
    }
    .stepper {
      --reach: calc((2.75rem - var(--step)) / 2);
    }
    .field {
      min-width: calc(2.25rem + var(--reach) * 2);
      padding: 0 var(--reach);
    }
  }
</style>
