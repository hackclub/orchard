<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { fade } from '../content/flow';
  import StatusDot from '../content/StatusDot.svelte';
  import type { ItemTileProps } from './types';

  let { icon: Mark, image = undefined, status = undefined, size = 'md' }: ItemTileProps = $props();

  let failed = $state<string | null>(null);
  const shown = $derived(image && failed !== image ? image : null);

  function catchEarly(img: HTMLImageElement) {
    if (img.complete && !img.naturalWidth) failed = image ?? null;
  }
</script>

<span class="tile tile--{size}" data-tile>
  {#if shown}
    <img
      in:fade
      src={shown}
      alt=""
      loading="lazy"
      decoding="async"
      onerror={() => (failed = shown)}
      {@attach catchEarly}
    />
  {:else}
    <span class="icon" in:fade
      ><Icon icon={Mark} text={size === 'lg' ? 'headline' : 'body'} weight="regular" /></span
    >
  {/if}
  {#if status}
    <span class="dot"><StatusDot meta={status} size={8} label={status.label} /></span>
  {/if}
</span>

<style>
  .tile {
    --tile-r: var(--radius-tile);
    --tile-gap: calc(var(--space-1) * 1.5);
    position: relative;
    isolation: isolate;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--tile-size, var(--control-md));
    height: var(--tile-size, var(--control-md));
    border-radius: calc(var(--tile-r) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: 0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent);
    color: var(--text-muted);
  }
  .tile::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    corner-shape: inherit;
    background: linear-gradient(var(--bg-surface), var(--neutral-2));
  }
  .tile--lg {
    --tile-gap: 0rem;
    width: var(--tile-size, var(--tile-lg));
    height: var(--tile-size, var(--tile-lg));
  }
  .icon {
    display: flex;
  }
  img {
    width: calc(100% - var(--tile-gap) * 2);
    height: calc(100% - var(--tile-gap) * 2);
    border-radius: calc(var(--radius-tile-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    object-fit: cover;
  }
  .tile--lg img {
    border-radius: inherit;
    corner-shape: inherit;
  }
  .dot {
    position: absolute;
    right: calc(var(--space-1) * -0.75);
    bottom: calc(var(--space-1) * -0.75);
    display: flex;
    padding: calc(var(--space-1) / 2);
    border-radius: 50%;
    background: var(--bg-surface);
  }
</style>
