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
    <span class="icon" in:fade><Icon icon={Mark} box={size === 'lg' ? 44 : 28} /></span>
  {/if}
  {#if status}
    <span class="dot"><StatusDot meta={status} size={8} label={status.label} /></span>
  {/if}
</span>

<style>
  .tile {
    --tile-r: min(var(--radius-tile-md), var(--tile-r-max, var(--radius-tile-md)));
    --tile-gap: var(--space-1);
    position: relative;
    isolation: isolate;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--tile-md);
    height: var(--tile-md);
    border-radius: calc(var(--tile-r) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--text-muted);
  }
  .tile::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--fill-soft);
    mask: var(--squircle);
  }
  .tile--lg {
    --tile-r: min(var(--radius-tile-lg), var(--tile-r-max, var(--radius-tile-lg)));
    --tile-gap: var(--space-2);
    width: var(--tile-lg);
    height: var(--tile-lg);
  }
  .icon {
    display: flex;
  }
  img {
    width: calc(100% - var(--tile-gap) * 2);
    height: calc(100% - var(--tile-gap) * 2);
    border-radius: calc(
      max(var(--radius-floor), var(--tile-r) - var(--tile-gap)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    mask: var(--squircle);
    object-fit: cover;
  }
  .dot {
    position: absolute;
    right: calc(var(--space-1) * -1);
    bottom: calc(var(--space-1) * -1);
    display: flex;
    border-radius: 50%;
    background: var(--bg-surface);
  }
</style>
