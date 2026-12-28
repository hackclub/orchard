<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import type { ProgressTone } from '../../contracts';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { motionLevel, springTiming } from '../../motion/index';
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

  type Span = { left: number; width: number };

  const FLOW = 'flow';

  const timed = $derived(phases.map((phase) => ({ phase, ms: phaseTime(phase, now) })));
  const shares = $derived(
    phaseShares(
      timed.map(({ ms }) => ms),
      progress ?? 1
    )
  );
  const share = $derived(shares.reduce((sum, one) => sum + one, 0));
  const current = $derived(phases.find((phase) => phase.live)?.id ?? phases.at(-1)?.id);
  const layout = $derived(
    `${share} ${timed.map(({ phase, ms }) => `${phase.id}:${ms}`).join(' ')}`
  );

  const toneOf = (phase: ActivityPhase): ProgressTone =>
    failed && phase.id === current ? 'error' : phaseTone(phase.tone);

  let segments = $state<Record<string, HTMLElement>>({});
  let flow = $state<HTMLElement>();
  let before: Map<string, Span> | undefined;

  function spans() {
    const origin = flow?.getBoundingClientRect().left ?? 0;
    return new Map(
      phases.flatMap(({ id }): [string, Span][] => {
        const box = segments[id]?.getBoundingClientRect();
        return box ? [[id, { left: box.left - origin, width: box.width }]] : [];
      })
    );
  }

  $effect.pre(() => {
    void layout;
    before = flow && motionLevel() !== 'off' ? spans() : undefined;
  });

  $effect(() => {
    void layout;
    const from = before;
    before = undefined;
    if (!from || !flow) return;
    const full = motionLevel() === 'full';
    for (const { id } of phases) {
      const el = segments[id];
      if (!el) continue;
      const old = from.get(id);
      for (const running of el.getAnimations()) if (running.id === FLOW) running.cancel();
      if (!full) {
        if (!old) el.animate({ opacity: [0, 1] }, springTiming('glide'));
        continue;
      }
      const start = old ?? { left: el.offsetLeft + el.offsetWidth, width: 0 };
      const shift = start.left - el.offsetLeft;
      const scale = start.width / Math.max(1, el.offsetWidth);
      if (Math.abs(shift) < 0.5 && Math.abs(scale - 1) < 0.01) continue;
      el.animate(
        { transform: [`translateX(${shift}px) scaleX(${scale})`, 'none'] },
        springTiming('glide', { distance: Math.abs(shift) })
      ).id = FLOW;
    }
  });
</script>

{#if phases.length}
  <span
    class="bar"
    role="img"
    aria-label={timed.map(({ phase, ms }) => `${phase.label} ${clock(ms)}`).join(', ')}
  >
    <ProgressTrack value={running ? share : 1} tone={failed ? 'error' : 'neutral'}>
      <span
        class="flow"
        class:flow--chosen={chosen !== null}
        style:width="{share * 100}%"
        bind:this={flow}
        {@attach enter}
      >
        {#each phases as phase, i (phase.id)}
          <span
            bind:this={segments[phase.id]}
            class="segment"
            class:segment--live={running && phase.id === current}
            class:segment--unknown={unknown}
            class:segment--on={phase.id === chosen}
            style:--phase="var(--progress-{toneOf(phase)})"
            style:flex-grow={shares[i] / share}><span class="sheen" data-allow-clip></span></span
          >
        {/each}
      </span>
    </ProgressTrack>
  </span>
{/if}

<style>
  .bar {
    display: block;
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
