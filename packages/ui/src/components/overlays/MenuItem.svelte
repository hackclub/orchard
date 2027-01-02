<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import './overlays.css';
  import { getContext } from 'svelte';
  import type { MenuItemProps } from '../../contracts';
  import Glyph from './Glyph.svelte';
  import Keys from './Keys.svelte';
  import { shortcutCaps } from './keys';
  import { tip } from './tip.svelte';

  let {
    onclick = undefined,
    href = undefined,
    danger = false,
    disabled = false,
    icon = undefined,
    shortcut = undefined,
    trailing = undefined,
    checked = undefined,
    leading = undefined,
    plain = false,
    keepOpen = false,
    description = undefined,
    wrap = false,
    tooltip = undefined,
    children,
    ...rest
  }: MenuItemProps = $props();

  const menu = getContext<{ close: () => void } | undefined>('ui-menu');

  const structured = $derived(
    !!icon || !!leading || !!shortcut || !!trailing || !!description || checked !== undefined
  );
  const role = $derived(checked === undefined ? 'menuitem' : 'menuitemcheckbox');

  function handleClick(e: MouseEvent) {
    onclick?.(e);
    if (!keepOpen) menu?.close();
  }
</script>

{#snippet body()}
  {#if structured}
    {#if checked !== undefined}
      <span class="ui-menu-check check" aria-hidden="true">
        {#if checked}<Glyph name="check" weight="medium" />{/if}
      </span>
    {/if}
    {#if leading}
      <span class="ui-menu-lead leading" class:leading--plain={plain} aria-hidden="true"
        >{@render leading()}</span
      >
    {:else if icon}
      {@const Mark = icon}
      <span class="ui-menu-icon icon" aria-hidden="true"><Icon icon={Mark} text="body" /></span>
    {/if}
    {#if description}
      <span class="label label--stack">
        <span class="label-main">{@render children?.()}</span>
        <span class="desc" class:desc--wrap={wrap}>{description}</span>
      </span>
    {:else}
      <span class="label">{@render children?.()}</span>
    {/if}
    {#if trailing}<span class="trailing">{@render trailing()}</span>{/if}
    {#if shortcut}
      <span class="ui-menu-keys keys"><Keys keys={shortcutCaps(shortcut)} /></span>
    {/if}
  {:else}
    {@render children?.()}
  {/if}
{/snippet}

{#if href && !disabled}
  <a
    {href}
    class="ui-menu-item"
    class:ui-menu-item--danger={danger}
    class:ui-menu-item--reason={disabled && !!description}
    {role}
    aria-checked={checked}
    tabindex="-1"
    onclick={handleClick}
    {@attach tip(() => tooltip)}
    {...rest}
  >
    {@render body()}
  </a>
{:else}
  <button
    type="button"
    class="ui-menu-item"
    class:ui-menu-item--danger={danger}
    class:ui-menu-item--reason={disabled && !!description}
    {role}
    aria-checked={checked}
    tabindex="-1"
    {disabled}
    onclick={handleClick}
    {@attach tip(() => tooltip)}
    {...rest}
  >
    {@render body()}
  </button>
{/if}

<style>
  .leading {
    display: inline-flex;
    flex-shrink: 0;
    width: 1.5rem;
    height: 1.5rem;
    margin-left: calc(var(--space-1) / -2);
    overflow: hidden;
    border-radius: calc(
      max(var(--radius-floor), var(--radius-panel) - var(--float-pad) * 2) * var(--corner-scale)
    );
    corner-shape: var(--corner);
  }
  .leading--plain {
    align-items: center;
    justify-content: center;
    width: 1rem;
    height: 1rem;
    margin-left: 0;
    overflow: visible;
    border-radius: 0;
    box-shadow: none;
  }
  .leading--plain > :global(*) {
    width: auto;
    height: auto;
  }
  .leading:not(.leading--plain) > :global(*) {
    width: 100%;
    height: 100%;
  }
  .check,
  .icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
  }
  .check {
    color: currentColor;
  }
  .icon {
    color: var(--material-regular-text-muted);
  }
  :global(.ui-menu-item--danger) .icon {
    color: currentColor;
  }
  .label {
    display: block;
    flex: 1;
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .label--stack {
    display: flex;
    flex-direction: column;
    gap: 0;
    text-box: normal;
    padding-block: 0;
    margin-block: 0;
  }
  .label-main {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .desc {
    margin-top: calc(var(--space-1) / 2);
    overflow: hidden;
    color: var(--material-regular-text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    text-overflow: ellipsis;
  }
  .ui-menu-item--reason:disabled .icon,
  .ui-menu-item--reason:disabled .leading,
  .ui-menu-item--reason:disabled .label-main {
    color: var(--material-regular-text-muted);
  }
  .desc--wrap {
    white-space: normal;
    text-wrap: pretty;
  }
  .trailing {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    margin-left: auto;
    padding-left: var(--space-3);
  }
  .keys {
    display: inline-flex;
    flex-shrink: 0;
    margin-left: auto;
    padding-left: var(--space-6);
  }
  .keys :global(.ui-kbds) {
    gap: var(--space-1);
  }
  .keys :global(.ui-kbd) {
    min-width: 0;
    height: auto;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--material-regular-text-muted);
    font-size: var(--text-callout);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  :global(.ui-menu-item--danger) .keys :global(.ui-kbd) {
    color: color-mix(in oklab, currentColor 60%, transparent);
  }
</style>
