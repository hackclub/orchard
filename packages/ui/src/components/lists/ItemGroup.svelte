<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import type { StatusMeta } from '../../contracts';
  import StatusDot from '../content/StatusDot.svelte';
  import HoverActions from './HoverActions.svelte';
  import ItemTile from './ItemTile.svelte';
  import { fold } from './motion.svelte';
  import type { ItemGroupProps } from './types';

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
  let tile = $state<HTMLElement>();
</script>

{#snippet state(meta: StatusMeta, narrow: boolean)}
  <span
    class="status"
    class:status--narrow={narrow}
    class:status--loud={meta.kind === 'error'}
    id={narrow ? undefined : `${uid}-status`}
  >
    <StatusDot {meta} size={8} />
    {meta.label}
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
        <span class="name" data-allow-clip title={name}>{name}</span>
        {#if details.length}
          <span class="details" id="{uid}-details">{details.join(' · ')}</span>
        {/if}
        {#if status}{@render state(status, true)}{/if}
      </span>
    </button>
    <HoverActions {actions} {menu} layout="inline" label="Actions for {name}" />
    {#if status}{@render state(status, false)}{/if}
  </header>
  <div
    id="{uid}-body"
    class="body"
    class:body--closed={startsClosed}
    {@attach fold(() => expanded, { open: 'snap', close: 'settle', origin: () => tile })}
  >
    <div class="items">{@render children()}</div>
  </div>
</section>

<style>
  .group {
    --group-r: var(--radius-widget);
    --group-pad: 0.5rem;
    --head-h: 5rem;
    --fg: var(--text-default);
    --quiet: var(--text-muted);
    --tint: color-mix(in oklab, var(--neutral-10) 7%, transparent);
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
    --hover-action-bg: var(--on-media-fill);
    --hover-action-bg-hover: var(--on-media-fill-hover);
    --hover-action-fg: var(--on-media);
  }
  .head {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    height: var(--head-h);
    padding: 0 1.25rem 0 0.75rem;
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
    gap: 0.75rem;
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
      background-color var(--dur-fast) ease,
      transform var(--spring-snap-duration) var(--spring-snap);
  }
  .toggle[aria-expanded='true'] .chevron {
    transform: rotate(90deg);
  }
  .toggle:hover .chevron {
    background: var(--tint);
    color: var(--fg);
  }
  .toggle:focus-visible .chevron {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    color: var(--fg);
  }
  .group--media .toggle:focus-visible .chevron {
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
    font-weight: var(--weight-medium);
    letter-spacing: -0.012em;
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
    gap: 0.5rem;
    min-width: 6rem;
    color: var(--quiet);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .status--narrow {
    display: none;
  }
  .status--loud {
    color: var(--fg);
    font-weight: var(--weight-semibold);
  }
  .group--sm .head {
    gap: 0.5rem;
    padding: 0 1rem 0 0.5rem;
  }
  .group--sm .toggle {
    gap: 0.5rem;
  }
  .group--sm .text {
    flex-direction: row;
    align-items: baseline;
    gap: 0.75rem;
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
    --item-r: calc(var(--group-r) - var(--group-pad));
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr));
    gap: var(--group-pad);
    padding: var(--group-pad);
    background: var(--bg-sunken);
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
    --list-gap: 0.375rem;
    padding: 0.25rem 0;
  }
  .group--lines .items {
    --line-r: var(--item-r);
    padding: 0.375rem var(--group-pad);
  }
  @container (max-width: 30rem) {
    .head {
      gap: 0.5rem;
      padding-right: 1rem;
    }
    .toggle {
      gap: 0.5rem;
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
      min-width: 0;
    }
  }
</style>
