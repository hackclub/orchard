<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    width = 1200,
    height: wideHeight = 720,
    tall = undefined,
    children
  }: { width?: number; height?: number; tall?: number; children: Snippet } = $props();

  let room = $state(0);
  let screen = $state(0);
  const height = $derived(tall && screen && screen < 640 ? tall : wideHeight);
  const wide = $derived(screen ? Math.min(width, screen) : width);
  const scale = $derived(room ? room / wide : 0);
</script>

<svelte:window bind:innerWidth={screen} />

<div
  data-allow-clip
  class="relative w-full min-w-0 overflow-hidden rounded-widget border border-edge"
  style:height={room ? `${height * scale}px` : undefined}
  style:aspect-ratio={room ? undefined : `${width} / ${wideHeight}`}
  bind:clientWidth={room}
>
  <div
    class="absolute top-0 left-0 origin-top-left overflow-hidden bg-app"
    style:width="{wide}px"
    style:height="{height}px"
    style:--screen-h="{height}px"
    style:transform="scale({scale})"
  >
    {@render children()}
  </div>
</div>
