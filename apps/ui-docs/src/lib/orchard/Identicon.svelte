<script lang="ts">
  let { name, size = 44 }: { name: string; size?: number } = $props();

  const HUES = [60, 110, 160, 210, 260, 300, 335];
  const seed = $derived(
    [...name].reduce((sum, c) => Math.imul(sum ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
  );
  const hue = $derived(HUES[seed % HUES.length]);
  const cells = $derived(
    Array.from({ length: 15 }, (_, i) => ({ x: i % 3, y: Math.floor(i / 3) })).filter(
      (_, i) => seed & (1 << (i + 5))
    )
  );
</script>

<svg
  viewBox="0 0 7 7"
  width={size}
  height={size}
  shape-rendering="crispEdges"
  aria-hidden="true"
  style:color="oklch(0.62 0.15 {hue})"
  style:background="color-mix(in oklab, currentColor 18%, var(--bg-surface))"
>
  {#each cells as { x, y } (`${x}${y}`)}
    <rect x={x + 1} y={y + 1} width="1" height="1" fill="currentColor" />
    {#if x < 2}<rect x={5 - x} y={y + 1} width="1" height="1" fill="currentColor" />{/if}
  {/each}
</svg>

<style>
  svg {
    flex-shrink: 0;
    border-radius: calc(0.5rem * var(--corner-scale));
    corner-shape: var(--corner);
  }
</style>
