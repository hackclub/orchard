<script lang="ts">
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
      src={shown}
      alt=""
      loading="lazy"
      decoding="async"
      onerror={() => (failed = shown)}
      {@attach catchEarly}
    />
  {:else}
    <Icon size={size === 'lg' ? 18 : 16} aria-hidden="true" />
  {/if}
  {#if status}
    <span class="dot"><StatusDot meta={status} size={8} label={status.label} /></span>
  {/if}
</span>

<style>
  .tile {
    --tile-r: var(--radius-control);
    --tile-gap: 0.375rem;
    position: relative;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: calc(var(--tile-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: linear-gradient(var(--bg-surface), var(--neutral-2));
    box-shadow:
      inset 0 0 0 0.5px var(--border-strong),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent);
    color: var(--text-muted);
  }
  .tile--lg {
    --tile-r: var(--radius-control-lg);
    --tile-gap: 0.5rem;
    width: 2.75rem;
    height: 2.75rem;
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
    right: -0.1875rem;
    bottom: -0.1875rem;
    display: flex;
    padding: 0.125rem;
    border-radius: 50%;
    background: var(--bg-surface);
  }
</style>
