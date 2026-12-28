<script lang="ts">
  import { motionLevel, springTiming } from '../../motion';
  import type { CodeInputProps } from './types';

  let {
    value = $bindable(''),
    length = 6,
    error = false,
    disabled = false,
    id = undefined,
    label = 'Verification code',
    autofocus = false,
    oncomplete = undefined
  }: CodeInputProps = $props();

  const SHAKE_FRAMES = 25;
  const SHAKE_WIDTH = 6;

  let shaking: Animation | undefined;
  let root = $state<HTMLElement>();
  let input = $state<HTMLInputElement>();

  const digits = $derived(Array.from({ length }, (_, i) => value[i] ?? ''));
  const caret = $derived(Math.min(value.length, length - 1));
  const half = $derived(length % 2 === 0 ? length / 2 : -1);

  function shake(el: HTMLElement) {
    if (motionLevel() !== 'full') return;
    const frames = Array.from({ length: SHAKE_FRAMES }, (_, i) => {
      const t = i / (SHAKE_FRAMES - 1);
      const x = SHAKE_WIDTH * Math.exp(-4.2 * t) * Math.sin(2 * Math.PI * 3 * t);
      return { translate: `${x.toFixed(2)}px 0px` };
    });
    shaking?.cancel();
    shaking = el.animate(frames, { ...springTiming('glide'), easing: 'linear' });
  }

  function sanitize(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    const digits = el.value.replace(/\D/g, '');
    const next = digits.slice(0, length);
    const full = value.length === length;
    const pasted = (e as InputEvent).inputType === 'insertFromPaste';
    if (full && (pasted ? digits.length > length && next === value : el.value.length > length)) {
      el.value = value;
      return;
    }
    if (next !== el.value) el.value = next;
    value = next;
    if (next.length === length) oncomplete?.(next);
  }

  $effect(() => {
    if (error && root) {
      shake(root);
      input?.select();
    }
  });

  $effect(() => {
    if (autofocus) input?.focus();
  });
</script>

<div class="code" class:code--error={error} bind:this={root}>
  <input
    bind:this={input}
    {id}
    {disabled}
    class="native"
    type="text"
    inputmode="numeric"
    autocomplete="one-time-code"
    pattern="[0-9]*"
    aria-label={label}
    aria-invalid={error || undefined}
    spellcheck="false"
    {value}
    oninput={sanitize}
  />
  <div class="cells" aria-hidden="true">
    {#each digits as d, i (i)}
      <span
        class="cell"
        class:cell--filled={d !== ''}
        class:cell--caret={i === caret && value.length < length}
        class:cell--active={i === caret}
        class:cell--split={i === half - 1}
      >
        {#key d}<span class="digit">{d}</span>{/key}
      </span>
    {/each}
  </div>
</div>

<style>
  .code {
    position: relative;
    width: 100%;
  }
  .native {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: transparent;
    caret-color: transparent;
    font-size: 1rem;
    letter-spacing: 0;
    cursor: text;
    outline: none;
    opacity: 0.001;
  }
  .native:focus {
    outline: var(--focus-ring-width) solid transparent;
  }
  .native::selection {
    background: transparent;
  }
  .cells {
    display: flex;
    gap: var(--gap-control);
  }
  .cell {
    position: relative;
    display: grid;
    flex: 1;
    place-items: center;
    height: 3rem;
    min-width: 0;
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 6%, transparent);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-title-3);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    color: var(--text-default);
    transition:
      box-shadow var(--fade-in) var(--curve-out),
      background-color var(--fade-in) var(--curve-out);
  }
  .cell--split {
    margin-right: var(--gap-control);
  }
  .code:hover .cell {
    background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
  }
  .native:focus + .cells .cell--active {
    background: var(--bg-surface);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .native:focus + .cells .cell--caret::after {
    content: '';
    position: absolute;
    width: 1.5px;
    height: 1.25rem;
    border-radius: 1px;
    background: var(--accent-solid);
  }
  .digit {
    display: block;
    opacity: 1;
    transition:
      opacity var(--fade-in) var(--curve-out),
      scale var(--spring-pop-duration) var(--spring-pop);
    @starting-style {
      opacity: 0;
      scale: calc(1 - 0.2 * var(--motion-move));
    }
  }
  .code--error .cell {
    background: color-mix(in oklab, var(--red-solid) 7%, transparent);
    box-shadow: inset 0 0 0 1px var(--red-6);
    color: var(--red-9);
  }
  .code--error .native:focus + .cells .cell--active {
    background: color-mix(in oklab, var(--red-solid) 7%, transparent);
    box-shadow: inset 0 0 0 1px var(--red-solid);
  }
  .native:disabled + .cells {
    opacity: 0.5;
  }
</style>
