<script lang="ts">
  import type { SkeletonProps } from '../../contracts';
  import Bone from './Bone.svelte';
  import { tracing, type Trace } from './trace';

  let {
    width = '100%',
    height = undefined,
    rounded = 'var(--radius-control)',
    children = undefined,
    class: className = ''
  }: SkeletonProps = $props();

  const shape = $derived(
    /%|999|pill|mark|control|switch|strip/.test(rounded) ? 'round' : 'var(--corner)'
  );
  const radius = $derived(
    shape !== 'round' && /^var\(--radius-[\w-]+\)$/.test(rounded)
      ? `calc(${rounded} * var(--corner-scale))`
      : rounded
  );

  let traces = $state.raw<Trace[]>();
</script>

{#if children}
  <div
    class="shape {className}"
    class:shape--traced={traces}
    aria-hidden="true"
    inert
    data-shape
    data-allow-clip
    {@attach tracing((found) => (traces = found))}
  >
    {@render children()}
    <div class="bones" data-bones>
      {#each traces ?? [] as { x, y, w, h, radius, shape }, i (i)}
        <Bone {x} {y} width="{w}px" height="{h}px" {radius} {shape} />
      {/each}
    </div>
  </div>
{:else}
  <Bone {width} {height} {radius} {shape} class={className} />
{/if}

<style>
  .shape {
    position: relative;
    min-width: 0;
    pointer-events: none;
    user-select: none;
  }
  .shape:not(.shape--traced) {
    visibility: hidden;
  }
  .bones {
    position: absolute;
    inset: 0;
  }
  .shape :global(:not([data-bone])) {
    -webkit-text-fill-color: transparent !important;
    text-decoration-color: transparent !important;
    text-shadow: none !important;
  }
  .shape :global([data-traced]) {
    opacity: 0 !important;
  }
</style>
