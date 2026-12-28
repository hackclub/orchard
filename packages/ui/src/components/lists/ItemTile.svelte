<script lang="ts">
  import { fade } from '../content/flow';
  import StatusDot from '../content/StatusDot.svelte';
  import type { ItemTileProps } from './types';

  let { icon: Icon, image = undefined, status = undefined, size = 'md' }: ItemTileProps = $props();

  let failed = $state<string | null>(null);
  const shown = $derived(image && failed !== image ? image : null);

  function catchEarly(img: HTMLImageElement) {
    if (img.complete && !img.naturalWidth) failed = image ?? null;
  }
</script>

<span class="tile tile--{size}">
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
    <span class="icon" in:fade><Icon size={size === 'lg' ? 20 : 16} aria-hidden="true" /></span>
  {/if}
  {#if status}
    <span class="dot"><StatusDot meta={status} size={8} label={status.label} /></span>
  {/if}
</span>

<style>
  .tile {
    --tile-r: var(--radius-control-sm);
    --tile-gap: var(--space-1);
    position: relative;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: calc(var(--tile-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: linear-gradient(var(--bg-surface), var(--neutral-2));
    box-shadow:
      inset 0 0 0 1px var(--border-default),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent);
    color: var(--text-muted);
  }
  .tile--lg {
    --tile-r: var(--radius-control-lg);
    --tile-gap: var(--space-2);
    width: 2.75rem;
    height: 2.75rem;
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
    object-fit: cover;
  }
  .dot {
    position: absolute;
    right: calc(var(--space-1) * -1);
    bottom: calc(var(--space-1) * -1);
    display: flex;
    padding: 0.125rem;
    border-radius: 50%;
    background: var(--bg-surface);
  }
</style>
