<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Meter from '../content/Meter.svelte';
  import { clock, phaseColor, phaseTime, phaseWeight } from './phase';
  import { glideSegments } from './motion.svelte';
  import type { ActivityPhase } from './types';

  let {
    phases,
    now,
    running = true,
    unknown = false,
    chosen = null,
    enter = () => {}
  }: {
    phases: ActivityPhase[];
    now: number;
    running?: boolean;
    unknown?: boolean;
    chosen?: string | null;
    enter?: Attachment<HTMLElement>;
  } = $props();

  type Span = { left: number; width: number };

  const FLOW = 'flow';

  const timed = $derived(phases.map((phase) => ({ phase, ms: phaseTime(phase, now) })));
  const total = $derived(timed.reduce((sum, { ms }) => sum + ms, 0));

  let bar = $state<HTMLElement>();
  const glide = glideSegments();

  $effect.pre(() => {
    void timed;
    untrack(() => glide.before(bar));
  });
  $effect(() => {
    void timed;
    untrack(() => glide.after(bar));
  });
</script>

{#if phases.length}
  <span
    bind:this={bar}
    class="bar"
    role="img"
    aria-label={timed.map(({ phase, ms }) => `${phase.label} ${clock(ms)}`).join(', ')}
  >
    {#each timed as { phase, ms } (phase.id)}
      {@const live = !!phase.live && running}
      <span
        bind:this={segments[phase.id]}
        class="segment"
        class:segment--on={phase.id === chosen}
        data-phase={phase.id}
        style:--phase={phaseColor(phase.tone)}
        style:flex-grow={phaseWeight(ms, total)}
      >
        <Meter value={live && unknown ? null : 1} color="var(--segment)" working={live} />
      </span>
    {/each}
  </span>
{/if}

<style>
  .bar {
    display: flex;
    gap: 2px;
    height: var(--meter-height);
  }
  .segment {
    --segment: var(--phase);
    flex-basis: 0;
    min-width: 3px;
    transform-origin: left center;
  }
  .bar--chosen .segment:not(.segment--on) {
    --segment: color-mix(in oklab, var(--phase), var(--bg-surface) 38%);
  }
  .flow {
    position: absolute;
    inset: 0 auto 0 0;
    display: flex;
    gap: 2px;
  }
  .segment {
    position: relative;
    flex-basis: 0;
    min-width: var(--progress-height);
    contain: paint;
    border-radius: var(--radius-pill);
    background: var(--phase);
    transform-origin: left center;
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .flow--chosen .segment:not(.segment--on) {
    background: color-mix(in oklab, var(--phase), var(--bg-surface) 38%);
  }
  .sheen {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.5), transparent) no-repeat;
    background-size: 45% 100%;
    opacity: 0;
    transform: translateX(-45%);
  }
  .segment--live .sheen {
    opacity: 1;
    animation: flow 1.8s cubic-bezier(0.4, 0, 0.3, 1) infinite;
  }
  .segment--live.segment--unknown .sheen {
    background-image: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.75), transparent);
    background-size: 70% 100%;
    animation-duration: 1.2s;
  }
  @keyframes flow {
    to {
      transform: translateX(100%);
    }
  }
  :global(html.motion-reduce) .segment--live .sheen {
    opacity: 0;
    animation: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .segment--live .sheen {
      opacity: 0;
      animation: none;
    }
  }
</style>
