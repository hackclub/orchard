<script lang="ts">
  import type { Edges } from './edges.svelte';

  let {
    edges,
    vertical = false,
    left = '0px'
  }: { edges: Edges; vertical?: boolean; left?: string } = $props();
</script>

<span class="fades" style:right="{edges.barX}px" style:bottom="{edges.barY}px" aria-hidden="true">
  <span data-edge-fade="left" class="fade fade--left" class:fade--on={edges.left} style:left></span>
  <span data-edge-fade="right" class="fade fade--right" class:fade--on={edges.right}></span>
  {#if vertical}
    <span data-edge-fade="top" class="fade fade--top" class:fade--on={edges.top}></span>
    <span data-edge-fade="bottom" class="fade fade--bottom" class:fade--on={edges.bottom}></span>
  {/if}
</span>

<style>
  .fades {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    pointer-events: none;
  }
  .fade {
    position: absolute;
    opacity: 0;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .fade--on {
    opacity: 1;
  }
  .fade--left,
  .fade--right {
    top: 0;
    bottom: 0;
    width: var(--space-8);
  }
  .fade--left {
    background: linear-gradient(to right, var(--console-bg), transparent);
  }
  .fade--right {
    right: 0;
    background: linear-gradient(to left, var(--console-bg), transparent);
  }
  .fade--top,
  .fade--bottom {
    right: 0;
    left: 0;
    height: var(--space-4);
  }
  .fade--top {
    top: 0;
    background: linear-gradient(to bottom, var(--console-bg), transparent);
  }
  .fade--bottom {
    bottom: 0;
    background: linear-gradient(to top, var(--console-bg), transparent);
  }
</style>
