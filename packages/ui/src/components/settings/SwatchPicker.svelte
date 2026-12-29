<script lang="ts">
  import { lift } from '../../motion/index';
  import Tooltip from '../overlays/Tooltip.svelte';
  import { follow } from './motion.svelte';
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

  const picked = () => (value == null ? null : buttons[value]?.parentElement);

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
  <span class="ring" data-swatch-ring aria-hidden="true" {@attach follow(picked)}></span>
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
        {#if opt.dot}<span class="dot" style:background={opt.dot}></span>{/if}
      </button>
    </Tooltip>
  {/each}
</div>

<style>
  .swatches {
    --swatch-gap: var(--gap-control);
    position: relative;
    margin: calc(var(--swatch-gap) / -2);
    line-height: 0;
    text-align: var(--swatch-align, start);
    text-wrap: var(--swatch-wrap, wrap);
  }
  .swatches > :global(:not([popover], [data-swatch-ring])) {
    margin: calc(var(--swatch-gap) / 2);
    vertical-align: top;
  }
  .swatch {
    --size: 1;
    --motion-also: scale calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
    display: grid;
    place-items: center;
    width: var(--swatch);
    height: var(--swatch);
    padding: 0;
    border: none;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--neutral-10) 12%, transparent);
    cursor: pointer;
    scale: var(--size);
  }
  .swatches:has([aria-checked='true']) .swatch {
    --size: calc(1 - 0.06 * var(--motion-move));
  }
  .swatches .swatch[aria-checked='true'] {
    --size: calc(1 + 0.08 * var(--motion-move));
  }
  .ring {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    border-radius: 50%;
    opacity: 0;
    transform-origin: 0 0;
    pointer-events: none;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .ring::after {
    content: '';
    position: absolute;
    inset: calc(var(--space-1) * -1);
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  .ring:global([data-on]) {
    opacity: 1;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .swatches:has(.swatch:disabled) .ring {
    opacity: var(--opacity-disabled);
  }
  .swatch[aria-checked='true']:focus-visible {
    outline-offset: calc(var(--space-1) + var(--focus-ring-offset));
  }
  .swatch:disabled {
    opacity: var(--opacity-disabled);
    cursor: not-allowed;
  }
  @media (pointer: coarse) {
    .swatches {
      --swatch-gap: max(var(--gap-row), 2.75rem - var(--swatch));
    }
    .swatch::before {
      inset: min(0px, (var(--swatch) - 2.75rem / var(--size)) / 2);
      background: none;
    }
  }
  .dot {
    width: 38%;
    height: 38%;
    border-radius: 50%;
  }
</style>
