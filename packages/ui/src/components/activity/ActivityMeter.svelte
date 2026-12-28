<script lang="ts">
  import { appear } from '../data/chart-motion.svelte';
  import { phaseColor } from './phase';
  import type { PhaseTone } from './types';

  let { value = undefined, tone = 'blue' }: { value?: number; tone?: PhaseTone } = $props();
</script>

{#if value == null}
  <span class="pulse" style:--phase={phaseColor(tone)} data-motion="progress" in:appear></span>
{:else}
  <svg
    class="meter"
    style:--phase={phaseColor(tone)}
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    in:appear
  >
    <circle class="track" cx="8" cy="8" r="6" />
    <circle
      class="fill"
      cx="8"
      cy="8"
      r="6"
      pathLength="100"
      stroke-dasharray="100"
      stroke-dashoffset={100 - Math.min(1, Math.max(0, value)) * 100}
    />
  </svg>
{/if}

<style>
  .meter {
    flex-shrink: 0;
    transform: rotate(-90deg);
  }
  .track,
  .fill {
    fill: none;
    stroke-width: 2.25;
  }
  .track {
    stroke: color-mix(in oklab, currentColor 18%, transparent);
  }
  .fill {
    stroke: var(--phase);
    stroke-linecap: round;
    transition:
      stroke var(--fade-color) var(--curve-out),
      stroke-dashoffset var(--spring-glide-duration) var(--spring-glide);
  }
  .pulse {
    flex-shrink: 0;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--phase);
    animation: breathe 1.6s ease-in-out infinite;
  }
  @keyframes breathe {
    50% {
      opacity: 0.45;
    }
  }
  :global(html.motion-reduce) .fill {
    transition-property: stroke;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .fill {
      transition-property: stroke;
    }
  }
</style>
