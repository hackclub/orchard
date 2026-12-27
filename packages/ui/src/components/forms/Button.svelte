<script lang="ts">
  import type { ButtonProps } from '../../contracts';
  import { fullText } from './internal/clipped';
  import { ids } from './internal/field.svelte';
  import Spinner from './internal/Spinner.svelte';
  import Tip from './internal/Tip.svelte';
  import Kbd from './Kbd.svelte';

  let {
    variant = 'secondary',
    size = 'md',
    shape: _shape = 'rounded',
    href = undefined,
    type = 'button',
    loading = false,
    disabled = false,
    icon = undefined,
    iconRight = undefined,
    leading = undefined,
    label = undefined,
    shortcut = undefined,
    tooltip = undefined,
    class: className = '',
    children,
    ...rest
  }: ButtonProps = $props();

  const iconOnly = $derived(!children && !!icon);
  const iconSize = $derived(size === 'sm' ? 14 : size === 'lg' ? 18 : 16);
  const name = $derived(rest['aria-label'] ?? label);
</script>

{#snippet body()}
  {#if loading}
    <Spinner size={iconSize} />
  {:else if icon}
    {@const Leading = icon}
    <Leading size={iconSize} aria-hidden="true" />
  {:else if leading}
    <span class="leading" aria-hidden="true">{@render leading()}</span>
  {/if}
  {#if children}<span class="label" {@attach tooltip ? undefined : fullText}
      >{@render children()}</span
    >{/if}
  {#if shortcut && !tooltip && !iconOnly}<Kbd keys={shortcut} />{/if}
  {#if iconRight && !loading}
    {@const Trailing = iconRight}
    <Trailing size={iconSize} aria-hidden="true" />
  {/if}
{/snippet}

{#snippet control(tipId?: string)}
  {@const describedby = ids(rest['aria-describedby'], tooltip === name ? undefined : tipId)}
  {#if href && !disabled && !loading}
    <a
      {href}
      class="button button--{variant} button--{size} {className}"
      class:button--icon={iconOnly}
      aria-label={label}
      {...rest}
      aria-describedby={describedby}>{@render body()}</a
    >
  {:else}
    <button
      {type}
      class="button button--{variant} button--{size} {className}"
      class:button--icon={iconOnly}
      class:button--loading={loading}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={label}
      {...rest}
      aria-describedby={describedby}>{@render body()}</button
    >
  {/if}
{/snippet}

{#if tooltip}
  <Tip text={tooltip} {shortcut}>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .button {
    --rond: var(--rond-control);
    --button-size: var(--space-8);
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: calc(var(--space-1) * 1.5);
    flex-shrink: 0;
    max-width: 100%;
    height: var(--button-size);
    padding: 0 calc(var(--space-1) * 3.25);
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    letter-spacing: -0.005em;
    line-height: 1;
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    user-select: none;
    isolation: isolate;
    transition:
      background-color var(--dur-fast) ease,
      color var(--dur-fast) ease,
      opacity var(--dur-fast) ease,
      transform var(--spring-press-duration) var(--spring-press);
  }
  .button:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .button:active:not(:disabled) {
    transform: scale(0.96);
    --rond: var(--rond-press);
  }
  :global(html.motion-reduce:where(.ui-refined)) .button:active:not(:disabled) {
    transform: none;
  }
  .button:disabled {
    cursor: default;
    opacity: 0.4;
  }
  .button--loading:disabled {
    opacity: 0.75;
  }
  .button--sm {
    --button-size: calc(var(--space-1) * 7);
    padding: 0 calc(var(--space-1) * 2.5);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    font-size: var(--text-callout);
    gap: calc(var(--space-1) * 1.25);
  }
  .button--lg {
    --button-size: var(--space-10);
    padding: 0 calc(var(--space-1) * 4.5);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    font-size: var(--text-headline);
    gap: var(--space-2);
  }
  .button--icon {
    width: var(--button-size);
    padding: 0;
  }
  .button > :global(svg) {
    flex-shrink: 0;
  }
  .leading {
    display: flex;
    flex-shrink: 0;
  }
  .label {
    display: block;
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    text-box: trim-both cap alphabetic;
    transition: font-variation-settings var(--spring-press-duration) var(--spring-press);
  }
  .label :global(svg) {
    position: relative;
    top: calc(0.5ex - 0.5cap);
    display: inline-block;
    vertical-align: middle;
  }

  .button--primary {
    background-color: var(--accent-solid);
    color: var(--on-solid);
    box-shadow:
      inset 0 1px 0 color-mix(in oklab, var(--on-solid) 12%, transparent),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 14%, transparent);
  }
  .button--primary:hover:not(:disabled) {
    background-color: var(--accent-solid-hover);
  }
  .button--secondary {
    background: color-mix(in oklab, var(--neutral-10) 7%, transparent);
    color: var(--text-default);
  }
  .button--secondary:hover:not(:disabled) {
    background: color-mix(in oklab, var(--neutral-10) 11%, transparent);
  }
  .button--tinted {
    background: color-mix(in oklab, var(--accent-solid) 13%, transparent);
    color: var(--accent-9);
  }
  .button--tinted:hover:not(:disabled) {
    background: color-mix(in oklab, var(--accent-solid) 19%, transparent);
  }
  .button--ghost {
    background: transparent;
    color: var(--text-muted);
  }
  .button--ghost:hover:not(:disabled) {
    background: color-mix(in oklab, var(--neutral-10) 7%, transparent);
    color: var(--text-default);
  }
  .button--danger {
    background: color-mix(in oklab, var(--red-solid) 12%, transparent);
    color: var(--red-9);
  }
  .button--danger:hover:not(:disabled) {
    background: color-mix(in oklab, var(--red-solid) 18%, transparent);
  }
  .button--media {
    background: var(--on-media-fill);
    color: var(--on-media);
    box-shadow: inset 0 0 0 0.5px var(--on-media-edge);
  }
  .button--media:hover:not(:disabled) {
    background: var(--on-media-fill-hover);
  }
  @media (pointer: coarse) {
    .button::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: max(100%, 2.75rem);
      height: 2.75rem;
      translate: -50% -50%;
    }
  }
</style>
