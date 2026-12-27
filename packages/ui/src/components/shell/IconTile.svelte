<script lang="ts">
  import RemoteImg from './RemoteImg.svelte';
  import type { IconTileProps } from './types';

  let {
    src,
    alt = '',
    class: klass = '',
    tint,
    eager = false,
    onerror,
    fallback
  }: IconTileProps = $props();
</script>

<span class="icon-tile {klass}">
  {#if fallback}
    <span class="icon-tile-fb">{@render fallback()}</span>
  {/if}
  {#if src}
    <RemoteImg
      {src}
      {alt}
      {eager}
      {onerror}
      class="icon-tile-img"
      style={tint ? `background: ${tint}` : undefined}
    />
  {/if}
</span>

<style>
  .icon-tile {
    position: relative;
    display: inline-grid;
    overflow: hidden;
    flex-shrink: 0;
  }
  .icon-tile-fb {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
  .icon-tile :global(.icon-tile-img) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
