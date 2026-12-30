<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import type { ProgressTone } from '../../contracts';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { swapIn, swapOut } from './motion.svelte';
  import { clock, phaseShares, phaseTime, phaseTone } from './phase';
  import type { ActivityPhase } from './types';

  let {
    phases,
    now,
    running = true,
    failed = false,
    progress = undefined,
    unknown = false,
    chosen = null,
    enter = () => {}
  }: {
    phases: ActivityPhase[];
    now: number;
    running?: boolean;
    failed?: boolean;
    progress?: number;
    unknown?: boolean;
    chosen?: string | null;
    enter?: Attachment<HTMLElement>;
  } = $props();

  type Birth = { from: number; gaps: number };
  type Laid = { ids: string[]; end: number; run: number; births: Map<string, Birth> };

  const timed = $derived(phases.map((phase) => ({ phase, ms: phaseTime(phase, now) })));
  const shares = $derived(
    phaseShares(
      timed.map(({ ms }) => ms),
      progress ?? 1
    )
  );
  const share = $derived(shares.reduce((sum, one) => sum + one, 0));
  const current = $derived(phases.find((phase) => phase.live)?.id ?? phases.at(-1)?.id);
  const ends = $derived(shares.map((_, i) => shares.slice(0, i + 1).reduce((a, b) => a + b, 0)));
  const gaps = $derived(phases.length - 1);

  let last: Laid | undefined;
  const laid = $derived.by(() => {
    const ids = phases.map(({ id }) => id);
    const kept = last?.ids.every((id) => ids.includes(id)) ?? true;
    const births = new Map(kept ? last?.births : undefined);
    if (last && kept)
      for (const id of ids)
        if (!last.ids.includes(id)) births.set(id, { from: last.end, gaps: last.ids.length - 1 });
    return (last = { ids, end: share, run: (last?.run ?? 0) + (kept ? 0 : 1), births });
  });

  const toneOf = (phase: ActivityPhase): ProgressTone =>
    failed && phase.id === current ? 'error' : phaseTone(phase.tone);
</script>

{#if phases.length}
  <span
    class="bar"
    role="img"
    aria-label={timed.map(({ phase, ms }) => `${phase.label} ${clock(ms)}`).join(', ')}
  >
    <ProgressTrack value={running ? share : 1} tone={failed ? 'error' : 'neutral'}>
      {#key laid.run}
        <span class="run" in:swapIn out:swapOut>
          <span class="flow" class:flow--chosen={chosen !== null} {@attach enter}>
            {#each phases as phase, i (phase.id)}
              {@const birth = laid.births.get(phase.id)}
              <span
                class="segment"
                class:segment--born={birth}
                class:segment--live={running && phase.id === current}
                class:segment--unknown={unknown}
                class:segment--on={phase.id === chosen}
                style:--phase="var(--progress-{toneOf(phase)})"
                style:--start={i ? ends[i - 1] : 0}
                style:--end={ends[i]}
                style:--index={i}
                style:--gaps={gaps}
                style:--from={birth?.from}
                style:--from-gaps={birth?.gaps}
                ><span class="cap" data-allow-clip
                  ><span class="ink"><span class="sheen" data-allow-clip></span></span></span
                ></span
              >
            {/each}
          </span>
        </span>
      {/key}
    </ProgressTrack>
  </span>
{/if}

<style>
  .bar {
    --track-height: 0.5rem;
    --inset: 2px;
    --gap: 2px;
    display: block;
  }
  .run,
  .flow {
    position: absolute;
    inset: 0;
  }
  .flow {
    inset: var(--inset);
  }
  .segment {
    --room: calc(100% - var(--gaps) * var(--gap));
    --left: calc(var(--start) * var(--room) + var(--index) * var(--gap));
    --right: calc(var(--end) * var(--room) + var(--index) * var(--gap));
    --born: calc(var(--from) * (100% - var(--from-gaps) * var(--gap)) + var(--index) * var(--gap));
    position: absolute;
    inset: 0;
    pointer-events: none;
    transform-origin: left center;
  }
  .cap,
  .ink {
    position: absolute;
    inset: 0;
    border-radius: var(--radius-pill);
  }
  .cap {
    overflow: hidden;
    transform: translateX(calc(var(--right) - 100%));
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      opacity var(--fade-in) var(--curve-out);
  }
  .ink {
    background: var(--phase);
    transform: translateX(calc(var(--left) - var(--right) + 100%));
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      background-color var(--fade-color) var(--curve-out);
  }
  @starting-style {
    .segment--born .cap {
      opacity: 0;
      transform: translateX(calc(var(--born) - 100%));
    }
    .segment--born .ink {
      transform: translateX(100%);
    }
  }
  .flow--chosen .segment:not(.segment--on) .ink {
    background: color-mix(in oklab, var(--phase), var(--bg-surface) 38%);
  }
  .sheen {
    position: absolute;
    inset: 0 auto 0 0;
    width: calc((var(--end) - var(--start)) * (100% - var(--gaps) * var(--gap)));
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
