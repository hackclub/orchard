<script lang="ts">
  import { Box, Database, Timer, Sprout } from 'lucide-svelte';
  import RemoteImg from './RemoteImg.svelte';
  import { APP_HUES, hueOf } from './hue';
  import { identicon } from './identicon';
  import type { AppIconProps } from './types';

  let { name, kind = 'deployment', icon = undefined, size = 'md' }: AppIconProps = $props();

  const GLYPH = { deployment: Box, database: Database, job: Timer, project: Sprout };
  const Glyph = $derived(GLYPH[kind]);
  const glyphSize = $derived({ xs: 11, sm: 13, md: 17, lg: 21 }[size]);
  const hue = $derived(hueOf(name, APP_HUES));
  let failed = $state<string | null>(null);
</script>

<span class="icon icon--{size}">
  {#if icon && failed !== icon}
    <RemoteImg src={icon} class="img" onerror={() => (failed = icon)} />
  {:else if kind === 'project'}
    <img class="pixels" src={identicon(name)} alt="" />
  {:else}
    <span
      class="glyph"
      style:--tile={hue === 'neutral' ? 'var(--neutral-9)' : `var(--${hue}-solid)`}
      ><Glyph size={glyphSize} strokeWidth={2} /></span
    >
  {/if}
</span>

<style>
  .pixels {
    display: block;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
  }
  .icon {
    position: relative;
    display: block;
    flex-shrink: 0;
    overflow: hidden;
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 12%, transparent);
  }
  .icon--xs {
    width: 1.25rem;
    height: 1.25rem;
    border-radius: calc(0.3125rem * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .icon--sm {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: calc(0.375rem * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .icon--md {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: calc(0.5625rem * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .icon--lg {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: calc(0.6875rem * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .icon :global(.img) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .glyph {
    display: grid;
    place-items: center;
    height: 100%;
    background: var(--tile);
    color: var(--on-solid);
  }
</style>
