<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="ground" data-surface="card">
  <div class="stripes" aria-hidden="true"></div>
  {@render children()}
</div>

<style>
  .ground {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    padding: 2rem 1rem;
    overflow: hidden;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: linear-gradient(120deg, var(--amber-5), var(--red-6) 45%, var(--blue-7));
  }
  .stripes {
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(
      90deg,
      rgb(255 255 255 / 0.5) 0 2px,
      transparent 2px 28px
    );
  }
</style>
