<script lang="ts">
  import { lift } from '../../motion/index';
  import Tooltip from '../overlays/Tooltip.svelte';
  import type { SwatchPickerProps } from './types';

  let {
    options,
    value = $bindable(null),
    label,
    size = 24,
    disabled = false,
    onchange = undefined
  }: SwatchPickerProps = $props();

  const buttons: Record<string, HTMLButtonElement> = $state({});
  const focusable = $derived(
    options.some((o) => o.value === value) ? value : (options[0]?.value ?? null)
  );

  function pick(next: string) {
    value = next;
    onchange?.(next);
  }

  function move(event: KeyboardEvent, index: number) {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    buttons[next.value]?.focus();
    pick(next.value);
  }
</script>

<div class="swatches" role="radiogroup" aria-label={label} style:--swatch={`${size}px`}>
  {#each options as opt, i (opt.value)}
    <Tooltip text={opt.label} placement="bottom">
      <button
        bind:this={buttons[opt.value]}
        type="button"
        role="radio"
        class="swatch"
        aria-checked={value === opt.value}
        aria-label={opt.label}
        tabindex={focusable === opt.value ? 0 : -1}
        style:background={opt.fill}
        {disabled}
        onclick={() => pick(opt.value)}
        onkeydown={(e) => move(e, i)}
        {@attach lift('control')}
      >
        <span class="ring" aria-hidden="true"></span>
        {#if opt.dot}<span class="dot" style:background={opt.dot}></span>{/if}
      </button>
    </Tooltip>
  {/each}
</div>

<style>
  .swatches {
    --swatch-gap: var(--gap-control);
    margin: calc(var(--swatch-gap) / -2);
    line-height: 0;
    text-align: var(--swatch-align, start);
    text-wrap: var(--swatch-wrap, wrap);
  }
  .swatches > :global(:not([popover])) {
    margin: calc(var(--swatch-gap) / 2);
    vertical-align: top;
  }
  .swatch {
    --motion-also: scale var(--spring-lift-duration) var(--spring-lift);
    display: grid;
    place-items: center;
    width: var(--swatch);
    height: var(--swatch);
    padding: 0;
    border: none;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--neutral-10) 12%, transparent);
    cursor: pointer;
  }
  .swatches:has([aria-checked='true']) .swatch {
    scale: calc(1 - 0.06 * var(--motion-move));
  }
  .swatches .swatch[aria-checked='true'] {
    scale: calc(1 + 0.08 * var(--motion-move));
  }
  .ring {
    position: absolute;
    inset: calc(var(--space-1) * -1);
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px var(--accent);
    opacity: 0;
    scale: calc(1 - 0.15 * var(--motion-move));
    transition:
      opacity var(--fade-out) var(--curve-in),
      scale var(--spring-pop-duration) var(--spring-pop);
    pointer-events: none;
  }
  .swatch[aria-checked='true'] .ring {
    opacity: 1;
    scale: 1;
    transition:
      opacity var(--fade-in) var(--curve-out),
      scale var(--spring-pop-duration) var(--spring-pop);
  }
  .swatch[aria-checked='true']:focus-visible {
    outline-offset: calc(var(--space-1) + var(--focus-ring-offset));
  }
  .swatch:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  @media (pointer: coarse) {
    .swatches {
      --swatch-gap: var(--gap-row);
    }
    .swatch::before {
      inset: -0.625rem -0.375rem;
      background: none;
    }
  }
  .dot {
    width: 38%;
    height: 38%;
    border-radius: 50%;
  }
</style>
