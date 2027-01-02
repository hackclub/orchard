<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { group } from '../../motion/index';
  import { Badge, Spinner } from '../content';
  import { appear, vanish } from '../data/chart-motion.svelte';
  import type { DockItem, DockProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    items,
    label,
    columns = 4,
    busy = null,
    wrapHints = false,
    onselect = undefined
  }: DockProps = $props();

  function choose(e: MouseEvent, item: DockItem) {
    if (busy !== null) return e.preventDefault();
    if (!onselect || (item.href && (e.metaKey || e.ctrlKey || e.shiftKey))) return;
    e.preventDefault();
    onselect(item);
  }
</script>

<nav
  class="dock"
  class:dock--wrap-hints={wrapHints}
  aria-label={label}
  style:--cols={columns}
  {@attach group('dim')}
>
  {#each items as item (item.id)}
    {@const Glyph = item.icon}
    <svelte:element
      this={item.href ? 'a' : 'button'}
      class="tile"
      href={item.href}
      type={item.href ? undefined : 'button'}
      aria-busy={busy === item.id || undefined}
      aria-disabled={busy !== null && busy !== item.id ? 'true' : undefined}
      onclick={(e: MouseEvent) => choose(e, item)}
    >
      <span class="art" data-asymmetric>
        <span class="shade">
          <span data-tile class="glyph glyph--{item.tone ?? 'paper'}">
            {#if busy === item.id}
              <span class="shown" in:appear out:vanish><Spinner size={22} /></span>
            {:else if item.image}
              <span class="shown" in:appear out:vanish><img src={item.image} alt="" /></span>
            {:else if Glyph}
              <span class="shown" in:appear out:vanish><Icon icon={Glyph} box={56} /></span>
            {/if}
          </span>
        </span>
        {#if item.badge}<span class="tag"><Badge tone="accent">{item.badge}</Badge></span>{/if}
      </span>
      <span class="text">
        <span class="label">{item.label}</span>
        {#if item.hint}<span class="hint" {@attach tip(() => (wrapHints ? undefined : item.hint))}
            >{item.hint}</span
          >{/if}
      </span>
    </svelte:element>
  {/each}
</nav>

<style>
  .dock {
    --gap: var(--gap-card);
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: var(--gap);
  }
  @media (max-width: 52rem) {
    .dock {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .tile {
    container-type: inline-size;
    display: flex;
    width: 100%;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    text-align: start;
    cursor: pointer;
    flex-direction: column;
    gap: calc(var(--space-3) + var(--space-1) / 2);
    color: inherit;
    text-decoration: none;
    outline: none;
  }
  .tile[aria-disabled='true'] {
    pointer-events: none;
  }
  .tile[aria-disabled='true'] :is(.label, .hint) {
    color: var(--text-faint);
  }
  .tile[aria-disabled='true'] .glyph {
    background: var(--neutral-2);
    color: var(--text-faint);
  }
  .art {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 1.618;
    isolation: isolate;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
    transition: transform calc(var(--hover-out) * var(--motion-move)) var(--curve-out);
  }
  .art::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: var(--lift-shadow-tile);
    opacity: 0;
    transition: opacity var(--hover-out) var(--curve-out);
  }
  .tile {
    --raised: scale(calc(1 + (var(--lift-scale-tile) - 1) * var(--motion-move)));
  }
  @media (hover: hover) and (pointer: fine) {
    .tile:hover .art {
      transform: var(--raised);
    }
    .tile:hover .art::before {
      opacity: 1;
    }
  }
  .tile:focus-visible .art {
    transform: var(--raised);
  }
  .tile:focus-visible .art::before {
    opacity: 1;
  }
  .tile:active .art {
    transform: scale(calc(1 + (var(--press-scale-tile) - 1) * var(--motion-move)));
    transition-duration: var(--spring-press-duration);
    transition-timing-function: var(--spring-press);
  }
  .tile:focus-visible .art {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .glyph {
    display: grid;
    place-items: center;
    width: 3.5rem;
    height: 3.5rem;
    border-radius: calc(var(--radius-tile) * var(--corner-scale));
    mask: var(--squircle);
    corner-shape: var(--corner);
  }
  .shade {
    display: grid;
    filter: drop-shadow(
      0 var(--space-1) var(--space-1) color-mix(in oklab, var(--neutral-10) 22%, transparent)
    );
  }
  .shown {
    display: grid;
    grid-area: 1 / 1;
    place-items: center;
  }
  .glyph img {
    width: 2.25rem;
    height: 2.25rem;
    object-fit: contain;
  }
  .glyph--paper img {
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .glyph--ink {
    background: var(--neutral-10);
    color: var(--neutral-app);
  }
  .glyph--blue {
    background: var(--blue-solid);
    color: var(--on-solid);
  }
  .glyph--green {
    background: var(--green-solid);
    color: var(--on-solid);
  }
  .glyph--amber {
    background: var(--amber-solid);
    color: var(--on-solid);
  }
  .glyph--red {
    background: var(--red-solid);
    color: var(--on-solid);
  }
  .glyph--accent {
    background: var(--accent-solid);
    color: var(--on-solid);
  }
  .glyph--paper {
    background: var(--bg-raised);
    color: var(--text-default);
  }
  .tag {
    position: absolute;
    top: var(--space-3);
    right: var(--space-3);
    display: flex;
  }
  @container (width < 12rem) {
    .art {
      aspect-ratio: 1.25;
    }
    .glyph {
      width: 2.75rem;
      height: 2.75rem;
    }
    .tag {
      top: var(--space-2);
      right: var(--space-2);
    }
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
  }
  .label {
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
  }
  .hint {
    overflow: hidden;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dock--wrap-hints .hint {
    white-space: normal;
  }
</style>
