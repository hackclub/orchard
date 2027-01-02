<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ChevronRight } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import type { StatusMeta } from '../../contracts';
  import StatusDot from '../content/StatusDot.svelte';
  import HoverActions from './HoverActions.svelte';
  import ItemTile from './ItemTile.svelte';
  import { group } from '../../motion/index';
  import { flow } from '../content/flow';
  import { swap } from '../content/swap.svelte';
  import { keepFocus } from './focus';
  import { fold } from './motion.svelte';
  import type { ItemGroupProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    name,
    icon,
    image = undefined,
    leading = undefined,
    background = undefined,
    details = [],
    status = undefined,
    actions = undefined,
    menu = undefined,
    expanded = $bindable(true),
    layout = 'cards',
    size = 'md',
    children
  }: ItemGroupProps = $props();

  const uid = $props.id();
  const describedby = $derived(
    [details.length && `${uid}-details`, status && `${uid}-status`].filter(Boolean).join(' ')
  );
  const startsClosed = untrack(() => !expanded);
  const carded = $derived(layout === 'cards' || layout === 'dense');
  let tile = $state<HTMLElement>();
  let toggle = $state<HTMLElement>();
</script>

{#snippet state(meta: StatusMeta, narrow: boolean)}
  <span
    class="status"
    class:status--narrow={narrow}
    class:status--loud={meta.kind === 'error'}
    id={narrow ? undefined : `${uid}-status`}
  >
    <StatusDot {meta} size={8} />
    <span class="status-label" {@attach swap(() => meta.label)}>{meta.label}</span>
  </span>
{/snippet}

<section
  class="group group--{size} group--{layout}"
  data-surface="card"
  class:group--media={!!background}
  aria-label={name}
>
  <header
    class="head"
    class:head--open={expanded}
    data-hover-host
    data-on-media={background ? '' : undefined}
  >
    {#if background}
      <div class="backdrop" aria-hidden="true" data-allow-clip>
        <img src={background} alt="" loading="lazy" decoding="async" />
      </div>
    {/if}
    <button
      type="button"
      class="toggle"
      bind:this={toggle}
      aria-label={name}
      aria-expanded={expanded}
      aria-controls="{uid}-body"
      aria-describedby={describedby || undefined}
      onclick={() => (expanded = !expanded)}
    >
      <span class="chevron" aria-hidden="true"><Icon icon={ChevronRight} text="body" /></span>
      <span class="tile" bind:this={tile}
        >{#if leading}{@render leading()}{:else}<ItemTile
            {icon}
            {image}
            size={size === 'sm' ? 'md' : 'lg'}
          />{/if}</span
      >
      <span class="text">
        <span class="name" data-allow-clip {@attach tip(() => name)}>{name}</span>
        {#if details.length}
          <span class="details" id="{uid}-details">{details.join(' · ')}</span>
        {/if}
        {#if status}{@render state(status, true)}{/if}
      </span>
    </button>
    <span class="halo" aria-hidden="true"></span>
    {#if status}{@render state(status, false)}{/if}
    <HoverActions
      {actions}
      {menu}
      layout="inline"
      size={size === 'sm' ? 'sm' : 'md'}
      label="Actions for {name}"
    />
  </header>
  <div
    id="{uid}-body"
    class="body"
    class:body--closed={startsClosed}
    {@attach fold(() => expanded, { open: 'glide', close: 'settle', origin: () => tile })}
  >
    <div
      class="items"
      data-flow
      {@attach carded ? group('dim') : group('plate', { rows: '[data-row-face="target"]' })}
      {@attach flow()}
      {@attach keepFocus(() => toggle)}
    >
      {@render children()}
    </div>
  </div>
</section>

<style>
  .group {
    --tray-pad: calc(var(--space-1) * 3.5);
    --group-r: var(--radius-card);
    --control-r: var(--radius-control);
    --head-h: calc(var(--space-10) * 2);
    --fg: var(--text-default);
    --quiet: var(--text-muted);
    --tint: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    --tint-press: color-mix(in oklab, var(--neutral-10) 10%, transparent);
    --hover-action-bg: var(--tint);
    --hover-action-bg-hover: var(--tint-press);
    --hover-action-fg: var(--fg);
    container-type: inline-size;
    min-width: 0;
    border-radius: calc(var(--group-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    overflow: clip;
  }
  .group--sm {
    --head-h: var(--row-table);
    --tile-size: var(--space-6);
  }
  .group--dense {
    --tray-pad: calc(var(--space-1) * 2.5);
    --card-r: var(--radius-data);
  }
  .group--media {
    --fg: var(--on-media);
    --quiet: var(--on-media-muted);
    --tint: var(--on-media-fill);
    --tint-press: var(--on-media-fill-hover);
    --hover-action-bg: var(--on-media-fill);
    --hover-action-bg-hover: var(--on-media-fill-hover);
    --hover-action-fg: var(--on-media);
  }
  .group--media > .head {
    --dot-ground: oklch(from var(--on-media-pill) l c h / 1);
    --status-success-solid: var(--on-media-success);
    --status-warning-solid: var(--on-media-warning);
    --status-progress-solid: var(--on-media-warning);
    --status-error-solid: var(--on-media-error);
    --status-info-solid: var(--on-media-info);
    --status-neutral-dot: var(--on-media-muted);
  }
  .head {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    height: var(--head-h);
    padding: 0 var(--space-5) 0 var(--space-3);
    color: var(--fg);
  }
  .group:not(.group--media) .head--open {
    box-shadow: inset 0 -1px 0 var(--border-default);
  }
  .backdrop {
    position: absolute;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    background: var(--neutral-9);
  }
  :global([data-shape]) .backdrop {
    display: none;
  }
  .backdrop img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: blur(1.5rem) saturate(1.3);
    transform: scale(1.4);
  }
  .backdrop::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--media-veil);
  }
  .toggle {
    display: flex;
    flex: 1;
    align-items: center;
    align-self: stretch;
    gap: var(--gap-row);
    min-width: 0;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    text-align: start;
    cursor: pointer;
  }
  .toggle:focus-visible {
    outline: none;
    box-shadow: none;
  }
  .chevron {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--control-sm);
    height: var(--control-sm);
    border-radius: var(--control-r);
    corner-shape: var(--corner-capsule);
    color: var(--quiet);
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out),
      transform calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap),
      translate calc(var(--hover-in) * var(--motion-move)) var(--curve-out);
  }
  .toggle[aria-expanded='true'] .chevron {
    transform: rotate(90deg);
  }
  @media (hover: hover) and (pointer: fine) {
    .toggle:hover .chevron {
      background: var(--tint);
      color: var(--fg);
    }
  }
  .toggle:active .chevron {
    background: var(--tint-press);
  }
  .toggle:focus-visible .chevron {
    background: var(--tint);
    color: var(--fg);
  }
  .halo {
    position: absolute;
    inset: var(--space-1);
    border-radius: calc((var(--group-r) - var(--space-1)) * var(--corner-scale));
    corner-shape: var(--corner);
    pointer-events: none;
  }
  .toggle:focus-visible + .halo {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
  }
  .group--media .toggle:focus-visible + .halo {
    box-shadow:
      0 0 0 var(--focus-ring-offset) var(--on-media-ring),
      inset 0 0 0 var(--focus-ring-width) var(--on-media-ring);
  }
  .tile {
    display: flex;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) * 2.5);
    min-width: 0;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .name,
  .details {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .name {
    font-size: var(--text-title-3);
    line-height: var(--lh-title-3);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title);
  }
  .details {
    color: var(--quiet);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .status {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-start;
    gap: var(--gap-related);
    width: 6.5rem;
    color: var(--quiet);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .status > :global(.dot) {
    margin-inline-end: calc(var(--dot-size) / 2);
    transform: translateY(calc((1cap - 1ex) / 2));
  }
  .status-label {
    text-box: trim-both cap alphabetic;
  }
  .status--narrow {
    display: none;
  }
  .status--loud {
    color: var(--fg);
    font-weight: var(--weight-semibold);
  }
  .group--sm .head {
    gap: var(--gap-related);
    padding: 0 calc(var(--space-1) * 3.5) 0 calc(var(--space-1) * 1.5);
  }
  .group--sm .chevron {
    width: var(--space-6);
    height: var(--space-6);
  }
  .group--sm .text {
    flex-direction: row;
    align-items: center;
    gap: var(--gap-row);
  }
  .group--sm .name {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: var(--weight-medium);
    letter-spacing: normal;
  }
  .group--sm .details {
    flex-shrink: 100;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .group--sm .status {
    width: 5.75rem;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .head > :global(.fan) {
    gap: var(--gap-control-sm);
  }
  .body--closed {
    height: 0;
    overflow: clip;
  }
  .items {
    --item-r: var(--card-r, var(--radius-card));
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
    padding: var(--tray-pad);
    background: var(--bg-sunken);
  }
  .items > :global([data-group-plate]) {
    background: var(--bg-hover);
  }
  .items > :global([data-group-plate][data-on]) {
    opacity: 1;
  }
  @media (min-width: 100rem) {
    .items {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  .items:empty {
    display: none;
  }
  .group--dense .items {
    grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr));
    gap: var(--space-2);
  }
  .group--rows .items,
  .group--lines .items {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    background: none;
  }
  .group--rows .items {
    --row-r: calc(max(var(--radius-floor), var(--group-r) - var(--space-2)) * var(--corner-scale));
    padding: calc(var(--space-1) * 1.5) var(--space-2);
  }
  .group--lines .items {
    --line-r: calc(var(--group-r) - var(--space-1) * 1.5);
    padding: var(--space-1) calc(var(--space-1) * 1.5);
  }
  @media (max-width: 720px) {
    .group--cards .items {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @container (max-width: 34rem) {
    .group--cards .items {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @container (max-width: 30rem) {
    .head {
      gap: var(--gap-related);
    }
    .details,
    .status {
      display: none;
    }
    .group--sm .text {
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-2);
    }
    .status--narrow {
      display: inline-flex;
      width: auto;
      min-width: 0;
    }
  }
  @container (width < 17rem) {
    .tile {
      display: none;
    }
  }
</style>
