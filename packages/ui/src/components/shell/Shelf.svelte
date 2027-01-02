<script lang="ts">
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { arrive, depart, group, lift, reflow, shared } from '../../motion/index';
  import { partKey } from '../navigation/part';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import Button from '../forms/Button.svelte';
  import SectionTitle from '../lists/SectionTitle.svelte';
  import { motionLevel } from '../overlays/motion.svelte';
  import AppIcon from './AppIcon.svelte';
  import { bakeBlur } from './aura';
  import { APP_HUES, hueOf } from './hue';
  import RelativeTime from './RelativeTime.svelte';
  import type { ShelfItem, ShelfProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    items,
    title,
    seeAllHref = undefined,
    columns = undefined,
    plain = false,
    autoScroll = false,
    compact = false,
    onSelect = undefined
  }: ShelfProps = $props();

  function choose(e: MouseEvent, item: ShelfItem) {
    if (!onSelect || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onSelect(item);
  }

  function tintOf(name: string) {
    const hue = hueOf(name, APP_HUES);
    return hue === 'neutral'
      ? 'var(--neutral-3)'
      : `color-mix(in oklab, var(--${hue}-3) 55%, var(--bg-surface))`;
  }

  let baked = $state<Record<string, string | null>>({});

  $effect(() => {
    if (plain) return;
    for (const item of items) {
      const src = item.background ?? item.icon;
      if (!src) continue;
      bakeBlur(src).then((url) => {
        if (url) baked[src] = url;
      });
    }
  });

  function artOf(item: ShelfItem) {
    const src = item.background ?? item.icon;
    return src ? (baked[src] ?? null) : null;
  }

  function percent(p: number) {
    return Math.round(Math.min(1, Math.max(0, p)) * 100);
  }

  let scroller = $state<HTMLElement>();
  let track = $state<HTMLElement>();
  let pager = $state<HTMLElement>();
  let measured = $state(false);
  let canPrev = $state(false);
  let canNext = $state(false);
  let hovered = false;
  let focused = false;

  function measure() {
    const el = scroller;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const held = pager?.contains(document.activeElement) ? document.activeElement : null;
    measured = true;
    canPrev = el.scrollLeft > 2;
    canNext = el.scrollLeft < max - 2;
    if (held) tick().then(() => keepFocus(held));
  }

  function keepFocus(held: Element) {
    if (!held.matches(':disabled') || document.activeElement !== held) return;
    const next =
      pager?.querySelector<HTMLElement>(':enabled') ?? track?.querySelector<HTMLElement>('a');
    next?.focus();
  }

  function watch(el: HTMLElement) {
    scroller = el;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    el.addEventListener('scroll', measure, { passive: true });
    let frame = 0;
    let last = 0;
    let position = el.scrollLeft;
    function tick(time: number) {
      if (
        last &&
        autoScroll &&
        !hovered &&
        !focused &&
        motionLevel() === 'full' &&
        !document.hidden
      ) {
        const max = el.scrollWidth - el.clientWidth;
        if (max > 0) {
          position = Math.abs(position - el.scrollLeft) > 2 ? el.scrollLeft : position;
          position = position >= max - 1 ? 0 : Math.min(max, position + (time - last) * 0.025);
          el.scrollLeft = position;
        }
      } else {
        position = el.scrollLeft;
      }
      last = time;
      frame = requestAnimationFrame(tick);
    }
    if (autoScroll) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }

  function page(dir: 1 | -1) {
    const el = scroller;
    if (!el || !track) return;
    const first = track.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = first ? first.offsetWidth + gap : el.clientWidth;
    const per = Math.max(1, Math.floor((el.clientWidth + gap) / step));
    el.scrollBy({ left: dir * per * step, behavior: motionLevel() === 'full' ? 'smooth' : 'auto' });
  }
</script>

<section
  class="shelf"
  class:shelf--plain={plain}
  class:shelf--grid={!!columns}
  class:shelf--auto={autoScroll}
  class:shelf--compact={compact}
  style:--cols={columns}
  style:--n={items.length}
  aria-label={title}
  onmouseenter={() => (hovered = true)}
  onmouseleave={() => (hovered = false)}
  onfocusin={() => (focused = true)}
  onfocusout={(event) =>
    (focused = event.currentTarget.contains(event.relatedTarget as Node | null))}
>
  <SectionTitle {title} size="md">
    {#snippet actions()}
      {#if seeAllHref}
        <Button variant="ghost" size="sm" href={seeAllHref} iconRight={ChevronRight}>See all</Button
        >
      {/if}
      {#if !autoScroll}
        <span
          class="pager"
          data-allow-clip
          class:pager--idle={measured && !canPrev && !canNext}
          bind:this={pager}
        >
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronLeft}
            label="Previous"
            disabled={!canPrev}
            onclick={() => page(-1)}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronRight}
            label="Next"
            disabled={!canNext}
            onclick={() => page(1)}
          />
        </span>
      {/if}
    {/snippet}
  </SectionTitle>

  <div
    class="scroller"
    class:scroller--start={canPrev}
    class:scroller--end={canNext}
    {@attach watch}
  >
    <ul class="track" bind:this={track} {@attach reflow()} {@attach group('dim')}>
      {#each items as item (item.id)}
        {@const art = artOf(item)}
        {@const tone = item.tone ?? 'neutral'}
        {@const live = tone === 'progress' && item.progress != null}
        <li class="slot" in:arrive out:depart>
          <a class="tile tile--{tone}" href={item.href} onclick={(e) => choose(e, item)}>
            <span class="art" class:art--media={!!art} {@attach lift('card')}>
              <span class="art-clip" data-allow-clip style:--tint={tintOf(item.title)}>
                <span
                  class="art-mesh"
                  class:art-mesh--ready={!!art}
                  style:--mesh={art ? `url("${art}")` : 'none'}
                ></span>
                <span class="art-veil"></span>
                <span class="art-icon" data-tile {@attach shared(partKey('icon', item.title))}
                  ><AppIcon name={item.title} kind={item.kind} icon={item.icon} size="lg" /></span
                >
                {#if live}
                  <span class="bar" aria-hidden="true"
                    ><ProgressTrack value={item.progress ?? 0} working /></span
                  >
                {/if}
              </span>
            </span>
            <span class="caption">
              <span class="caption-top">
                <span
                  class="app"
                  data-allow-clip
                  {@attach tip(() => item.title)}
                  {@attach shared(partKey('title', item.title))}>{item.title}</span
                >
                {#if item.at && !live}<span class="when"><RelativeTime date={item.at} /></span>{/if}
              </span>
              {#if item.subtitle || item.status}
                <span class="caption-meta">
                  {#if item.subtitle}<span
                      class="project"
                      data-allow-clip
                      {@attach tip(() => item.subtitle)}>{item.subtitle}</span
                    >{/if}
                  {#if item.subtitle && item.status}<span class="sep" aria-hidden="true"
                    ></span>{/if}
                  {#if item.status}<span class="state"
                      >{item.status}{#if live}{` · ${percent(item.progress ?? 0)}%`}{/if}</span
                    >{/if}
                </span>
              {/if}
              {#if item.description}<span class="description">{item.description}</span>{/if}
            </span>
          </a>
        </li>
      {/each}
    </ul>
  </div>
</section>

<style>
  .description {
    display: -webkit-box;
    overflow: hidden;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .shelf {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
  }

  .pager {
    display: inline-flex;
    gap: var(--space-1);
    opacity: 0;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .shelf:focus-within .pager {
    opacity: 1;
  }
  @media (hover: hover) and (pointer: fine) {
    .shelf:hover .pager {
      opacity: 1;
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .pager {
      opacity: 1;
    }
  }
  .pager:not(:has(:enabled)) {
    visibility: hidden;
  }
  .shelf:not(.shelf--grid) .pager--idle {
    display: none;
  }
  .shelf--grid {
    container-type: inline-size;
  }
  .shelf--grid .pager {
    --slot-min: 10rem;
    --slot: max(var(--slot-min), (100cqi - (var(--cols) - 1) * var(--gap-card)) / var(--cols));
    --over: calc(
      (var(--n) * var(--slot) + (var(--n) - 1) * var(--gap-card) - 100cqi - var(--space-1) / 2) *
        9999
    );
    max-width: clamp(0rem, var(--over), 10rem);
    margin-inline-start: clamp(var(--gap-related) * -1, var(--over), 0rem);
    overflow: clip;
    overflow-clip-margin: var(--space-2);
  }
  .shelf--compact.shelf--grid .pager {
    --slot-min: 15rem;
  }
  .scroller {
    --fade-start: 0rem;
    --fade-end: 0rem;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: var(--space-3);
    scrollbar-width: none;
    margin: calc(var(--space-4) * -1) calc(var(--space-3) * -1) calc(var(--space-2) * -1);
    padding: var(--space-4) var(--space-3) var(--space-2);
    mask-image: linear-gradient(
      to right,
      transparent,
      black var(--fade-start),
      black calc(100% - var(--fade-end)),
      transparent
    );
  }
  .scroller::-webkit-scrollbar {
    display: none;
  }
  .shelf--auto .scroller {
    scroll-snap-type: none;
  }
  .scroller--start {
    --fade-start: 3rem;
  }
  .scroller--end {
    --fade-end: 3rem;
  }
  .track {
    position: relative;
    display: flex;
    gap: var(--gap-card);
    width: max-content;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .shelf--grid .scroller {
    container-type: inline-size;
  }
  .shelf--grid .slot {
    flex-basis: max(10rem, (100cqi - (var(--cols) - 1) * var(--gap-card)) / var(--cols));
  }
  .shelf--compact.shelf--grid .slot {
    flex-basis: max(15rem, (100cqi - (var(--cols) - 1) * var(--gap-card)) / var(--cols));
  }
  .shelf--grid .art {
    aspect-ratio: 1.618;
  }
  .shelf--plain .art-clip {
    background: var(--bg-surface);
  }
  .slot {
    flex: 0 0 15rem;
    min-width: 0;
    scroll-snap-align: start;
  }

  .tile {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) * 3.5);
    color: inherit;
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
  }
  .tile:focus-visible {
    outline: none;
  }
  .shelf--compact .tile {
    flex-direction: row;
    align-items: flex-start;
    gap: var(--gap-row);
  }
  .shelf--compact .art {
    flex: 0 0 3.5rem;
    aspect-ratio: 1;
    border-radius: calc(var(--radius-tile) * var(--corner-scale));
  }
  .shelf--compact .art-icon {
    zoom: 0.7;
  }
  .shelf--compact .caption {
    flex: 1;
    gap: var(--space-1);
  }

  .art {
    position: relative;
    display: block;
    aspect-ratio: 16 / 9;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    --lift-scale: 1.03;
    --press-scale: 1.01;
    --lift-shadow:
      0 18px 32px -14px var(--on-media-pill),
      0 6px 12px -6px color-mix(in oklab, var(--on-media-pill) 53%, transparent);
  }
  .tile:focus-visible .art {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    --_scale: var(--lift-scale);
    --_shadow: 1;
  }
  @media (hover: hover) and (pointer: fine) {
    .tile:hover .art {
      --_scale: var(--lift-scale);
      --_shadow: 1;
    }
  }
  .tile:active .art {
    --_scale: var(--press-scale);
    --_shadow: 1;
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }

  .art-clip {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: inherit;
    corner-shape: inherit;
    background: var(--tint);
    box-shadow: 0 1px 2px color-mix(in oklab, var(--on-media-pill) 19%, transparent);
  }
  .art-mesh {
    position: absolute;
    inset: -30%;
    background-image: var(--mesh);
    background-size: cover;
    background-position: center;
    opacity: 0;
    transition: opacity var(--fade-long) var(--curve-out);
  }
  .art-mesh--ready {
    opacity: 1;
  }
  .art-veil {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, transparent 45%, var(--on-media-pill));
    opacity: 0;
  }
  .art--media .art-veil {
    opacity: 1;
  }
  .art-icon {
    position: relative;
    display: flex;
    zoom: 1.2727;
    border-radius: calc(var(--radius-tile-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow:
      0 6px 14px -4px color-mix(in oklab, var(--on-media-pill) 67%, transparent),
      0 1px 3px color-mix(in oklab, var(--on-media-pill) 34%, transparent);
  }

  .bar {
    position: absolute;
    right: var(--space-3);
    bottom: var(--space-3);
    left: var(--space-3);
  }
  .art--media .bar {
    --progress-well: var(--on-media-track);
    --progress-neutral: var(--on-media);
    --track-height: var(--space-1);
    --progress-ground: var(--on-media-track-edge);
  }

  .caption {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    padding-inline: 0.125rem;
  }
  .caption-top,
  .caption-meta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  .app,
  .project,
  .state,
  .when {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .app {
    flex: 1;
    min-width: 0;
    color: var(--text-default);
    font-size: var(--text-body);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-body);
  }
  .when {
    flex-shrink: 0;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .caption-meta {
    font-size: var(--text-caption);
  }
  .project {
    min-width: 0;
    color: var(--text-faint);
  }
  .sep {
    width: 2px;
    height: 2px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--text-faint);
  }
  .state {
    flex-shrink: 0;
    max-width: 75%;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .tile--error .state {
    color: var(--status-error);
    font-weight: var(--weight-medium);
  }
</style>
