<script lang="ts" generics="T extends string">
  import type { TabItem, TabsProps } from '../../../contracts';
  import { slidingIndicator, stretchIndicator } from '../../../indicator.svelte';
  import { nextTab, tabStop } from './select';

  let {
    tabs,
    value = $bindable(),
    label = 'Sections',
    onchange,
    variant = 'underline',
    icons = true,
    tab: face,
    class: className
  }: TabsProps<T> = $props();

  const els: Record<string, HTMLElement> = $state({});
  const active = () => (value === undefined ? undefined : els[value]);
  const stop = $derived(tabStop(tabs, value));

  function pick(item: TabItem<T>) {
    if (item.disabled) return;
    value = item.id;
    onchange?.(item.id);
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const next = nextTab(tabs, value, event.key === 'ArrowRight' ? 1 : -1);
    if (!next) return;
    pick(next);
    els[next.id]?.focus();
    event.preventDefault();
  }
</script>

{#snippet inner(item: TabItem<T>)}
  {#if face}
    {@render face(item, item.id === value)}
  {:else}
    {#if icons && item.icon}
      {@const Icon = item.icon}
      {#if variant === 'pill'}
        <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
      {:else}
        <Icon size={14} aria-hidden="true" />
      {/if}
    {/if}
    <span>{item.label}</span>
    {#if item.count !== undefined}<span class="count count--{variant}">{item.count}</span>{/if}
    {#if item.badge !== undefined}<span class="count count--{variant}">{item.badge}</span>{/if}
  {/if}
{/snippet}

<div
  class={['strip', `strip--${variant}`, className]}
  role="tablist"
  aria-label={label}
  tabindex="-1"
  {onkeydown}
>
  {#if variant === 'pill'}
    <span class="ink ink--pill" aria-hidden="true" {@attach stretchIndicator(active)}></span>
  {/if}
  {#each tabs as item (item.id)}
    {#if item.href && !item.disabled}
      <a
        bind:this={els[item.id]}
        href={item.href}
        role="tab"
        aria-selected={item.id === value}
        tabindex={item.id === stop ? 0 : -1}
        title={item.tooltip}
        class="tab tab--{variant}"
        class:tab--active={item.id === value}
        onclick={() => pick(item)}>{@render inner(item)}</a
      >
    {:else}
      <button
        bind:this={els[item.id]}
        type="button"
        role="tab"
        aria-selected={item.id === value}
        aria-disabled={item.disabled ? true : undefined}
        tabindex={item.id === stop ? 0 : -1}
        title={item.tooltip}
        class="tab tab--{variant}"
        class:tab--active={item.id === value}
        class:tab--disabled={item.disabled}
        onclick={() => pick(item)}>{@render inner(item)}</button
      >
    {/if}
  {/each}
  {#if variant !== 'pill'}
    <span class="ink ink--underline" aria-hidden="true" {@attach slidingIndicator(active)}></span>
  {/if}
</div>

<style>
  .strip--underline {
    position: relative;
    display: flex;
    align-items: stretch;
    gap: 0.25rem;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
    box-shadow: inset 0 -1px 0 var(--border-default);
  }
  .tab--underline {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    height: 2.5rem;
    padding: 0 0.625rem;
    border: none;
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    isolation: isolate;
    transition: color var(--dur-fast) ease;
  }
  .tab--underline:hover,
  .tab--underline.tab--active {
    color: var(--text-default);
  }
  .tab--underline::before {
    content: '';
    position: absolute;
    inset: 0.375rem 0;
    border-radius: calc(0.375rem * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-hover);
    opacity: 0;
    transition: opacity var(--dur-fast) ease;
    z-index: -1;
  }
  .tab--underline:hover::before {
    opacity: 1;
  }
  .count--underline {
    padding: 0 0.3125rem;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .ink--underline {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
    background: none;
  }
  .ink--underline::after {
    content: '';
    position: absolute;
    right: 0.5rem;
    bottom: 0;
    left: 0.5rem;
    height: 2px;
    border-radius: 2px 2px 0 0;
    corner-shape: var(--corner);
    background: var(--text-default);
  }
  .ink--underline:global([data-ready]) {
    transition:
      transform var(--spring-glide-duration) var(--spring-glide),
      width var(--spring-glide-duration) var(--spring-glide);
  }
  .strip--pill {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.125rem;
    max-width: 100%;
    padding: 0.25rem;
    overflow-x: auto;
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--material-glass-bg);
    backdrop-filter: var(--material-glass-filter);
    box-shadow: var(--shadow-glass);
    scrollbar-width: none;
  }
  .ink--pill {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: calc((var(--radius-control-lg) - 0.25rem) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--bg-raised), white 8%);
    box-shadow:
      0 0 0 0.5px rgb(0 0 0 / 0.06),
      0 1px 2px rgb(0 0 0 / 0.1),
      0 3px 8px rgb(0 0 0 / 0.06);
    pointer-events: none;
    will-change: transform;
  }
  .tab--pill {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 0.4375rem;
    height: 2rem;
    padding: 0 0.875rem;
    border: none;
    border-radius: calc((var(--radius-control-lg) - 0.25rem) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    transition:
      color var(--fade-in) var(--curve-out),
      font-variation-settings var(--spring-smooth-duration) var(--spring-smooth);
  }
  .tab--pill:hover,
  .tab--pill.tab--active {
    color: var(--text-default);
  }
  .tab--pill:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }
  .count--pill {
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    color: var(--text-faint);
  }
  .tab--active .count--pill {
    color: var(--text-muted);
  }
  .strip--pill::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 3;
    padding: 1.25px;
    border-radius: inherit;
    corner-shape: inherit;
    background: var(--rim-glass);
    mask:
      linear-gradient(#000 0 0) content-box exclude,
      linear-gradient(#000 0 0);
    pointer-events: none;
  }
  .tab--disabled,
  .tab--disabled:hover {
    color: var(--text-faint);
    cursor: not-allowed;
  }
</style>
