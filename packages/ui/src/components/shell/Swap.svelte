<script lang="ts">
  import { getContext } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';
  import { morphing, motionLevel, resize, springProgress } from '../../motion/index';
  import { FADE, tempo } from '../../tokens/springs';
  import type { SwapProps } from './types';

  let { key, change = 'content', children }: SwapProps = $props();

  const RISE = 8;
  const inModal = getContext<boolean>('ui-modal-entrance') ?? false;
  let settled = $state(!inModal);
  function come(node: HTMLElement): TransitionConfig {
    const level = motionLevel();
    if (!settled || level === 'off') return { duration: 0 };
    if (change === 'content') {
      node.dataset.morphing = '';
      return morphing(node, { blur: false });
    }
    const fade = FADE.in * tempo();
    if (level !== 'full') return { duration: fade, css: (t) => `opacity: ${t}` };
    const glide = springProgress('glide');
    return {
      duration: glide.duration,
      css: (t) => {
        const at = t * glide.duration;
        return `opacity: ${Math.min(1, at / fade)}; translate: 0 ${((1 - glide.at(at)) * RISE).toFixed(2)}px`;
      }
    };
  }

  function go(node: HTMLElement): TransitionConfig {
    if (motionLevel() === 'off') return { duration: 0 };
    if (change === 'content') {
      node.dataset.morphing = '';
      return morphing(node, { blur: false }, { direction: 'out' });
    }
    const opacity = Number(getComputedStyle(node).opacity);
    node.dataset.leaving = '';
    return { duration: FADE.out * tempo(), css: (t) => `opacity: ${t * opacity}` };
  }

  function rest({ currentTarget }: Event & { currentTarget: HTMLElement }) {
    delete currentTarget.dataset.morphing;
  }

  $effect(() => {
    const frame = requestAnimationFrame(() => (settled = true));
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class="swap" {@attach resize({ change })}>
  <div class="inner">
    {#key key}
      <div class="pane" in:come out:go onintroend={rest}>{@render children()}</div>
    {/key}
  </div>
</div>

<style>
  .swap {
    position: relative;
    min-width: 0;
  }
  .swap:global([data-resizing]) {
    overflow: clip;
    overflow-clip-margin: var(--space-2);
  }
  .inner {
    position: relative;
    isolation: isolate;
  }
  .pane:global([data-morphing]) {
    mix-blend-mode: plus-lighter;
  }
  .pane:global([data-leaving]) {
    position: absolute;
    inset: 0 0 auto;
    pointer-events: none;
  }
  .inner,
  .pane {
    display: flow-root;
    min-width: 0;
  }
</style>
