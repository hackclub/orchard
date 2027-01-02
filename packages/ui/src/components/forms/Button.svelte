<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import './internal/controls.css';
  import type { ButtonProps } from '../../contracts';
  import { arrive, depart, lift, press } from '../../motion/index';
  import { fullText } from './internal/clipped';
  import { ids } from './internal/field.svelte';
  import Spinner from './internal/Spinner.svelte';
  import Tip from './internal/Tip.svelte';
  import { widen } from './internal/widen';
  import Kbd from './Kbd.svelte';

  let {
    variant = 'secondary',
    size = 'md',
    shape = 'rounded',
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
  const opens = $derived(!!rest['aria-haspopup']);
  const name = $derived(rest['aria-label'] ?? label);
</script>

{#snippet busy()}
  {#if loading}
    <span class="spin" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}
      ><Spinner size={iconSize} /></span
    >
  {/if}
{/snippet}

{#snippet mark(Mark: NonNullable<ButtonProps['icon']>)}
  {#key Mark}
    <span class="glyph" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}
      ><Icon icon={Mark} size={iconSize} /></span
    >
  {/key}
{/snippet}

{#snippet body()}
  <span class="hit" aria-hidden="true"></span>
  {#if icon || leading}
    <span class="ui-swap mark" data-busy={loading || undefined} aria-hidden="true">
      {#if icon}{@render mark(icon)}{:else}<span class="leading">{@render leading?.()}</span>{/if}
      {@render busy()}
    </span>
  {:else if loading && !iconRight}
    <span class="spin" transition:widen><Spinner size={iconSize} /></span>
  {/if}
  {#if children}<span class="label" {@attach tooltip ? undefined : fullText}
      >{@render children()}</span
    >{/if}
  {#if shortcut && !tooltip && !iconOnly}<Kbd keys={shortcut} />{/if}
  {#if iconRight}
    <span
      class="ui-swap mark"
      data-busy={(loading && !icon && !leading) || undefined}
      aria-hidden="true"
    >
      {@render mark(iconRight)}
      {#if !icon && !leading}{@render busy()}{/if}
    </span>
  {/if}
{/snippet}

{#snippet control(tipId?: string)}
  {@const describedby = ids(rest['aria-describedby'], tooltip === name ? undefined : tipId)}
  {#if href && !disabled && !loading}
    <a
      {href}
      class="button ui-control ui-control--{size} button--{variant} button--{size} {className}"
      class:button--icon={iconOnly}
      class:button--capsule={shape === 'capsule'}
      data-lift="control"
      {@attach lift('control')}
      {@attach opens ? press('tint') : undefined}
      aria-label={label}
      {...rest}
      aria-describedby={describedby}>{@render body()}</a
    >
  {:else}
    <button
      {type}
      class="button ui-control ui-control--{size} button--{variant} button--{size} {className}"
      class:button--icon={iconOnly}
      class:button--capsule={shape === 'capsule'}
      data-lift="control"
      {@attach lift('control')}
      {@attach opens ? press('tint') : undefined}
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
    --button-gap: var(--gap-control-sm);
    --motion-also:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out), box-shadow var(--fade-color) var(--curve-out);
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--button-gap);
    flex-shrink: 0;
    max-width: 100%;
    height: var(--ctl-h);
    padding: 0 var(--ctl-pad);
    border: none;
    border-radius: var(--ctl-r);
    corner-shape: var(--corner-capsule);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-button);
    font-weight: var(--wt-button);
    letter-spacing: var(--track-button);
    line-height: 1;
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    user-select: none;
    isolation: isolate;
  }
  .button--sm {
    --button-gap: calc(var(--space-1) * 1.25);
    font-size: var(--text-button-sm);
    font-weight: var(--wt-button-sm);
    letter-spacing: var(--track-button-sm);
  }
  .button--lg {
    --button-gap: var(--gap-control);
    font-size: var(--text-button-lg);
    font-weight: var(--wt-button-lg);
    letter-spacing: var(--track-button-lg);
  }
  .button:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .button:active:not(:disabled) {
    --rond: var(--rond-press);
  }
  .button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .button--loading:disabled {
    opacity: 0.75;
  }
  .button--icon {
    flex: none;
    width: var(--ctl-h);
    min-width: var(--ctl-h);
    max-width: none;
    padding: 0;
    border-radius: calc(var(--ctl-square) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .button--capsule {
    border-radius: var(--radius-pill);
    corner-shape: var(--corner-capsule);
  }
  .glyph,
  .leading {
    display: flex;
    flex-shrink: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .mark[data-busy] > :not(.spin) {
    opacity: 0;
  }
  .spin {
    display: flex;
    justify-content: center;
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
    box-shadow: 0 1px 2px color-mix(in oklab, var(--neutral-10) 14%, transparent);
  }
  .button--secondary {
    background-color: color-mix(in oklab, var(--neutral-10) 7%, transparent);
    color: var(--text-default);
  }
  .button--tinted {
    background-color: color-mix(in oklab, var(--accent-solid) 13%, transparent);
    color: var(--tinted-text);
  }
  .button--ghost {
    background-color: transparent;
    color: var(--text-muted);
  }
  .button--danger {
    background-color: color-mix(in oklab, var(--red-solid) 12%, transparent);
    color: var(--danger-text);
  }
  .button--media {
    background-color: var(--on-media-fill);
    color: var(--on-media);
  }
  .button--media:focus-visible {
    outline-color: var(--on-media);
    box-shadow: 0 0 0 var(--focus-ring-offset) oklch(from var(--on-media-pill) l c h / 0.8);
  }
  .button[aria-pressed='true'] {
    background: var(--neutral-solid);
    color: var(--on-solid);
    box-shadow: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .button.button[aria-pressed='true']:hover:not(:disabled) {
      background: color-mix(in oklab, var(--neutral-solid) 92%, var(--ink));
      color: var(--on-solid);
    }
    .button--primary:hover:not(:disabled) {
      background-color: var(--accent-solid-hover);
    }
    .button--secondary:hover:not(:disabled) {
      background-color: color-mix(in oklab, var(--neutral-10) 11%, transparent);
    }
    .button--tinted:hover:not(:disabled) {
      background-color: color-mix(in oklab, var(--accent-solid) 19%, transparent);
    }
    .button--ghost:hover:not(:disabled) {
      background-color: color-mix(in oklab, var(--neutral-10) 7%, transparent);
      color: var(--text-default);
    }
    .button--danger:hover:not(:disabled) {
      background-color: color-mix(in oklab, var(--red-solid) 18%, transparent);
    }
    .button--media:hover:not(:disabled) {
      background-color: var(--on-media-fill-hover);
    }
  }
  .button--ghost:active:not(:disabled, [aria-pressed='true']) {
    background-color: transparent;
  }
  :is(.button--tinted, .button--danger):active:not(:disabled),
  .button--ghost:active:not(:disabled, [aria-pressed='true']),
  .button:not(.button--primary):active:not(:disabled) :global(:is(.kbd, .text-muted)) {
    color: var(--text-default);
  }
  .hit {
    display: none;
  }
  @media (pointer: coarse) {
    .hit {
      position: absolute;
      top: 50%;
      left: 50%;
      display: block;
      width: max(100%, 2.75rem);
      height: 2.75rem;
      translate: -50% -50%;
    }
  }
  :global(html.contrast-high) .button:disabled:not(.button--loading) {
    background: var(--neutral-2);
    box-shadow: none;
    color: var(--text-faint);
    opacity: 1;
  }
  :global(html.contrast-high) .button--ghost:disabled:not(.button--loading) {
    background: transparent;
  }
  :global(html.contrast-high) .button--loading:disabled {
    opacity: 1;
  }
  @media (prefers-contrast: more) {
    :global(html:root) .button:disabled:not(.button--loading) {
      background: var(--neutral-2);
      box-shadow: none;
      color: var(--text-faint);
      opacity: 1;
    }
    :global(html:root) .button--ghost:disabled:not(.button--loading) {
      background: transparent;
    }
    :global(html:root) .button--loading:disabled {
      opacity: 1;
    }
  }
</style>
