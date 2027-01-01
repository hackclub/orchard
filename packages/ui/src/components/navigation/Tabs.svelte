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
  const variant = $derived(given === 'accent' ? 'underline' : given === 'card' ? 'toolbar' : given);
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
  data-switcher={variant === 'underline' ? undefined : ''}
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
        stretch: variant === 'toolbar' ? 0.2 : 0.36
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
            <Icon icon={Mark} text="body" />
          {/if}
          <span class="ui-held" data-label={item.label}><span>{item.label}</span></span>
          {#if item.count !== undefined}<span class="count">{item.count}</span>{/if}
          {#if item.badge !== undefined}<span class="badge">{item.badge}</span>{/if}
        {/if}
      </svelte:element>
    {/each}
  </div>
  {@render nudge('start', 'Earlier tabs')}
  {@render nudge('end', 'More tabs')}
</div>

<style>
  .tabs {
    --tab-h: var(--control-sm);
    --tabs-pad: 0.125rem;
    --tabs-radius: var(--radius-switch);
    --radius-inner: calc(var(--tabs-radius) - var(--tabs-pad));
    --fade-from: calc(var(--tab-h) + var(--space-2));
    --fade-to: calc(var(--tab-h) + var(--space-10));
    position: relative;
    isolation: isolate;
    min-width: 0;
    max-width: 100%;
    overflow: clip;
    outline: none;
  }
  .tabs--pill {
    --tab-h: var(--control-md);
    --tabs-pad: var(--space-1);
    --tabs-radius: calc(var(--tab-h) / 2 + var(--tabs-pad));
    display: inline-flex;
    border-radius: var(--tabs-radius);
    corner-shape: var(--corner-capsule);
    background: var(--bg-active);
    box-shadow: var(--depth-recessed);
  }
  .tabs--toolbar {
    display: inline-flex;
    border-radius: var(--tabs-radius);
    corner-shape: var(--corner-capsule);
    background: var(--fill-soft);
    box-shadow: var(--depth-recessed);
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
    gap: 0.125rem;
    padding: var(--tabs-pad);
    border-radius: inherit;
  }
  .track--underline {
    gap: var(--space-1);
    padding-bottom: var(--tabs-foot, var(--space-1));
    box-shadow: inset 0 -1px 0 var(--border-default);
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
  .nudge {
    position: absolute;
    inset-block: 0;
    margin-block: auto;
    z-index: 3;
    display: grid;
    place-items: center;
    width: var(--tab-h);
    height: var(--tab-h);
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--fill-soft);
    color: var(--text-muted);
    cursor: pointer;
    opacity: 0;
    visibility: hidden;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out),
      visibility var(--fade-color);
  }
  @media (hover: hover) and (pointer: fine) {
    .nudge:hover {
      background: var(--fill-medium);
      color: var(--text-default);
    }
  }
  .tabs--underline {
    --tabs-pad: var(--space-1);
  }
  .tabs--underline > .nudge {
    bottom: var(--tabs-foot, var(--space-1));
  }
  .nudge--start {
    left: var(--tabs-pad);
  }
  .nudge--end {
    right: var(--tabs-pad);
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
    justify-content: center;
    gap: var(--gap-control-sm);
    margin: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    line-height: var(--lh-body);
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
    font-weight: var(--weight-semibold);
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
  }
  .tab--toolbar {
    height: var(--tab-h);
    padding: 0 var(--control-pad);
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
    font-size: var(--text-callout);
  }
  .tab--underline {
    min-height: 2.25rem;
    padding: 0 var(--control-pad);
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
  }
  @media (pointer: coarse) {
    .tabs {
      --tab-h: var(--control-lg);
      --tabs-radius: var(--radius-switch-lg);
    }
    .tabs--pill {
      --tabs-radius: calc(var(--tab-h) / 2 + var(--tabs-pad));
    }
    .tab--pill,
    .tab--toolbar,
    .tab--underline {
      min-width: 2.75rem;
      height: var(--tab-h);
    }
    .tab::before {
      content: '';
      position: absolute;
      inset: -0.125rem 0;
    }
    .tab--underline::before {
      inset: 0 0 calc(var(--space-1) * -1);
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
  }
  .ink--toolbar {
    border-radius: var(--radius-inner);
    corner-shape: var(--corner-capsule);
  }
  .ink--pill,
  .ink--toolbar {
    background: var(--depth-sheen), color-mix(in oklab, var(--bg-raised), var(--on-solid) 16%);
    box-shadow: var(--depth-raised);
  }
  .ink--underline::after {
    content: '';
    position: absolute;
    right: var(--control-pad);
    bottom: calc(var(--space-1) * -1);
    left: var(--control-pad);
    height: 2px;
    border-radius: 2px 2px 0 0;
    background: var(--accent);
  }

  .count {
    font-weight: var(--weight-medium);
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .tab--active .count {
    color: color-mix(in oklab, var(--text-muted) 40%, var(--text-default));
  }
  .badge {
    display: grid;
    place-items: center;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 0.375rem;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: var(--fill-medium);
    color: var(--text-default);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    line-height: 1;
    --rond: var(--rond-data);
  }
</style>
