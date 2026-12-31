<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { X } from '@lucide/svelte';
  import { arrive, depart, indicator, motionLevel, reflow, press } from '../../motion/index';
  import { Edges } from './edges.svelte';
  import type { SessionTabsProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    items,
    value = $bindable(''),
    label,
    onselect = undefined,
    onclose = undefined
  }: SessionTabsProps = $props();

  const ROOM = 24;

  const edges = new Edges();
  let row = $state<HTMLElement>();
  let reached = false;

  function reach({ x, width }: { x: number; width: number }) {
    if (!row) return;
    const from = row.scrollLeft;
    const left = Math.min(x - ROOM, Math.max(from, x + width + ROOM - row.clientWidth));
    if (Math.abs(left - from) < 1 || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left, behavior: reached && motionLevel() === 'full' ? 'smooth' : 'auto' });
  }

  const active = () => {
    void value;
    void items;
    return row?.querySelector<HTMLElement>('.session--active:not([data-leaving])');
  };

  function show() {
    const tab = active();
    if (tab) reach({ x: tab.offsetLeft, width: tab.offsetWidth });
    reached = !!tab;
  }

  $effect(show);

  function watch(el: HTMLElement) {
    const observer = new ResizeObserver(show);
    observer.observe(el);
    return () => observer.disconnect();
  }

  function select(id: string) {
    value = id;
    onselect?.(id);
  }

  function keydown(event: KeyboardEvent) {
    const tab = (event.target as HTMLElement).closest('[role="tab"]');
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!tab || !step) return;
    event.preventDefault();
    const tabs = [
      ...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')
    ].filter((each) => !each.closest('[data-leaving]'));
    const own = tabs.indexOf(tab as HTMLElement);
    if (own < 0) return;
    const at = (own + step + tabs.length) % tabs.length;
    if (!items[at]) return;
    select(items[at].id);
    tabs[at].focus();
  }
</script>

<div
  bind:this={row}
  class="sessions"
  class:sessions--before={edges.left}
  class:sessions--after={edges.right}
  role="tablist"
  tabindex="-1"
  aria-label={label}
  onkeydown={keydown}
  {@attach reflow()}
  {@attach watch}
  {@attach edges.watch}
>
  <span class="thumb" aria-hidden="true" {@attach indicator(active)}></span>
  {#each items as item (item.id)}
    {@const Mark = item.icon}
    <span
      class="session"
      class:session--closable={item.closable && !!onclose}
      class:session--bell={item.bell && value !== item.id}
      class:session--active={value === item.id}
      in:arrive
      out:depart
    >
      <button
        type="button"
        role="tab"
        class="hit"
        aria-selected={value === item.id}
        {@attach tip(() => item.title ?? item.label)}
        onclick={() => select(item.id)}
      >
        {#if Mark}<Icon icon={Mark} text="footnote" />{/if}
        <span class="ui-held" data-label={item.label}><span class="title">{item.label}</span></span>
      </button>
      {#if item.closable && onclose}
        <button
          type="button"
          class="close"
          aria-label="Close {item.label}"
          {@attach tip(() => `Close ${item.label}`)}
          onclick={() => onclose?.(item.id)}
          {@attach press('control')}
        >
          <Icon icon={X} text="micro" />
        </button>
      {/if}
    </span>
  {/each}
</div>

<style>
  .sessions {
    display: flex;
    align-items: center;
    position: relative;
    isolation: isolate;
    gap: var(--space-1);
    min-width: 0;
    margin: calc(var(--space-1) * -1);
    padding: var(--space-1);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .sessions--before {
    mask-image: linear-gradient(to right, transparent, black var(--space-5));
  }
  .sessions--after {
    mask-image: linear-gradient(to left, transparent, black var(--space-5));
  }
  .sessions--before.sessions--after {
    mask-image: linear-gradient(
      to right,
      transparent,
      black var(--space-5) calc(100% - var(--space-5)),
      transparent
    );
  }
  .session {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    height: 1.75rem;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    color: var(--console-dim, var(--text-muted));
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .thumb {
    position: absolute;
    top: 0;
    left: 0;
    z-index: -1;
    pointer-events: none;
    will-change: transform;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  @media (hover: hover) and (pointer: fine) {
    .session:not(.session--active):has(.hit:hover) {
      background: var(--console-hover, var(--bg-hover));
      color: var(--console-text, var(--text-default));
    }
  }
  .session:not(.session--active):has(.hit:focus-visible) {
    background: var(--console-hover, var(--bg-hover));
    color: var(--console-text, var(--text-default));
  }
  .session--active {
    font-weight: var(--weight-semibold);
    color: var(--console-text, var(--text-default));
  }
  .session--bell {
    color: var(--status-warning);
  }
  .hit {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-control-sm);
    max-width: 12rem;
    height: 100%;
    padding: 0 var(--space-3);
    border-radius: inherit;
    color: inherit;
    cursor: pointer;
  }
  .session--closable .hit {
    padding-right: 0.125rem;
  }
  .hit:focus-visible,
  .close:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .close:focus-visible {
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .close {
    display: grid;
    place-items: center;
    width: 1.25rem;
    height: 1.25rem;
    margin-right: var(--space-1);
    border-radius: calc(max(var(--radius-floor), var(--radius-control-sm) - var(--space-1)));
    corner-shape: var(--corner-capsule);
    color: var(--console-faint, var(--text-faint));
    cursor: pointer;
    --motion-also:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .close:hover {
      background: var(--console-hover, var(--bg-hover));
      color: var(--console-text, var(--text-default));
    }
  }
</style>
