<script lang="ts">
  import type { TextareaProps } from '../../contracts';
  import { ui } from '../../config.svelte';
  import { ids, useField } from './internal/field.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    value = $bindable(''),
    rows = 3,
    autoGrow = false,
    maxRows = 12,
    error = false,
    mono = false,
    maxlength = undefined,
    counter = false,
    size = 'md',
    label = undefined,
    tooltip = undefined,
    class: className = '',
    ...rest
  }: TextareaProps = $props();

  const uid = $props.id();
  const field = useField(
    () => rest.id as string | undefined,
    () => !!(label || rest['aria-label'] || rest['aria-labelledby'])
  );
  const invalid = $derived(error || field.invalid);
  const counted = $derived(counter && maxlength != null);
  let el = $state<HTMLTextAreaElement | null>(null);
  const length = $derived((value ?? '').length);
  const near = $derived(maxlength != null && length >= maxlength * 0.9);

  function fit() {
    if (!el || !autoGrow || !el.getClientRects().length) return;
    const style = getComputedStyle(el);
    const line = parseFloat(style.lineHeight) || 20;
    const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const cap = line * maxRows + pad;
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, cap);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > cap ? 'auto' : 'hidden';
  }

  $effect(() => {
    void value;
    fit();
  });

  $effect(() => {
    if (!ui.refined || !el || !autoGrow) return;
    const sizes = new ResizeObserver(fit);
    sizes.observe(el);
    return () => sizes.disconnect();
  });
</script>

{#snippet control(tipId?: string)}
  <span class="wrap {className}" class:wrap--counter={counted}>
    <textarea
      bind:this={el}
      bind:value
      {rows}
      {maxlength}
      class="area area--{size}"
      class:area--error={error || (ui.refined && field.invalid)}
      class:area--mono={mono}
      class:area--grow={autoGrow}
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-required={field.required}
      {...rest}
      id={field.id}
      aria-describedby={ids(
        rest['aria-describedby'],
        field.describedby,
        counted ? `${uid}-count` : undefined,
        tipId
      )}></textarea>
    {#if counted}
      <span class="count" class:count--near={near} aria-hidden="true">{length}/{maxlength}</span>
      <span id="{uid}-count" hidden>{length} of {maxlength} characters</span>
    {/if}
  </span>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} block>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .wrap {
    position: relative;
    display: block;
    min-width: 0;
  }
  .area {
    display: block;
    width: 100%;
    min-width: 0;
    min-height: var(--space-8);
    padding: calc(var(--space-1) * 1.5) calc(var(--space-1) * 2.75);
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 6%, transparent);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    resize: vertical;
    transition:
      box-shadow var(--dur-fast) ease,
      background-color var(--dur-fast) ease;
  }
  .area--lg {
    min-height: var(--space-10);
    padding: calc(var(--space-1) * 1.75) var(--space-3);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    font-size: var(--text-headline);
  }
  .area--grow {
    resize: none;
    overflow-y: hidden;
  }
  .area--mono {
    font-family: var(--font-mono);
    font-size: var(--text-callout);
    line-height: var(--lh-body);
  }
  .wrap--counter .area {
    padding-bottom: var(--space-6);
  }
  .area::placeholder {
    color: var(--text-muted);
  }
  .area:hover:not(:disabled):not(:focus) {
    background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
  }
  .area:focus {
    outline: var(--focus-ring-width) solid transparent;
    background: var(--bg-surface);
    box-shadow:
      inset 0 0 0 1px var(--accent-solid),
      0 0 0 3.5px color-mix(in oklab, var(--accent-solid) 22%, transparent);
  }
  .area--error,
  .area--error:hover:not(:focus) {
    background: color-mix(in oklab, var(--red-solid) 7%, transparent);
    box-shadow: inset 0 0 0 1px var(--red-6);
  }
  .area--error:focus {
    box-shadow:
      inset 0 0 0 1px var(--red-solid),
      0 0 0 3.5px color-mix(in oklab, var(--red-solid) 22%, transparent);
  }
  .area:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    resize: none;
  }
  .count {
    position: absolute;
    right: calc(var(--space-1) * 2.5);
    bottom: var(--space-2);
    font-size: var(--text-caption);
    line-height: 1;
    color: var(--text-faint);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    pointer-events: none;
    text-box: trim-both cap alphabetic;
  }
  .count--near {
    color: var(--status-warning);
  }
  :global(:where(html.ui-refined)) .count:not(.count--near) {
    color: var(--text-muted);
  }
  @media (pointer: coarse) {
    .area {
      font-size: 1rem;
    }
  }
</style>
