<script lang="ts">
  import {
    fitCanvas,
    inkOf,
    lookNow,
    paintLayers,
    watchLooks,
    type Painting
  } from './chart-paint.svelte';

  let {
    painting,
    left,
    front = null
  }: { painting: Painting; left: number; front?: string | null } = $props();

  let all = $state<HTMLCanvasElement | null>(null);
  let one = $state<HTMLCanvasElement | null>(null);
  let probe = $state<HTMLElement | null>(null);

  watchLooks();

  const ink = $derived.by(() => {
    void lookNow();
    return probe && inkOf(probe);
  });
  const lifted = $derived(painting.layers.filter((layer) => layer.id === front && layer.shown));

  $effect(() => {
    if (all && ink) paintLayers(fitCanvas(all, painting.width, painting.height), painting, ink);
  });

  $effect(() => {
    if (!one || !ink || !lifted.length) return;
    const pen = fitCanvas(one, painting.width, painting.height);
    paintLayers(pen, { ...painting, layers: lifted, weight: painting.weight + 0.75 }, ink);
  });
</script>

<span class="probe" bind:this={probe} aria-hidden="true"></span>
<div
  class="paint"
  aria-hidden="true"
  style:left="{left}px"
  style:width="{painting.width}px"
  style:height="{painting.height}px"
>
  <canvas bind:this={all} class:dim={lifted.length > 0}></canvas>
  <canvas bind:this={one} class:away={!lifted.length}></canvas>
</div>

<style>
  .probe {
    display: none;
  }
  .paint {
    position: absolute;
    top: 0;
    pointer-events: none;
  }
  canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .dim {
    opacity: var(--dim, 0.22);
  }
  .away {
    opacity: 0;
  }
</style>
