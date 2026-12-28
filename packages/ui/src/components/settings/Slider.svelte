<script lang="ts">
  import { untrack } from 'svelte';
  import { drive, motionLevel } from '../../motion/index';
  import type { SliderProps } from './types';

  let {
    value = $bindable(1),
    min = 0,
    max = 10,
    step = 1,
    label,
    disabled = false,
    ticks = false,
    showValue = false,
    track = undefined,
    thumb = undefined,
    valueText = undefined,
    onchange = undefined
  }: SliderProps = $props();

  let trackEl = $state<HTMLDivElement | null>(null);
  let pressed = $state(false);
  let caught = false;
  let fresh = false;
  let dragStartValue = $state(value);

  const span = $derived(Math.max(step, max - min));
  const ratio = $derived((clamp(value) - min) / span);
  const start = untrack(() => ratio);
  const knob = drive(
    { at: start },
    ({ at }) => trackEl?.style.setProperty('--ratio', at.toFixed(5)),
    0.0005
  );

  $effect(() => {
    const at = ratio;
    if (!pressed) settle(at);
  });
  $effect(() => () => knob.stop());

  function settle(at: number) {
    if (motionLevel() === 'full') return knob.to({ at }, 'glide');
    knob.stop();
    knob.jump({ at });
  }

  function hold(at: number) {
    const far = Math.abs(at - knob.values.at) * travel() > 1.5;
    const chase = motionLevel() === 'full' && far && !caught && (fresh || knob.moving());
    fresh = false;
    if (chase) return knob.to({ at }, 'track');
    caught = true;
    knob.stop();
    knob.jump({ at });
  }

  const tickValues = $derived(
    ticks && span / step <= 20
      ? Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => min + i * step)
      : []
  );

  function clamp(next: number) {
    return Math.min(max, Math.max(min, next));
  }

  function commit(next: number) {
    const snapped = clamp(min + Math.round((next - min) / step) * step);
    const rounded = Number(snapped.toFixed(6));
    if (rounded === value) return;
    value = rounded;
    onchange?.(rounded);
  }

  function travel() {
    const rect = trackEl?.getBoundingClientRect();
    return rect ? Math.max(1, rect.width - rect.height) : 1;
  }

  function ratioAt(clientX: number) {
    if (!trackEl) return ratio;
    const rect = trackEl.getBoundingClientRect();
    const inset = rect.height / 2;
    return Math.max(0, Math.min(1, (clientX - rect.left - inset) / travel()));
  }

  function follow(clientX: number) {
    const at = ratioAt(clientX);
    hold(at);
    commit(min + at * span);
  }

  function onPointerDown(event: PointerEvent) {
    if (disabled || !trackEl || event.button !== 0) return;
    pressed = true;
    caught = false;
    fresh = true;
    dragStartValue = value;
    trackEl.setPointerCapture(event.pointerId);
    follow(event.clientX);
  }

  function onPointerMove(event: PointerEvent) {
    if (!pressed) return;
    follow(event.clientX);
  }

  function release(event: PointerEvent) {
    if (!pressed || !trackEl) return;
    pressed = false;
    if (trackEl.hasPointerCapture(event.pointerId)) trackEl.releasePointerCapture(event.pointerId);
  }

  function onPointerCancel(event: PointerEvent) {
    if (!pressed) return;
    release(event);
    commit(dragStartValue);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (disabled) return;
    const arrow = event.shiftKey ? step * 10 : step;
    const keys: Record<string, number> = {
      ArrowRight: arrow,
      ArrowUp: arrow,
      ArrowLeft: -arrow,
      ArrowDown: -arrow,
      PageUp: step * 5,
      PageDown: -step * 5
    };
    if (event.key === 'Home') {
      event.preventDefault();
      commit(min);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      commit(max);
      return;
    }
    const delta = keys[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    commit(value + delta);
  }
</script>

<div class="slider" class:slider--disabled={disabled} class:slider--value={showValue}>
  <div
    bind:this={trackEl}
    class="hit"
    class:hit--pressed={pressed}
    class:hit--track={!!track}
    style:--ratio={start}
    style:--track={track}
    style:--thumb={thumb}
    role="slider"
    tabindex={disabled ? -1 : 0}
    aria-label={label}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={value}
    aria-valuetext={valueText}
    aria-disabled={disabled}
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={release}
    onpointercancel={onPointerCancel}
    onkeydown={onKeyDown}
  >
    <div class="groove">
      <div class="travel">
        <div class="mover">
          <div class="fill"></div>
        </div>
      </div>
    </div>
    {#if tickValues.length}
      <div class="travel" aria-hidden="true">
        {#each tickValues as tick (tick)}
          <span
            class="tick"
            class:tick--on={tick <= value}
            style:left="{((tick - min) / span) * 100}%"
          ></span>
        {/each}
      </div>
    {/if}
    <div class="travel" aria-hidden="true">
      <div class="mover">
        <span class="knob"></span>
      </div>
    </div>
  </div>
  {#if showValue}<span class="readout" aria-hidden="true">{value}</span>{/if}
</div>

<style>
  .slider {
    width: 100%;
    min-width: 0;
  }
  .slider--value {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
  }
  .slider--value .hit {
    flex: 1;
    min-width: 0;
  }
  .readout {
    flex-shrink: 0;
    min-width: 2ch;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-align: right;
  }
  .hit {
    --knob: 1.25rem;
    position: relative;
    width: 100%;
    height: var(--knob);
    margin-block: 0.375rem;
    border-radius: var(--radius-pill);
    cursor: pointer;
    outline: var(--focus-ring-width) none transparent;
    touch-action: none;
    user-select: none;
  }
  .slider--disabled .hit {
    cursor: not-allowed;
    opacity: var(--opacity-disabled);
  }
  .groove {
    position: absolute;
    top: 50%;
    left: 0;
    right: 0;
    height: 0.25rem;
    margin-top: -0.125rem;
    border-radius: var(--radius-pill);
    background: var(--bg-active);
    overflow: hidden;
  }
  .travel {
    position: absolute;
    inset: 0 calc(var(--knob) / 2);
    pointer-events: none;
  }
  .mover {
    position: absolute;
    inset: 0 100% 0 -100%;
    transform: translateX(calc(var(--ratio) * 100%));
  }
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    right: 0;
    width: calc(100% + var(--knob));
    background: var(--accent);
  }
  .tick {
    position: absolute;
    top: 50%;
    width: 0.25rem;
    height: 0.25rem;
    margin: -0.125rem 0 0 -0.125rem;
    border-radius: 50%;
    background: var(--neutral-6);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .tick--on {
    background: color-mix(in oklab, var(--text-on-accent) 70%, transparent);
  }
  .knob {
    position: absolute;
    top: 50%;
    left: 100%;
    width: var(--knob);
    height: var(--knob);
    margin: calc(var(--knob) / -2) 0 0 calc(var(--knob) / -2);
    border-radius: 50%;
    background: white;
    box-shadow:
      0 0 0 0.5px color-mix(in oklab, black 14%, transparent),
      0 1px 2px color-mix(in oklab, black 14%, transparent),
      0 3px 8px color-mix(in oklab, black 10%, transparent);
    transition: transform calc(var(--hover-out) * var(--motion-move)) var(--curve-out);
  }
  .hit--track {
    --knob: 1.5rem;
    margin-block: 0;
  }
  .hit--track .groove {
    height: 0.75rem;
    margin-top: -0.375rem;
    background: var(--track);
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--neutral-10) 14%, transparent);
  }
  .hit--track .fill {
    display: none;
  }
  .hit--track .knob {
    border: 3px solid white;
    background: var(--thumb, white);
    background-clip: padding-box;
  }
  .hit--track .knob::after {
    inset: -6px;
  }
  @media (hover: hover) and (pointer: fine) {
    .hit:hover:not([aria-disabled='true']) .knob {
      transform: scale(calc(1 + 0.06 * var(--motion-move)));
    }
  }
  .hit--pressed .knob {
    transform: scale(calc(1 + 0.12 * var(--motion-move)));
  }
  @media (hover: hover) and (pointer: fine) {
    .hit--pressed:hover .knob {
      transform: scale(calc(1 + 0.12 * var(--motion-move)));
    }
  }
  .knob::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    box-shadow: 0 0 0 var(--focus-ring-width) var(--focus-ring-color);
    opacity: 0;
    transition: none;
  }
  .hit:focus-visible {
    outline-style: solid;
  }
  .hit:focus-visible .knob::after {
    opacity: 1;
  }
  @media (pointer: coarse) {
    .hit::before {
      content: '';
      position: absolute;
      inset: -0.75rem 0;
    }
  }
</style>
