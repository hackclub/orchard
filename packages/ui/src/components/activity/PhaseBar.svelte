<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { appear } from '../data/chart-motion.svelte';
  import { clock, phaseColor, phaseTime, phaseWeight } from './phase';
  import type { ActivityPhase } from './types';

  let {
    phases,
    now,
    running = true,
    chosen = null,
    segments = $bindable({}),
    enter = () => {}
  }: {
    phases: ActivityPhase[];
    now: number;
    running?: boolean;
    chosen?: string | null;
    segments?: Record<string, HTMLElement>;
    enter?: Attachment<HTMLElement>;
  } = $props();

  const timed = $derived(phases.map((phase) => ({ phase, ms: phaseTime(phase, now) })));
  const total = $derived(timed.reduce((sum, { ms }) => sum + ms, 0));
</script>

{#if total > 0}
  <span
    class="bar"
    class:bar--chosen={chosen !== null}
    role="img"
    aria-label={timed.map(({ phase, ms }) => `${phase.label} ${clock(ms)}`).join(', ')}
    {@attach enter}
  >
    {#each timed as { phase, ms } (phase.id)}
      <span
        bind:this={segments[phase.id]}
        class="segment"
        class:segment--live={phase.live && running}
        class:segment--on={phase.id === chosen}
        data-motion={phase.live && running ? 'progress' : undefined}
        style:--phase={phaseColor(phase.tone)}
        style:flex-grow={phaseWeight(ms, total)}
        in:appear
      ></span>
    {/each}
  </span>
{/if}

<style>
  .bar {
    display: flex;
    gap: 2px;
    height: 0.375rem;
  }
  .segment {
    flex-basis: 0;
    min-width: 3px;
    border-radius: var(--radius-pill);
    background: var(--phase);
    transform-origin: left center;
    transition:
      background-color var(--fade-color) var(--curve-out),
      flex-grow var(--spring-glide-duration) var(--spring-glide);
  }
  .bar--chosen .segment:not(.segment--on) {
    background: color-mix(in oklab, var(--phase), var(--bg-surface) 38%);
  }
  .segment--live {
    animation: breathe 1.6s ease-in-out infinite;
  }
  @keyframes breathe {
    50% {
      opacity: 0.55;
    }
  }
  :global(html.motion-reduce) .segment {
    transition-property: background-color;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .segment {
      transition-property: background-color;
    }
  }
</style>
