<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Box, Database, Timer, Sprout } from '@lucide/svelte';
  import RemoteImg from './RemoteImg.svelte';
  import { APP_HUES, hueOf } from './hue';
  import { identicon } from './identicon';
  import type { AppIconProps } from './types';

  let { name, kind = 'deployment', icon = undefined, size = 'md' }: AppIconProps = $props();

  const GLYPH = { deployment: Box, database: Database, job: Timer, project: Sprout };
  const Glyph = $derived(GLYPH[kind]);
  const glyphText = $derived(
    ({ xs: 'micro', sm: 'micro', md: 'body', lg: 'title-3' } as const)[size]
  );
  const hue = $derived(hueOf(name, APP_HUES));
  let failed = $state<string | null>(null);
</script>

<span class="icon icon--{size}" data-tile>
  {#if icon && failed !== icon}
    <RemoteImg src={icon} class="img" onerror={() => (failed = icon)} />
  {:else if kind === 'project'}
    <img class="pixels" src={identicon(name)} alt="" />
  {:else}
    <span
      class="glyph"
      style:--tile={hue === 'neutral' ? 'var(--neutral-solid)' : `var(--${hue}-solid)`}
      ><Icon icon={Glyph} text={glyphText} weight="regular" /></span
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
    width: var(--_size);
    height: var(--_size);
    overflow: hidden;
    border-radius: calc(min(var(--_r), var(--tile-r-max, var(--_r))) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 12%, transparent);
  }
  .icon--xs,
  .icon--sm {
    --_size: var(--tile-sm);
    --_r: var(--radius-tile-sm);
  }
  .icon--md {
    --_size: var(--tile-md);
    --_r: var(--radius-tile-md);
  }
  .icon--lg {
    --_size: var(--tile-lg);
    --_r: var(--radius-tile-lg);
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
