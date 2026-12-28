<script lang="ts">
  import Aura from './Aura.svelte';
  import type { ProjectBackdropProps } from './types';

  let { name, image = undefined }: ProjectBackdropProps = $props();
</script>

<div class="backdrop">
  <Aura class="field" src={image} {name} />
  <div class="fade"></div>
</div>

<style>
  .backdrop {
    position: absolute;
    inset: 0;
    animation: glow-in var(--fade-long) var(--curve-out) both;
  }
  .backdrop :global(.field) {
    position: absolute;
    inset: 0 0 auto;
    height: 34rem;
  }
  .fade {
    position: absolute;
    inset: 0 0 auto;
    height: 34rem;
    background: var(--backdrop-veil);
  }
  @keyframes glow-in {
    from {
      opacity: 0;
    }
  }
</style>
