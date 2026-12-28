<script lang="ts">
  import { appear, vanish } from './chart-motion.svelte';

  let { text }: { text: string } = $props();
</script>

<span class="figure">
  {#key text}<span class="face" in:appear out:vanish>{text}</span>{/key}
</span>

<style>
  .figure {
    display: inline-grid;
    justify-items: end;
  }
  .face {
    grid-area: 1 / 1;
    white-space: nowrap;
  }
</style>
