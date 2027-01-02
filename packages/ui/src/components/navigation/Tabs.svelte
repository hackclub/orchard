<script lang="ts" generics="T extends string">
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import Icon from '../icons/Icon.svelte';
  import { group, indicator } from '../../motion/index';
  import type { TabsProps } from '../../contracts';
  import { edges } from './edges.svelte';
  import { hint } from './hint';
  import { nextIndex } from './keys';
  import { motionLevel } from '../../motion';

  let {
    tabs,
    value = $bindable(),
    label = 'Sections',
    onchange,
    variant: given = 'pill',
    icons = true,
    tab: face,
    class: className
  }: TabsProps<T> = $props();

  const REVEAL = 80;
  const variant = $derived(given);
  const switcher = $derived(variant === 'pill' || variant === 'toolbar');
  const els: Record<string, HTMLElement | undefined> = $state({});
  let track: HTMLElement;
  let revealed = false;

  const stop = $derived(
    tabs.find((t) => t.id === value && !t.disabled)?.id ?? tabs.find((t) => !t.disabled)?.id
  );

  function pick(event: MouseEvent, id: T, disabled?: boolean) {
    if (disabled) return event.preventDefault();
    const link = event.currentTarget instanceof HTMLAnchorElement;
    if (link && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    value = id;
    onchange?.(id);
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const next = nextIndex(
      event.key,
      tabs.findIndex((t) => els[t.id] === document.activeElement),
      tabs.length,
      'horizontal',
      (i) => !!tabs[i].disabled
    );
    if (next === null) return;
    event.preventDefault();
    const el = els[tabs[next].id];
    el?.focus({ preventScroll: true });
    if (tabs[next].id !== value) el?.click();
  }

  function page(direction: 1 | -1) {
    const left = direction * Math.max(REVEAL, track.clientWidth - REVEAL * 2);
    track.scrollBy({ left, behavior: motionLevel() === 'full' ? 'smooth' : 'auto' });
  }

  $effect(() => {
    const el = value === undefined ? undefined : els[value];
    if (!el) return;
    const start = el.offsetLeft - REVEAL;
    const end = el.offsetLeft + el.offsetWidth + REVEAL;
    const left =
      start < track.scrollLeft
        ? start
        : end > track.scrollLeft + track.clientWidth
          ? end - track.clientWidth
          : null;
    if (left !== null)
      track.scrollTo({ left, behavior: revealed && motionLevel() === 'full' ? 'smooth' : 'auto' });
    revealed = true;
  });
</script>

{#snippet nudge(side: 'start' | 'end', text: string)}
  <button
    type="button"
    class="nudge nudge--{side}"
    tabindex="-1"
    aria-hidden="true"
    onmousedown={(event) => event.preventDefault()}
    onclick={() => page(side === 'start' ? -1 : 1)}
    {@attach hint(() => text, 'bottom')}
  >
    <Icon icon={side === 'start' ? ChevronLeft : ChevronRight} text="body" />
  </button>
{/snippet}

<div
  class={['tabs', `tabs--${variant}`, className]}
  data-switcher={switcher ? '' : undefined}
  role="tablist"
  aria-label={label}
  tabindex="-1"
  {onkeydown}
>
  <div
    class="track track--{variant} ui-tabs-track"
    bind:this={track}
    {@attach edges('x', () => tabs)}
    {@attach group('plate', { rows: '.tab' })}
  >
    <span
      class="ink ink--{variant}"
      aria-hidden="true"
      {@attach indicator(() => (value === undefined ? undefined : els[value]), {
        stretch: switcher || variant === 'card' ? 0.2 : 0.36
      })}
    ></span>
    {#each tabs as item (item.id)}
      {@const active = item.id === value}
      {@const link = !!item.href && !item.disabled}
      <svelte:element
        this={link ? 'a' : 'button'}
        bind:this={els[item.id]}
        href={link ? item.href : undefined}
        type={link ? undefined : 'button'}
        data-sveltekit-keepfocus={link ? '' : undefined}
        role="tab"
        aria-selected={active}
        aria-disabled={item.disabled ? true : undefined}
        tabindex={item.id === stop ? 0 : -1}
        class="tab tab--{variant} ui-tab"
        class:tab--active={active}
        class:tab--disabled={item.disabled}
        onclick={(event: MouseEvent) => pick(event, item.id, item.disabled)}
        {...item.tooltip ? { 'aria-description': item.tooltip } : {}}
        {@attach item.tooltip && hint(() => item.tooltip, 'bottom')}
      >
        {#if face}
          {@render face(item, active)}
        {:else}
          {#if icons && item.icon}
            {@const Mark = item.icon}
            {#if variant === 'pill'}
              <Icon icon={Mark} size={15} strokeWidth={1.75} />
            {:else}
              <Icon icon={Mark} size={14} strokeWidth={2} />
            {/if}
          {/if}
          <span>{item.label}</span>
          {#if item.count !== undefined}<span class="count count--{variant}">{item.count}</span
            >{/if}
          {#if item.badge !== undefined}<span class="count count--{variant}">{item.badge}</span
            >{/if}
        {/if}
      </svelte:element>
    {/each}
  </div>
  {#if tabs.length}
    {@render nudge('start', 'Earlier tabs')}
    {@render nudge('end', 'More tabs')}
  {/if}
</div>

<style>
  .tabs {
    --tab-h: 2.25rem;
    --nudge: var(--control-sm);
    --tabs-pad: 0px;
    --tabs-radius: var(--radius-switch);
    --radius-inner: calc(var(--tabs-radius) - var(--tabs-pad));
    --fade-from: calc(var(--nudge) + var(--space-2));
    --fade-to: calc(var(--nudge) + var(--space-10));
    position: relative;
    isolation: isolate;
    min-width: 0;
    max-width: 100%;
    overflow: clip;
    outline: none;
  }
  .tabs--pill {
    --tab-h: 2rem;
    --nudge: var(--control-md);
    --tabs-pad: var(--space-1);
    --tabs-radius: calc(var(--tab-h) / 2 + var(--tabs-pad));
    display: inline-flex;
    border-radius: var(--tabs-radius);
    corner-shape: var(--corner-capsule);
    background: var(--material-glass-bg);
    backdrop-filter: var(--material-glass-filter);
    box-shadow: var(--shadow-glass);
  }
  .tabs--pill::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 2;
    padding: 1.25px;
    border-radius: inherit;
    corner-shape: inherit;
    background: var(--rim-glass);
    mask:
      linear-gradient(#000 0 0) content-box exclude,
      linear-gradient(#000 0 0);
    pointer-events: none;
  }
  .tabs--toolbar {
    --tabs-pad: var(--space-1);
    --tabs-radius: calc(var(--tab-h) / 2 + var(--tabs-pad));
    display: inline-flex;
    border-radius: var(--tabs-radius);
    corner-shape: var(--corner-capsule);
    background: var(--bg-surface);
  }
  .tabs--underline {
    --tab-h: 2.5rem;
  }
  .tabs--card {
    --tab-h: 2.125rem;
    --tabs-pad: var(--space-2);
    --tabs-radius: calc(var(--tab-h) / 2 + var(--tabs-pad));
    padding: var(--tabs-pad);
    border-radius: var(--tabs-radius);
    corner-shape: var(--corner-capsule);
    background: var(--bg-raised);
    box-shadow: var(--elev-1);
  }
  .track {
    position: relative;
    display: flex;
    align-items: center;
    min-width: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .track::-webkit-scrollbar {
    display: none;
  }
  .track--pill {
    gap: 0.125rem;
    padding: var(--tabs-pad);
    border-radius: inherit;
  }
  .track--toolbar {
    gap: var(--space-1);
    padding: var(--tabs-pad);
    border-radius: inherit;
  }
  .track--underline {
    align-items: stretch;
    gap: var(--space-1);
    padding-bottom: var(--tabs-foot, 0px);
    box-shadow: inset 0 -1px 0 var(--border-default);
  }
  .track--accent {
    gap: var(--space-1);
    padding-block: 2px;
    border-bottom: 1px solid var(--border-default);
  }
  .track--card {
    gap: var(--space-1);
    padding-block: 2px;
  }
  .track:global([data-more-end]) {
    mask-image: linear-gradient(
      to right,
      black calc(100% - var(--fade-to)),
      transparent calc(100% - var(--fade-from))
    );
  }
  .track:global([data-more-start]) {
    mask-image: linear-gradient(
      to left,
      black calc(100% - var(--fade-to)),
      transparent calc(100% - var(--fade-from))
    );
  }
  .track:global([data-more-start][data-more-end]) {
    mask-image: linear-gradient(
      to right,
      transparent var(--fade-from),
      black var(--fade-to),
      black calc(100% - var(--fade-to)),
      transparent calc(100% - var(--fade-from))
    );
  }
  .track > :global([data-group-plate]) {
    background: none;
  }
  .track > :global([data-group-plate][data-on]) {
    opacity: 1;
  }
  .track--underline > :global([data-group-plate])::before {
    content: '';
    position: absolute;
    inset: 0.375rem 0;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-hover);
  }
  .track--toolbar > :global([data-group-plate]) {
    background: var(--bg-hover);
  }
  .track--card > :global([data-group-plate]) {
    background: var(--fill-quiet);
  }
  .nudge {
    position: absolute;
    inset-block: 0;
    margin-block: auto;
    z-index: 3;
    display: grid;
    place-items: center;
    width: var(--nudge);
    height: var(--nudge);
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    opacity: 0;
    visibility: hidden;
    transition:
      color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out),
      visibility var(--fade-color);
  }
  .nudge::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: var(--fill-soft);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .nudge:hover {
      color: var(--text-default);
    }
    .nudge:hover::before {
      background: var(--fill-medium);
    }
  }
  .tabs--underline > .nudge {
    bottom: var(--tabs-foot, 0px);
  }
  .nudge--start {
    left: max(var(--tabs-pad), var(--space-1));
  }
  .nudge--end {
    right: max(var(--tabs-pad), var(--space-1));
  }
  .track:global([data-more-start]) ~ .nudge--start,
  .track:global([data-more-end]) ~ .nudge--end {
    opacity: 1;
    visibility: visible;
  }

  .tab {
    position: relative;
    z-index: 1;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    margin: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    transition: color var(--fade-in) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .tab:hover {
      background: none;
      color: var(--text-default);
    }
  }
  .tab--active {
    color: var(--text-default);
  }
  .tab--disabled {
    color: var(--text-faint);
    cursor: not-allowed;
  }
  @media (hover: hover) and (pointer: fine) {
    .tab--disabled:hover {
      color: var(--text-faint);
      cursor: not-allowed;
    }
  }
  .tab:focus-visible {
    background: none;
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  .tab--pill:focus-visible,
  .tab--toolbar:focus-visible {
    outline-offset: 0;
  }
  .tab--pill {
    gap: 0.4375rem;
    height: var(--tab-h);
    padding: 0 0.875rem;
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
  }
  .tab--underline {
    gap: var(--gap-control-sm);
    height: var(--tab-h);
    padding: 0 0.625rem;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
  }
  .tab--toolbar,
  .tab--accent,
  .tab--card {
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    font-size: var(--text-footnote);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-footnote);
  }
  .tab--toolbar {
    border: 1px solid transparent;
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
  }
  .tab--accent {
    margin-bottom: -1px;
    border-bottom: 2px solid transparent;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .tab--card {
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
  }
  @media (pointer: coarse) {
    .tabs {
      --tab-h: var(--control-lg);
      --nudge: var(--control-lg);
      --tabs-radius: var(--radius-switch-lg);
    }
    .tabs--pill,
    .tabs--toolbar,
    .tabs--card {
      --tabs-radius: calc(var(--tab-h) / 2 + var(--tabs-pad));
    }
    .tabs--underline,
    .tabs--accent {
      --tab-h: var(--bar-height);
    }
    .tab {
      min-width: var(--bar-height);
      min-height: var(--tab-h);
      justify-content: center;
    }
    .nudge::after {
      content: '';
      position: absolute;
      inset: min(0px, calc((100% - 2.75rem) / 2));
    }
    .tab--pill::before,
    .tab--toolbar::before,
    .tab--card::before {
      content: '';
      position: absolute;
      inset: -0.125rem 0;
    }
    .tab--toolbar::before {
      inset: -0.1875rem -1px;
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .tab:not(.tab--disabled, .tab--active):active {
      background: var(--float-press);
    }
  }

  .ink {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
  }
  .ink--pill {
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
    background: color-mix(in oklab, var(--bg-raised), var(--on-solid) 8%);
    box-shadow:
      var(--mark-edge),
      0 1px 2px rgb(0 0 0 / 0.1),
      0 3px 8px rgb(0 0 0 / 0.06);
  }
  .ink--toolbar {
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
    background: var(--bg-surface);
    box-shadow: var(--elev-2);
  }
  .ink--card {
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
    background: var(--fill-soft);
    box-shadow: var(--mark-edge);
  }
  .ink--underline::after,
  .ink--accent::after {
    content: '';
    position: absolute;
    bottom: 0;
    height: 2px;
  }
  .ink--underline::after {
    right: var(--space-2);
    bottom: calc(var(--tabs-foot, 0px) * -1);
    left: var(--space-2);
    border-radius: 2px 2px 0 0;
    background: var(--text-default);
  }
  .ink--accent::after {
    right: 0;
    left: 0;
    background: var(--accent);
  }

  .count {
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .count--pill {
    color: var(--text-faint);
    font-size: var(--text-callout);
  }
  .tab--active .count--pill {
    color: var(--text-muted);
  }
  .count--underline {
    padding: 0 0.3125rem;
    border-radius: var(--radius-pill);
    background: var(--bg-active);
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .count--toolbar,
  .count--accent,
  .count--card {
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--text-default) 8%, transparent);
    color: var(--text-muted);
    font-size: var(--text-micro);
    font-weight: var(--weight-semibold);
    line-height: 1;
  }
</style>
