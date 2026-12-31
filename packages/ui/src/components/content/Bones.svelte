<script lang="ts">
  import Bone from './Bone.svelte';
  import type { Trace } from './trace';

  let { traces }: { traces?: Trace[] } = $props();
</script>

<div data-bones aria-hidden="true">
  {#each traces ?? [] as { x, y, w, h, radius, shape, clip }, i (i)}
    <Bone {x} {y} width="{w}px" height="{h}px" {radius} {shape} {clip} />
  {/each}
</div>
