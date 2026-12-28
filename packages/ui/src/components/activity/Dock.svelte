<script lang="ts">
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
      <span class="art">
        <span class="glyph glyph--{item.tone ?? 'paper'}">
          {#if busy === item.id}
            <span class="shown" in:appear out:vanish><Spinner size={22} /></span>
          {:else if item.image}
            <span class="shown" in:appear out:vanish><img src={item.image} alt="" /></span>
          {:else if Glyph}
            <span class="shown" in:appear out:vanish><Glyph size={26} strokeWidth={1.75} /></span>
          {/if}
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
    gap: var(--space-3);
    color: inherit;
    text-decoration: none;
    outline: none;
  }
  .tile[aria-disabled='true'] {
    opacity: 0.5;
    pointer-events: none;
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
    box-shadow:
      inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 12%, transparent),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 5%, transparent);
    transition: transform calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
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
    transition: opacity var(--spring-lift-duration) var(--spring-lift);
  }
  .tile {
    --raised: translateY(calc(var(--lift-rise-tile) * var(--motion-move) * -1))
      scale(calc(1 + (var(--lift-scale-tile) - 1) * var(--motion-move)));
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
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow:
      0 6px 14px -6px color-mix(in oklab, var(--neutral-10) 30%, transparent),
      inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 10%, transparent);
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
      border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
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
