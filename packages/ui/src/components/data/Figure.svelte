<script lang="ts">
  import { morphing } from '../../motion/index';

  let { text }: { text: string } = $props();
</script>

<span class="figure">
  {#key text}<span class="face" in:morphing out:morphing>{text}</span>{/key}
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
