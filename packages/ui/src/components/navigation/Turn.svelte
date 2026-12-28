<script lang="ts">
  import { untrack } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';
  import { motionLevel } from '../../motion/index';
  import { FADE, tempo } from '../../tokens/springs';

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

  function come(_node: HTMLElement): TransitionConfig {
    if (motionLevel() === 'off') return { duration: 0 };
    return { duration: FADE.in * tempo(), css: (t) => `opacity: ${t}` };
  }

  function go(node: HTMLElement): TransitionConfig {
    if (motionLevel() === 'off') return { duration: 0 };
    const opacity = Number(getComputedStyle(node).opacity);
    node.dataset.leaving = '';
    node.ariaHidden = 'true';
    return { duration: FADE.out * tempo(), css: (t) => `opacity: ${t * opacity}` };
  }
</script>

<span class="turn"
  >{#key shown}<span class="face" in:come out:go>{shown}</span>{/key}</span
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
