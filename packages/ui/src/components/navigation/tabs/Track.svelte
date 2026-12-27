<script lang="ts" generics="T extends string">
  import type { TabItem, TabsProps } from '../../../contracts';
  import { slidingIndicator } from '../../../indicator.svelte';

  let {
    tabs,
    value = $bindable(),
    label = 'Sections',
    onchange,
    variant = 'accent',
    icons = true,
    tab: face,
    class: className
  }: TabsProps<T> = $props();

  const els: Record<string, HTMLElement> = $state({});

  function pick(item: TabItem<T>) {
    if (item.disabled) return;
    value = item.id;
    onchange?.(item.id);
  }
</script>

<nav class={['ui-tabs', `ui-tabs--${variant}`, className]} role="tablist" aria-label={label}>
  <div class="ui-tabs-track">
    <span
      class="ui-tabs-ink ui-tabs-ink--{variant}"
      aria-hidden="true"
      {@attach slidingIndicator(() => (value === undefined ? undefined : els[value]))}
    ></span>
    {#each tabs as item (item.id)}
      <button
        bind:this={els[item.id]}
        type="button"
        class="ui-tab ui-tab--{variant}"
        class:ui-tab--active={value === item.id}
        class:ui-tab--disabled={item.disabled}
        aria-selected={value === item.id}
        aria-disabled={item.disabled ? true : undefined}
        role="tab"
        title={item.tooltip}
        onclick={() => pick(item)}
      >
        {#if face}
          {@render face(item, value === item.id)}
        {:else}
          {#if icons && item.icon}
            {@const Icon = item.icon}
            <Icon size={14} />
          {/if}
          <span>{item.label}</span>
          {#if item.count !== undefined}<span class="ui-tab-badge">{item.count}</span>{/if}
          {#if item.badge !== undefined}<span class="ui-tab-badge">{item.badge}</span>{/if}
        {/if}
      </button>
    {/each}
  </div>
</nav>

<style>
  .ui-tabs {
    display: block;
    width: auto;
    min-width: 0;
    padding: 0;
    border-radius: 0;
    background: none;
    overflow: visible;
  }
  .ui-tabs--card {
    background-color: var(--bg-raised);
    border: none;
    box-shadow: var(--elev-1);
    border-radius: calc(var(--radius-xl) * var(--corner-scale));
    corner-shape: var(--corner);
    padding: var(--space-2);
  }
  .ui-tabs-track {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    padding-block: 2px;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .ui-tabs-track::-webkit-scrollbar {
    display: none;
  }
  .ui-tabs--accent .ui-tabs-track {
    border-bottom: 1px solid var(--border-default);
    gap: 0.25rem;
  }

  .ui-tab {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    border: none;
    background: none;
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: 600;
    color: var(--text-muted);
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition:
      color var(--dur-fast),
      background-color var(--dur-fast),
      border-color var(--dur-fast);
  }
  .ui-tab:hover {
    color: var(--text-default);
  }
  .ui-tab--accent:hover,
  .ui-tab--accent:focus-visible {
    border-color: transparent;
    background: none;
    box-shadow: none;
  }
  .ui-tab--accent:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
    border-radius: calc(0.375rem * var(--corner-scale));
  }
  .ui-tab:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
  }

  .ui-tab--accent {
    padding: 0.5rem 0.75rem;
    margin-bottom: -1px;
    border-bottom: 2px solid transparent;
  }
  .ui-tab--accent.ui-tab--active {
    color: var(--text-default);
  }

  .ui-tab--card {
    padding: var(--space-2) var(--space-3);
    border-radius: calc(var(--radius-md) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .ui-tab--card:hover {
    background-color: var(--fill-quiet);
  }
  .ui-tab--card.ui-tab--active {
    color: var(--text-default);
  }
  .ui-tab--card.ui-tab--active:hover {
    background-color: transparent;
  }
  .ui-tabs-ink {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
  }
  .ui-tabs-ink--accent::after {
    content: '';
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 2px;
    background: var(--accent);
  }
  .ui-tabs-ink--card {
    border-radius: calc(var(--radius-md) * var(--corner-scale));
    corner-shape: var(--corner);
    background-color: var(--fill-soft);
  }
  .ui-tabs-ink:global([data-ready]) {
    transition:
      transform var(--spring-glide-duration) var(--spring-glide),
      width var(--spring-glide-duration) var(--spring-glide);
  }

  .ui-tab-badge {
    font-size: var(--text-micro);
    font-weight: 600;
    line-height: 1;
    padding: 0.25rem 0.5rem;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background-color: color-mix(in srgb, var(--text-default) 8%, transparent);
    color: var(--text-muted);
  }

  @media (max-width: 900px) {
    .ui-tabs-track {
      mask-image: linear-gradient(to right, black calc(100% - 2.5rem), transparent);
    }
  }
  .ui-tab--disabled,
  .ui-tab--disabled:hover {
    color: var(--text-faint);
    cursor: not-allowed;
  }
</style>
