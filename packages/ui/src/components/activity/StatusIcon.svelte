<script lang="ts">
  import { Check, CircleAlert } from 'lucide-svelte';
  import type { TransitionConfig } from 'svelte/transition';
  import { springProgress } from '../../motion/index';
  import { FADE, tempo } from '../../tokens/springs';
  import { motionLevel } from '../overlays/motion.svelte';
  import ActivityMeter from './ActivityMeter.svelte';
  import type { LiveActivity } from './types';

  let {
    status,
    value = undefined,
    tone = undefined,
    size = 16
  }: {
    status: LiveActivity['status'];
    value?: number;
    tone?: LiveActivity['tone'];
    size?: number;
  } = $props();

  function morph(
    node: Element,
    _params?: undefined,
    { direction }: { direction?: 'in' | 'out' } = {}
  ): TransitionConfig {
    const level = motionLevel();
    if (level === 'off') return { duration: 0 };
    const leaves = direction === 'out';
    const from = leaves ? Number(getComputedStyle(node).opacity) : 1;
    if (level === 'reduced')
      return {
        duration: (leaves ? FADE.out : FADE.in) * tempo(),
        css: (t) => `opacity: ${t * from}`
      };
    const curve = springProgress(leaves ? 'settle' : 'bouncy', { exit: leaves });
    return {
      duration: curve.duration,
      css: (t) => {
        const at = leaves
          ? from * (1 - curve.at((1 - t) * curve.duration))
          : curve.at(t * curve.duration);
        const seen = Math.min(1, Math.max(0, at));
        return `opacity: ${seen}; transform: scale(${0.4 + 0.6 * at}); filter: blur(${(1 - seen) * 4}px)`;
      }
    };
  }
</script>

<span class="status status--{status}" style:--size="{size}px" aria-hidden="true">
  {#if status === 'running'}
    <span class="layer" in:morph out:morph><ActivityMeter {value} {tone} /></span>
  {:else if status === 'success'}
    <span class="layer" in:morph out:morph><Check {size} strokeWidth={2.5} /></span>
  {:else}
    <span class="layer" in:morph out:morph><CircleAlert {size} strokeWidth={2.25} /></span>
  {/if}
</span>

<style>
  .status {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--size);
    height: var(--size);
  }
  .layer {
    display: grid;
    grid-area: 1 / 1;
    place-items: center;
  }
  .status--success {
    color: var(--island-ok, var(--status-success));
  }
  .status--error {
    color: var(--island-bad, var(--status-error));
  }
</style>
