<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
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
  class:group--media={!!background}
  aria-label={name}
>
  <header class="head" class:head--open={expanded} data-hover-host>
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
      <span class="chevron" aria-hidden="true"><ChevronRight size={16} /></span>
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
    <HoverActions {actions} {menu} layout="inline" label="Actions for {name}" />
    {#if status}{@render state(status, false)}{/if}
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
    --group-r: var(--radius-widget);
    --group-pad: var(--space-2);
    --tray-pad: var(--gap-card);
    --head-h: 5rem;
    --fg: var(--text-default);
    --quiet: var(--text-muted);
    --tint: var(--float-hover);
    --tint-press: var(--float-press);
    container-type: inline-size;
    min-width: 0;
    border-radius: calc(var(--group-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    overflow: clip;
  }
  .group--sm {
    --head-h: 3rem;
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
  .head {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    height: var(--head-h);
    padding: 0 var(--space-4);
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
  }
  .chevron {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--quiet);
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out),
      transform calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
  }
  .toggle[aria-expanded='true'] .chevron {
    transform: rotate(90deg);
  }
  .toggle:hover .chevron {
    background: var(--tint);
    color: var(--fg);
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
    outline-color: var(--on-media);
  }
  .tile {
    display: flex;
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .name,
  .details {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    font-size: var(--text-title-3);
    line-height: var(--lh-title-3);
    font-weight: var(--weight-semibold);
    letter-spacing: -0.01em;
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
    justify-content: flex-end;
    gap: var(--gap-related);
    min-width: 6rem;
    color: var(--quiet);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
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
    padding: 0 var(--space-4) 0 var(--space-2);
  }
  .group--sm .toggle {
    gap: var(--gap-related);
  }
  .group--sm .text {
    flex-direction: row;
    align-items: baseline;
    gap: var(--gap-row);
  }
  .group--sm .name {
    font-size: var(--text-body);
    line-height: var(--lh-body);
    letter-spacing: 0;
  }
  .group--sm .details {
    flex-shrink: 100;
  }
  .body--closed {
    height: 0;
    overflow: clip;
  }
  .items {
    --item-r: var(--radius-card);
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr));
    gap: var(--gap-card);
    padding: var(--tray-pad);
    background: var(--bg-sunken);
  }
  .items:empty {
    display: none;
  }
  .group--dense .items {
    grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr));
  }
  .group--rows .items,
  .group--lines .items {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    background: none;
  }
  .group--rows .items {
    --list-r: var(--group-r);
    --list-gap: var(--space-1);
    padding: 0;
  }
  .group--lines .items {
    --line-r: calc(var(--group-r) - var(--group-pad));
    padding: var(--group-pad);
  }
  @container (max-width: 30rem) {
    .head {
      gap: var(--gap-related);
      padding-right: var(--space-4);
    }
    .toggle {
      gap: var(--gap-related);
    }
    .details,
    .status {
      display: none;
    }
    .group--sm .text {
      flex-direction: column;
      gap: 0;
    }
    .status--narrow {
      display: inline-flex;
      justify-content: flex-start;
      min-width: 0;
    }
  }
</style>
