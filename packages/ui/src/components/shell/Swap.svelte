<script lang="ts">
  import { getContext } from 'svelte';
  import { morphHeight, rise } from '../overlays/motion.svelte';
  import type { SwapProps } from './types';

  let { key, children }: SwapProps = $props();

  const inModal = getContext<boolean>('ui-modal-entrance') ?? false;
  let settled = $state(!inModal);
  $effect(() => {
    const frame = requestAnimationFrame(() => (settled = true));
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class="swap" {@attach (el) => morphHeight(el as HTMLElement)}>
  <div class="inner">
    {#key key}
      <div class="pane" in:rise={{ enabled: settled }}>{@render children()}</div>
    {/key}
  </div>
</div>

<style>
  .swap {
    position: relative;
    min-width: 0;
  }
  .swap:global([data-morphing]) {
    overflow: clip;
    overflow-clip-margin: 0.375rem;
  }
  .inner,
  .pane {
    display: flow-root;
    min-width: 0;
  }
</style>
