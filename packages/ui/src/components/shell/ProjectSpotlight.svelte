<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { ArrowRight, ExternalLink } from '@lucide/svelte';
  import { tempo } from '../../tokens/springs';
  import StatusDot from '../content/StatusDot.svelte';
  import { statusMeta } from '../content/status';
  import Button from '../forms/Button.svelte';
  import { motionLevel, springTiming } from '../overlays/motion.svelte';
  import AppIcon from './AppIcon.svelte';
  import Aura from './Aura.svelte';
  import { delayedSpring, fadeTiming } from './motion';
  import RemoteImg from './RemoteImg.svelte';
  import type { ProjectSpotlightItem, ProjectSpotlightProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    items,
    variant = 'spotlight',
    primary = undefined,
    tools = undefined,
    size = 'lg',
    label = 'Recent projects'
  }: ProjectSpotlightProps = $props();

  const PrimaryIcon = $derived(primary?.icon ?? ArrowRight);
  let index = $state(0);
  let prev = $state<number | null>(null);
  let dir = $state(1);
  let hovered = $state(false);
  let focused = $state(false);
  let hidden = $state(false);
  let settle: ReturnType<typeof setTimeout> | undefined;
  let mounted = false;
  const broken = new SvelteSet<string>();
  const ICONS = 4;
  const DOTS = 9;
  const DOTS_NARROW = 7;
  const COPY_LEAD = 0.08;
  const ART_HOLD = 1400;

  const shown = $derived(Math.max(0, Math.min(index, items.length - 1)));
  const current = $derived(items[shown]);
  let moving = $state(false);
  const auto = $derived(moving && items.length > 1);
  const paused = $derived(hovered || focused || hidden);
  const firstDot = (seen: number) =>
    Math.max(0, Math.min(shown - (seen >> 1), items.length - seen));
  const fromWide = $derived(firstDot(DOTS));
  const fromNarrow = $derived(firstDot(DOTS_NARROW));
  const outside = (i: number, from: number, seen: number) => i < from || i >= from + seen;

  $effect(() => {
    const sync = () => (hidden = document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  });

  $effect(() => {
    const sync = () => (moving = motionLevel() === 'full');
    sync();
    const level = new MutationObserver(sync);
    level.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => level.disconnect();
  });

  $effect(() => {
    mounted = true;
    return () => clearTimeout(settle);
  });

  function go(next: number, direction?: number) {
    const target = (next + items.length) % items.length;
    if (target === shown) return;
    dir = direction ?? (target > shown ? 1 : -1);
    prev = shown;
    index = target;
    clearTimeout(settle);
    settle = setTimeout(() => (prev = null), ART_HOLD * tempo());
  }

  function onKey(e: KeyboardEvent) {
    if (items.length < 2) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(shown + 1, 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(shown - 1, -1);
    }
  }

  const pose = (x: string, scale: number) =>
    motionLevel() === 'full' ? `translateX(${x}) scale(${scale})` : 'none';

  function art(active: () => boolean) {
    return (el: HTMLElement) => {
      let running: Animation | undefined;
      $effect(() => {
        const on = active();
        untrack(() => {
          if (!mounted || motionLevel() === 'off') return;
          running?.cancel();
          running = on
            ? el.animate(
                [
                  { opacity: 0, transform: pose(`${4 * dir}%`, 1.08) },
                  { opacity: 1, transform: 'none' }
                ],
                { ...springTiming('cinematic'), fill: 'backwards' }
              )
            : el.animate([{ transform: 'none' }, { transform: pose(`${-3 * dir}%`, 1.02) }], {
                ...springTiming('cinematic', { exit: true }),
                fill: 'forwards'
              });
        });
      });
      $effect(() => {
        if (moving) return () => running?.cancel();
      });
      return () => running?.cancel();
    };
  }

  function copy(active: () => boolean) {
    return (el: HTMLElement) => {
      let running: Animation | undefined;
      let was = untrack(active);
      $effect(() => {
        const on = active();
        untrack(() => {
          if (on === was) return;
          was = on;
          if (motionLevel() === 'off') return;
          running?.cancel();
          running = on
            ? el.animate(
                [
                  { opacity: 0, transform: pose(`${24 * dir}px`, 1) },
                  { opacity: 1, transform: 'none' }
                ],
                { ...delayedSpring('pop', { delay: COPY_LEAD * tempo() }), fill: 'backwards' }
              )
            : el.animate(
                [
                  { opacity: 1, visibility: 'visible' },
                  { opacity: 0, visibility: 'visible' }
                ],
                fadeTiming('out')
              );
        });
      });
      $effect(() => {
        if (moving) return () => running?.cancel();
      });
      return () => running?.cancel();
    };
  }
</script>

{#snippet status(item: ProjectSpotlightItem)}
  <p class="status status--{item.tone}">
    <span class="status-dot"
      ><StatusDot
        meta={statusMeta(item.tone, item.status, item.tone === 'progress')}
        size={8}
      /></span
    ><span class="status-label" dir="auto" {@attach tip(() => item.status)}>{item.status}</span>
  </p>
{/snippet}

{#snippet shelf(apps: NonNullable<ProjectSpotlightItem['apps']>)}
  <span class="apps">
    <span class="apps-row" role="img" aria-label="{apps.length} apps">
      {#each apps.slice(0, ICONS) as a, i (i)}
        <span class="app app--{i + 1}" {@attach tip(() => a.name)}
          ><AppIcon name={a.name} kind={a.kind ?? 'deployment'} size="sm" /></span
        >
      {/each}
      {#each { length: ICONS } as _, i (i)}
        {#if apps.length > i + 1}<span class="more more--{i + 1}">+{apps.length - i - 1}</span>{/if}
      {/each}
    </span>
  </span>
{/snippet}

{#if current}
  <div class="spotlight-room">
    <section
      class="shelf shelf--{variant} shelf--{size}"
      data-surface="card"
      data-allow-clip
      data-asymmetric={(variant === 'banner' ? items.length > 1 : tools) ? '' : undefined}
      aria-roledescription="carousel"
      aria-label={label}
      onpointerenter={() => (hovered = true)}
      onpointerleave={() => (hovered = false)}
      onfocusin={() => (focused = true)}
      onfocusout={() => (focused = false)}
      onkeydown={onKey}
    >
      <div class="stage" aria-hidden="true">
        {#each items as item, i (item.id)}
          {#if i === shown || i === prev}
            <div class="art" class:art--on={i === shown} {@attach art(() => i === shown)}>
              {#if item.background && !broken.has(item.background)}
                <RemoteImg
                  src={item.background}
                  class="poster"
                  eager
                  onerror={() => broken.add(item.background!)}
                />
                <RemoteImg src={item.background} class="poster poster--soft" eager />
              {:else}
                <Aura name={item.name} />
              {/if}
            </div>
          {/if}
        {/each}
        <div class="veil veil--spotlight"></div>
        <div class="veil veil--banner"></div>
      </div>

      <div class="copy-stack" aria-live="polite">
        {#each items as item, i (item.id)}
          <div
            class="slide"
            class:slide--on={i === shown}
            inert={i !== shown}
            aria-hidden={i !== shown}
            {@attach copy(() => i === shown)}
          >
            <div
              class="copy copy--spotlight"
              class:copy--on={variant === 'spotlight'}
              inert={variant !== 'spotlight'}
            >
              <div class="byline">
                <span class="byline-icon"
                  ><AppIcon name={item.name} kind="project" icon={item.image} size="sm" /></span
                >
                {#if item.owner}<span class="owner" dir="auto" {@attach tip(() => item.owner)}
                    >{item.owner}</span
                  >{/if}
              </div>
              <div class="text">
                <div class="heading">
                  <h2 class="name" dir="auto" {@attach tip(() => item.name)}>{item.name}</h2>
                  {#if item.description}
                    <p class="description" dir="auto" {@attach tip(() => item.description)}>
                      {item.description}
                    </p>
                  {/if}
                </div>
                {@render status(item)}
              </div>
              <div class="actions">
                <a class="open" href={primary?.href ?? item.href}
                  ><span class="open-label">{primary?.label ?? 'Open project'}</span><Icon
                    icon={PrimaryIcon}
                    text="body"
                  /></a
                >
                {#if item.url}
                  <Button
                    variant="media"
                    href={item.url}
                    iconRight={ExternalLink}
                    target="_blank"
                    rel="noreferrer">Visit</Button
                  >
                {/if}
                {#if item.apps?.length}{@render shelf(item.apps)}{/if}
              </div>
            </div>
            <div
              class="copy copy--banner"
              class:copy--on={variant === 'banner'}
              inert={variant !== 'banner'}
            >
              <span class="lead"
                ><AppIcon name={item.name} kind="project" icon={item.image} size="lg" /></span
              >
              <div class="text">
                <p
                  class="name"
                  dir="auto"
                  {@attach tip(() => item.name)}
                  aria-hidden={variant !== 'banner'}
                >
                  {item.name}
                </p>
                {@render status(item)}
              </div>
            </div>
          </div>
        {/each}
      </div>

      {#if tools}
        <div
          class="tools"
          class:layer--on={variant === 'spotlight'}
          inert={variant !== 'spotlight'}
        >
          {@render tools()}
        </div>
      {/if}

      <div class="side" class:layer--on={variant === 'banner'} inert={variant !== 'banner'}>
        {#if tools}{@render tools()}{/if}
        <a class="open" href={primary?.href ?? current.href}
          ><span class="open-label">{primary?.label ?? 'Open'}</span><Icon
            icon={PrimaryIcon}
            text="body"
          /></a
        >
        {#if items.some((item) => item.url)}
          <span class="visit" class:visit--off={!current.url} inert={!current.url}
            ><Button
              variant="media"
              size="sm"
              href={current.url ?? current.href}
              icon={ExternalLink}
              label="Visit {current.name}"
              target="_blank"
              rel="noreferrer"
            /></span
          >
        {/if}
      </div>

      <span class="rim-proxy" aria-hidden="true"></span>

      {#if items.length > 1}
        <div
          class="dots"
          data-pill
          role="group"
          aria-label="Choose project"
          style:--from-wide={fromWide}
          style:--from-narrow={fromNarrow}
          style:--seen-wide={Math.min(items.length, DOTS)}
          style:--seen-narrow={Math.min(items.length, DOTS_NARROW)}
        >
          {#each items as item, i (item.id)}
            <button
              type="button"
              class="pip"
              class:pip--on={i === shown}
              class:pip--after={i > shown}
              class:pip--auto={auto}
              class:pip--out={outside(i, fromWide, DOTS)}
              class:pip--far={outside(i, fromNarrow, DOTS_NARROW)}
              aria-label="Show {item.name}"
              aria-current={i === shown ? 'true' : undefined}
              onclick={() => go(i)}
            >
              <span class="shape">
                {#if i === shown && auto}
                  <span
                    class="fill"
                    class:fill--paused={paused}
                    onanimationend={() => go(shown + 1, 1)}
                  ></span>
                {/if}
              </span>
            </button>
          {/each}
        </div>
      {/if}
    </section>
  </div>
{/if}

<style>
  .spotlight-room {
    width: 100%;
    min-width: 0;
    container: spotlight / inline-size;
  }
  .shelf {
    --pad: var(--space-8);
    --name: calc(var(--text-display) * 1.5);
    --name-track: var(--track-display);
    --open-h: calc(var(--space-1) * 9);
    --pip: var(--space-6);
    --stretch: var(--space-4);
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: 1fr auto auto;
    box-sizing: border-box;
    min-width: 0;
    padding: var(--pad);
    overflow: clip;
    isolation: isolate;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: oklch(0.28 0 0);
    box-shadow: var(--shadow-glass);
    color: var(--on-media);
  }
  .shelf::after {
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
  :global([data-shape]) .shelf {
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
  }
  :global([data-shape]) .stage,
  :global([data-shape]) .shelf::after {
    display: none;
  }
  .shelf--lg {
    --art-h: 22rem;
  }
  .shelf--md {
    --art-h: 15.5rem;
  }
  .shelf--spotlight.shelf--md {
    --pad: calc(var(--space-1) * 7);
    --name: calc(var(--text-display) * 1.15);
  }
  .shelf--spotlight {
    min-height: var(--art-h);
  }
  .shelf--banner {
    --pad: var(--space-6);
    --name: var(--text-title-1);
    --name-track: var(--track-title-1);
    min-height: 9rem;
  }

  .stage {
    position: absolute;
    top: 0;
    left: 50%;
    width: min(100vw, var(--page-wide));
    height: max(100%, var(--art-h));
    translate: -50% 0;
    z-index: -1;
    overflow: hidden;
    contain: paint;
  }
  .art {
    position: absolute;
    inset: -4%;
    z-index: 0;
    will-change: transform, opacity;
  }
  .art--on {
    z-index: 1;
  }
  .art :global(.aura),
  .art :global(.poster) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .art :global(.poster) {
    object-fit: cover;
    object-position: center 40%;
  }
  .art :global(.poster--soft) {
    filter: blur(28px) saturate(1.3);
    transform: scale(1.15);
    mask-image: linear-gradient(90deg, var(--on-media) 32%, transparent 72%);
  }
  .shelf--md .art :global(.poster) {
    filter: saturate(1.15) brightness(1.04);
  }
  .shelf--md .art :global(.poster--soft) {
    filter: blur(28px) saturate(1.4);
  }
  .veil {
    position: absolute;
    inset: 0;
    z-index: 2;
    transition: opacity var(--spring-morph-duration) var(--spring-morph);
  }
  .veil--spotlight {
    background: linear-gradient(20deg, var(--on-media-pill) 0%, transparent 58%), var(--media-veil);
  }
  .veil--banner {
    opacity: 0;
    background:
      linear-gradient(90deg, oklch(0 0 0 / 0.56) 0%, oklch(0 0 0 / 0.34) 40%, transparent 66%),
      linear-gradient(270deg, oklch(0 0 0 / 0.38) 0%, transparent 38%);
  }
  .shelf--banner .veil--spotlight {
    opacity: 0;
  }
  .shelf--banner .veil--banner {
    opacity: 1;
  }

  .copy-stack,
  .slide,
  .copy {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
    min-width: 0;
  }
  .copy-stack {
    grid-row: 1;
  }
  .slide {
    position: relative;
    grid-row: 1;
    visibility: hidden;
  }
  .slide--on {
    visibility: inherit;
  }
  .copy,
  .tools,
  .side {
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .copy--on,
  .layer--on {
    opacity: 1;
    pointer-events: auto;
    transition: opacity var(--fade-long) var(--curve-out) var(--fade-out);
  }
  .copy {
    grid-row: 1;
  }
  .copy:not(.copy--on) {
    position: absolute;
    inset: 0;
    overflow: clip;
  }
  .tools:not(.layer--on),
  .side:not(.layer--on) {
    position: absolute;
  }
  .copy--spotlight {
    grid-template-rows: auto 1fr auto;
    row-gap: var(--space-6);
  }
  .shelf--md .copy--spotlight {
    row-gap: var(--space-4);
  }
  .copy--spotlight > .text {
    grid-column: 1 / -1;
    align-self: end;
  }
  .copy--banner {
    align-items: center;
  }

  .byline {
    display: flex;
    align-items: center;
    gap: calc(var(--space-1) * 2.5);
    min-width: 0;
    color: var(--on-media-muted);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
  }
  .byline-icon {
    display: flex;
    flex-shrink: 0;
  }
  .owner {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .lead {
    display: flex;
    flex-shrink: 0;
  }
  .copy--banner {
    grid-template-columns: auto minmax(0, 1fr);
    grid-column: 1;
    column-gap: var(--space-4);
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) * 4.5);
    min-width: 0;
  }
  .text:has(.description) {
    gap: var(--space-6);
  }
  .copy--banner .text {
    gap: var(--space-3);
  }
  .heading {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }
  .name,
  .status,
  .description {
    width: fit-content;
    max-width: 100%;
  }
  .owner,
  .name,
  .description,
  .status-label {
    line-height: round(1em, 1px);
    margin-block: round(-0.136em, 1px);
  }
  .name {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--name);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--name-track);
    text-shadow: var(--on-media-shadow);
  }
  .status-label {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .description {
    max-width: min(100%, 40rem);
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--on-media);
    font-size: var(--text-body);
    text-shadow: var(--on-media-shadow);
  }
  .status {
    --status-warning-solid: var(--on-media-warning);
    --status-progress-solid: var(--on-media-warning);
    --status-success-solid: var(--on-media-success);
    --status-error-solid: var(--on-media-error);
    --status-info-solid: var(--on-media-info);
    --status-neutral-dot: var(--on-media-muted);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--on-media-muted);
    font-size: var(--text-body);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .copy--banner .status {
    font-size: var(--text-callout);
  }
  .status-dot {
    --dot-ground: oklch(from var(--on-media-pill) l c h / 1);
    display: flex;
    flex-shrink: 0;
  }
  .status-label {
    min-width: 0;
  }
  .status--error {
    color: var(--on-media);
    font-weight: var(--weight-medium);
  }

  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    margin-top: var(--space-1);
  }
  .open {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-label);
    box-sizing: border-box;
    min-width: 0;
    height: var(--open-h);
    padding: 0 calc(var(--space-1) * 3.5) 0 var(--space-4);
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
    background: var(--on-media);
    color: oklch(from var(--on-media-pill) l c h / 0.88);
    box-shadow: var(--on-media-shadow);
    font-size: var(--text-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
    text-decoration: none;
    white-space: nowrap;
    transition:
      opacity var(--fade-color) var(--curve-out),
      transform calc(var(--spring-press-duration) * var(--motion-move)) var(--spring-press);
  }
  .open > :global(svg) {
    flex-shrink: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .open:hover {
      opacity: 0.9;
    }
  }
  .open:active {
    transform: scale(calc(1 - 0.04 * var(--motion-move)));
  }
  .open:focus-visible,
  .pip:focus-visible {
    box-shadow: 0 0 0 2px oklch(from var(--on-media-pill) l c h / 1);
    outline: var(--focus-ring-width) solid var(--on-media);
    outline-offset: var(--focus-ring-offset);
  }
  .open-label {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .actions :global(.button) {
    height: var(--open-h);
  }

  .apps {
    flex: 1 1 0;
    min-width: 0;
    margin-inline-start: var(--space-3);
    container: apps / inline-size;
  }
  .apps-row {
    display: none;
    align-items: center;
    gap: var(--gap-label);
    width: max-content;
    padding-inline-start: var(--space-4);
    box-shadow: inset 1px 0 0 var(--on-media-edge);
  }
  .app {
    display: none;
  }
  .more {
    display: none;
    color: var(--on-media-muted);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: var(--lh-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  @container apps (width >= 5rem) {
    .apps-row,
    .app--1 {
      display: flex;
    }
  }
  @container apps (5rem <= width < 7.25rem) {
    .more--1 {
      display: block;
    }
  }
  @container apps (width >= 7.25rem) {
    .app--2 {
      display: flex;
    }
  }
  @container apps (7.25rem <= width < 9.5rem) {
    .more--2 {
      display: block;
    }
  }
  @container apps (width >= 9.5rem) {
    .app--3 {
      display: flex;
    }
  }
  @container apps (9.5rem <= width < 11.75rem) {
    .more--3 {
      display: block;
    }
  }
  @container apps (width >= 11.75rem) {
    .app--4,
    .more--4 {
      display: flex;
    }
  }

  .tools,
  .side {
    grid-column: 2;
    grid-row: 1;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-self: end;
    margin-inline-start: var(--space-3);
  }
  .tools {
    align-self: start;
    gap: var(--space-2);
    margin-block-start: calc(var(--space-6) - var(--pad));
    margin-inline-end: calc(var(--space-6) - var(--pad));
  }
  .side {
    align-self: center;
    gap: var(--gap-control-sm);
  }
  .side .open {
    height: var(--control-sm);
    padding: 0 calc(var(--space-1) * 2.5) 0 var(--space-3);
    border-radius: var(--radius-control-sm);
    font-size: var(--text-callout);
    gap: calc(var(--space-1) * 1.25);
  }
  .visit {
    display: flex;
  }
  .visit--off {
    visibility: hidden;
  }

  .dots {
    --from: var(--from-wide);
    box-sizing: border-box;
    width: calc(var(--seen-wide) * var(--pip) + var(--stretch));
    grid-column: 2;
    grid-row: 1;
    z-index: 2;
    display: flex;
    align-self: end;
    justify-self: end;
    height: var(--pip);
    margin-block: calc((var(--open-h) - var(--pip)) / 2);
    margin-inline-start: var(--space-6);
    border-radius: var(--radius-pill);
    background: oklch(from var(--on-media-pill) l c h / 0.72);
  }
  .shelf--banner .dots {
    position: absolute;
    right: var(--pad);
    bottom: calc(var(--space-1) * 3.5 + var(--space-2) / 2 - var(--pip) / 2);
    margin: 0;
  }
  .pip {
    flex-shrink: 0;
    display: grid;
    align-content: center;
    box-sizing: border-box;
    width: var(--pip);
    height: var(--pip);
    padding: 0 var(--space-2);
    border: none;
    border-radius: var(--radius-pill);
    background: none;
    cursor: pointer;
    transform: translateX(calc(var(--from) * var(--pip) * -1));
    transition: transform calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .pip--on {
    width: calc(var(--pip) + var(--stretch));
    margin-inline-end: calc(var(--stretch) * -1);
  }
  .pip--after {
    transform: translateX(calc(var(--stretch) - var(--from) * var(--pip)));
  }
  .pip--out {
    visibility: hidden;
  }
  .shape {
    --tint: 0.5;
    position: relative;
    display: block;
    width: calc(var(--space-2) + var(--stretch));
    height: var(--space-2);
    border-radius: var(--radius-pill);
    background: oklch(from var(--on-media) l c h / var(--tint));
    clip-path: inset(0 var(--stretch) 0 0 round var(--radius-pill));
    transition:
      clip-path var(--spring-glide-duration) var(--spring-glide),
      background-color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .pip:hover .shape {
      --tint: 0.7;
    }
  }
  .pip--on .shape {
    --tint: 1;
    clip-path: inset(0 0 0 0 round var(--radius-pill));
  }
  .pip--on.pip--auto .shape {
    --tint: 0.7;
  }
  .fill {
    position: absolute;
    inset: 0;
    background: var(--on-media);
    clip-path: inset(0 var(--stretch) 0 0 round var(--radius-pill));
    animation: advance 8s linear both;
  }
  .fill--paused {
    animation-play-state: paused;
  }
  @keyframes advance {
    to {
      clip-path: inset(0 0 0 0 round var(--radius-pill));
    }
  }

  @container spotlight (width < 40rem) {
    .shelf,
    .shelf--spotlight.shelf--md {
      --pad: var(--space-5);
      --name: var(--text-display);
    }
    .shelf--banner {
      --name: var(--text-title-1);
    }
    .shelf--spotlight.shelf--lg {
      --art-h: 20rem;
    }
    .veil--spotlight {
      background: linear-gradient(0deg, oklch(0 0 0 / 0.66) 0%, oklch(0 0 0 / 0.36) 100%);
    }
    .veil--banner {
      background: oklch(0 0 0 / 0.5);
    }
    .art :global(.poster--soft) {
      mask-image: none;
    }
    .actions {
      grid-column: 1 / -1;
    }
    .copy--banner {
      column-gap: var(--space-3);
    }
    .side .open-label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .shelf--spotlight .dots {
      grid-column: 1 / -1;
      grid-row: 3;
      justify-self: start;
      margin-block: var(--space-4) 0;
      margin-inline: 0;
    }
    .shelf--banner .dots {
      position: static;
      grid-column: 1 / -1;
      grid-row: 3;
      margin-block: var(--space-2) 0;
    }
  }
  @container spotlight (width < 30rem) {
    .shelf--banner {
      --name: var(--text-title-2);
    }
  }
  @container spotlight (width < 20rem) {
    .shelf {
      --pad: var(--card-pad);
      --name: var(--text-title-1);
    }
    .shelf--spotlight.shelf--md {
      --pad: var(--card-pad);
      --name: var(--text-title-1);
    }
    .copy--banner {
      grid-column: 1 / -1;
    }
    .tools {
      margin-inline-start: var(--space-1);
    }
    .side {
      grid-column: 1 / -1;
      grid-row: 2;
      justify-self: start;
      margin-inline-start: 0;
      margin-block-start: var(--space-3);
    }
    .dots {
      --from: var(--from-narrow);
      width: calc(var(--seen-narrow) * var(--pip) + var(--stretch));
    }
    .apps {
      display: none;
    }
    .pip--far {
      visibility: hidden;
    }
  }

  :global(html.vt-hero) .shelf {
    view-transition-name: hero;
  }
  :global(html.vt-hero) .slide--on .copy--on .name {
    view-transition-name: hero-name;
  }
  :global(html.vt-hero) .slide--on .copy--on .status {
    view-transition-name: hero-status;
  }
  :global(html.vt-hero) .slide--on .copy--on .byline-icon,
  :global(html.vt-hero) .slide--on .copy--on .lead {
    view-transition-name: hero-icon;
  }
  :global(html.vt-hero) .copy,
  :global(html.vt-hero) .tools,
  :global(html.vt-hero) .side {
    transition: none;
  }
  :global(html.vt-hero) .shelf::after {
    display: none;
  }
  .rim-proxy {
    display: none;
  }
  :global(html.vt-hero) .rim-proxy {
    display: block;
    position: absolute;
    inset: 0;
    pointer-events: none;
    view-transition-name: hero-rim;
  }
  :global(html.vt-hero::view-transition-group(hero)) {
    overflow: clip;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: var(--shadow-glass);
  }
  :global(html.vt-hero::view-transition-image-pair(hero-rim)) {
    box-sizing: border-box;
    padding: 1.25px;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--rim-glass);
    mask:
      linear-gradient(#000 0 0) content-box exclude,
      linear-gradient(#000 0 0);
  }
  :global(html.vt-hero::view-transition-old(hero-rim)),
  :global(html.vt-hero::view-transition-new(hero-rim)) {
    display: none;
  }
  :global(html.vt-hero::view-transition-old(hero)),
  :global(html.vt-hero::view-transition-new(hero)) {
    mix-blend-mode: normal;
  }
  :global(html.vt-hero::view-transition-old(hero)) {
    z-index: 1;
    animation: vt-fade-out var(--fade-long) var(--curve-out) both;
  }
  :global(html.vt-hero::view-transition-new(hero)) {
    animation: none;
  }
  :global(html.vt-hero--shrink::view-transition-old(hero)) {
    z-index: auto;
    animation: none;
  }
  :global(html.vt-hero--shrink::view-transition-new(hero)) {
    z-index: 1;
    animation: vt-fade-in var(--fade-long) var(--curve-out) both;
  }
  @keyframes -global-vt-fade-out {
    to {
      opacity: 0;
    }
  }
  @keyframes -global-vt-fade-in {
    from {
      opacity: 0;
    }
  }
</style>
