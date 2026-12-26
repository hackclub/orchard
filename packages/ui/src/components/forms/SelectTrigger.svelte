<script lang="ts" module>
  import type { Snippet } from 'svelte';
  import type { ControlBase, Shape, Size } from '../../contracts';

  export interface SelectTriggerProps extends ControlBase {
    prefix?: string;
    value?: string | null;
    placeholder?: string;
    leading?: Snippet;
    open?: boolean;
    loading?: boolean;
    disabled?: boolean;
    size?: Size;
    shape?: Shape;
    block?: boolean;
    mono?: boolean;
    label?: string;
    onclear?: () => void;
  }
</script>

<script lang="ts">
  import { ui } from '../../config.svelte';
  import { fullText } from './internal/clipped';
  import { ids, useField } from './internal/field.svelte';
  import Glyph from './internal/Glyph.svelte';
  import Spinner from './internal/Spinner.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    prefix = undefined,
    value = undefined,
    placeholder = 'Select',
    leading = undefined,
    open = false,
    loading = false,
    disabled = false,
    size = 'md',
    shape = 'rounded',
    block = false,
    mono = false,
    label = undefined,
    onclear = undefined,
    tooltip = undefined,
    class: className = '',
    ...rest
  }: SelectTriggerProps = $props();

  const uid = $props.id();
  const named = $derived(!!(label || rest['aria-label'] || rest['aria-labelledby']));
  const field = useField(
    () => rest.id as string | undefined,
    () => named
  );
  let trigger = $state<HTMLButtonElement | null>(null);
  const clearable = $derived(!!onclear && !!value && !(ui.refined && disabled));

  function clear() {
    onclear?.();
    if (ui.refined) trigger?.focus();
  }
</script>

{#snippet control(tipId?: string)}
  <span class="wrap" class:wrap--block={block}>
    <button
      bind:this={trigger}
      type="button"
      class="trigger trigger--{size} {className}"
      class:trigger--capsule={shape === 'capsule'}
      class:trigger--open={open}
      class:trigger--clearable={clearable}
      class:trigger--error={ui.refined && field.invalid}
      {disabled}
      aria-label={label}
      aria-busy={loading || undefined}
      aria-invalid={field.invalid || undefined}
      {...rest}
      id={field.id}
      aria-labelledby={named || !field.labelId
        ? ids(rest['aria-labelledby'])
        : ids(field.labelId, prefix && `${uid}-prefix`, `${uid}-value`)}
      aria-describedby={ids(rest['aria-describedby'], field.describedby, tipId)}
    >
      {#if leading}<span class="leading">{@render leading()}</span>{/if}
      {#if prefix}<span class="prefix" id="{uid}-prefix">{prefix}</span>{/if}
      <span
        class="value"
        id="{uid}-value"
        class:value--empty={!value}
        class:value--mono={mono && !!value}
        {@attach tooltip ? undefined : fullText}>{value || placeholder}</span
      >
      <span class="chev">
        {#if loading}<Spinner size={13} />{:else}<Glyph name="chevrons" />{/if}
      </span>
    </button>
    {#if clearable}
      <button type="button" class="clear" aria-label="Clear" onclick={clear}
        ><Glyph name="cross" size={13} /></button
      >
    {/if}
  </span>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} {block}>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .wrap {
    position: relative;
    display: inline-flex;
    min-width: 0;
  }
  .wrap--block {
    display: flex;
    width: 100%;
  }
  .wrap--block .trigger {
    flex: 1;
  }
  .trigger {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    max-width: 100%;
    height: var(--space-8);
    padding: 0 var(--space-2) 0 calc(var(--space-1) * 2.5);
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-fast) ease;
  }
  .trigger--sm {
    height: calc(var(--space-1) * 7);
    padding: 0 calc(var(--space-1) * 1.75) 0 var(--space-2);
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    font-size: var(--text-callout);
  }
  .trigger--lg {
    height: calc(var(--space-1) * 9);
    padding: 0 calc(var(--space-1) * 2.25) 0 calc(var(--space-1) * 2.75);
    border-radius: calc(0.625rem * var(--corner-scale));
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
  }
  .trigger--clearable {
    padding-right: calc(var(--space-1) * 7);
  }
  .trigger:hover:not(:disabled),
  .trigger--open {
    background: var(--bg-hover);
  }
  .trigger:active:not(:disabled) {
    background: var(--bg-active);
  }
  .trigger--error {
    box-shadow: inset 0 0 0 1px var(--red-6);
  }
  .trigger:focus-visible {
    outline: var(--focus-ring-width) solid transparent;
    box-shadow:
      inset 0 0 0 1px var(--accent-solid),
      0 0 0 3px var(--focus-ring);
  }
  .trigger:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .leading {
    display: inline-flex;
    flex-shrink: 0;
  }
  .prefix {
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .value {
    min-width: 0;
    overflow: hidden;
    font-weight: var(--weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .value--mono {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-weight: var(--weight-regular);
  }
  .value--empty {
    font-weight: var(--weight-regular);
    color: var(--text-muted);
  }
  .chev {
    display: flex;
    flex-shrink: 0;
    margin-left: auto;
    color: var(--text-muted);
  }
  .clear {
    position: absolute;
    top: 50%;
    right: var(--space-1);
    display: grid;
    place-items: center;
    width: var(--space-5);
    height: var(--space-5);
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    transform: translateY(-50%);
  }
  :global(:where(html.ui-refined)) .clear::after {
    content: '';
    position: absolute;
    inset: calc(var(--space-1) * -0.5);
  }
  .clear:hover {
    background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
    color: var(--text-default);
  }
  .clear:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .trigger--capsule {
    border-radius: var(--radius-pill);
    corner-shape: round;
  }
  .trigger--capsule.trigger--sm {
    padding-inline: var(--space-3) var(--space-2);
  }
  :global(:where(html.ui-refined)) .wrap {
    max-width: 100%;
  }
</style>
