<script lang="ts">
  import { untrack } from 'svelte';
  import { morphing } from '../../motion/index';

  let { value, pace = 0 }: { value: string | number; pace?: number } = $props();

  let shown = $state(untrack(() => value));
  let turned = -Infinity;

  $effect(() => {
    const next = value;
    if (next === untrack(() => shown)) return;
    const turn = () => {
      turned = performance.now();
      shown = next;
    };
    const wait = turned + pace - performance.now();
    if (!(wait > 0)) return turn();
    const timer = setTimeout(turn, wait);
    return () => clearTimeout(timer);
  });
</script>

<span class="turn"
  >{#key shown}<span class="face" in:morphing out:morphing>{shown}</span>{/key}</span
>

<style>
  .turn {
    position: relative;
    display: inline-block;
    white-space: nowrap;
  }
  .face {
    display: inline-block;
  }
  .face:global([data-leaving]) {
    position: absolute;
    inset: 0 auto auto 0;
    pointer-events: none;
  }
</style>
