<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { arrive, depart } from '../../motion/index';
  import type { NavItemProps } from '../../contracts';
  import { hint, isTruncated } from './hint';
  import Turn from './Turn.svelte';

  let {
    label,
    href,
    onclick,
    icon,
    active = false,
    tone = 'default',
    count,
    countTone,
    leading,
    trailing,
    liquid = false,
    collapsed = false,
    tooltip,
    class: className,
    ...rest
  }: NavItemProps = $props();

  let text = $state<HTMLElement>();

  const come = (node: HTMLElement) => (collapsed ? { duration: 0 } : arrive(node));
  const go = (node: HTMLElement) => (collapsed ? { duration: 0 } : depart(node));

  const tip = () => {
    if (tooltip) return tooltip;
    if (collapsed) return count === undefined ? label : `${label}, ${count}`;
    return text && isTruncated(text) ? label : null;
  };
</script>

<svelte:element
  this={href ? 'a' : 'button'}
  {href}
  type={href ? undefined : 'button'}
  class={['item', className]}
  class:item--active={active}
  class:item--danger={tone === 'danger'}
  class:item--liquid={liquid}
  class:item--collapsed={collapsed}
  aria-current={active ? (href ? 'page' : 'true') : undefined}
  {onclick}
  {...rest}
  {@attach hint(tip, 'right')}
>
  {#if leading}
    <span class="lead">{@render leading()}</span>
  {:else if icon}
    {@const Mark = icon}
    <span class="tile tile--{tone}"><Icon icon={Mark} text="body" /></span>
  {/if}
  <span class="label" data-allow-clip bind:this={text}>{label}</span>
  {#if count !== undefined}<span class="count count--{countTone ?? tone}" in:come out:go
      ><Turn value={count} pace={1000} /></span
    >{/if}
  {#if trailing}{@render trailing()}{/if}
</svelte:element>

<style>
  .item {
    position: relative;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-label);
    box-sizing: border-box;
    width: 100%;
    height: var(--nav-row-h, var(--row-menu));
    margin: 0;
    padding: 0 var(--space-2) 0 0.375rem;
    border: none;
    border-radius: var(--nav-radius, var(--radius-row));
    corner-shape: var(--corner-capsule);
    background: none;
    color: var(--material-text, var(--text-default));
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-nav);
    font-weight: var(--wt-nav);
    letter-spacing: var(--track-nav);
    text-align: left;
    text-decoration: none;
    cursor: pointer;
    scroll-margin-block: var(--space-10);
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .item:is(:focus-visible, :active) {
    --mark-mix: 50%;
  }
  @media (hover: hover) and (pointer: fine) {
    .item:is(:hover) {
      --mark-mix: 50%;
    }
  }
  .item:is(:focus-visible) {
    background: var(--nav-wash, var(--float-hover));
  }
  @media (hover: hover) and (pointer: fine) {
    .item:is(:hover) {
      background: var(--nav-wash, var(--float-hover));
    }
  }
  .item:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  .item--active,
  .item--active:is(:focus-visible) {
    background: var(--nav-mark, var(--nav-active-bg));
    color: var(--nav-active-fg);
    box-shadow: var(--nav-mark-shadow, var(--nav-active-shadow));
  }
  @media (hover: hover) and (pointer: fine) {
    .item--active:is(:hover) {
      background: var(--nav-mark, var(--nav-active-bg));
      color: var(--nav-active-fg);
      box-shadow: var(--nav-mark-shadow, var(--nav-active-shadow));
    }
  }
  .item:active {
    background: var(--nav-wash, var(--float-press));
  }
  .item--liquid,
  .item--liquid:is(:focus-visible, :active) {
    background: none;
    box-shadow: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .item--liquid:is(:hover) {
      background: none;
      box-shadow: none;
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .item:hover {
      background: none;
    }
    .item--active:hover {
      background: var(--nav-mark, var(--nav-active-bg));
    }
    .item:active {
      background: var(--float-press);
    }
  }
  .tile,
  .lead {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
  }
  .lead {
    --tile-r-max: var(--radius-tile-sm);
  }
  .tile {
    color: var(--material-text-muted, var(--text-muted));
    transition: color var(--fade-color) var(--curve-out);
  }
  .tile--danger {
    color: var(--status-error);
  }
  .item--active .label {
    font-weight: var(--weight-semibold);
  }
  .item--active .tile {
    color: var(--nav-active-icon);
  }
  .label {
    flex: 1;
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .count {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    box-sizing: border-box;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 0.375rem;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: var(--float-hover);
    color: var(--material-text-muted, var(--text-muted));
    font-size: var(--text-caption);
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .item:active .count:not(.count--danger) {
    color: var(--material-text, var(--text-default));
  }
  @media (hover: hover) and (pointer: fine) {
    .item:hover .count:not(.count--danger) {
      color: var(--material-text, var(--text-default));
    }
  }
  .count--danger {
    background: var(--red-solid);
    color: var(--on-solid);
  }
  .label,
  .count {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .item--collapsed {
    width: var(--nav-row-w, var(--nav-row-h, var(--row-menu)));
    padding-left: var(--nav-row-lead, calc((var(--nav-row-h, var(--row-menu)) - 1.5rem) / 2));
  }
  .item--collapsed .label {
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .item--collapsed .count {
    min-width: 0;
    padding: 0;
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    opacity: 0;
    transition:
      opacity var(--fade-out) var(--curve-in),
      position 0s calc(var(--fade-out) * var(--motion-move)) allow-discrete,
      width 0s calc(var(--fade-out) * var(--motion-move)) allow-discrete,
      height 0s calc(var(--fade-out) * var(--motion-move)) allow-discrete,
      overflow 0s calc(var(--fade-out) * var(--motion-move)) allow-discrete,
      min-width 0s calc(var(--fade-out) * var(--motion-move)) allow-discrete,
      padding 0s calc(var(--fade-out) * var(--motion-move)) allow-discrete;
  }
  .item--danger:not(.item--active) {
    color: var(--status-error);
  }
</style>
