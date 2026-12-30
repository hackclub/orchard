<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import type { ProgressTone } from '../../contracts';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { swapIn, swapOut } from './motion.svelte';
  import { motionLevel, springTiming } from '../../motion/index';
  import { PHASE_BAR, clock, phaseShares, phaseTime, phaseTone } from './phase';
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

  type Span = { left: number; right: number };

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
  const ends = $derived(shares.map((_, i) => shares.slice(0, i + 1).reduce((a, b) => a + b, 0)));
  const gaps = $derived(phases.length - 1);

  const layout = $derived(`${ends.join(' ')} ${phases.map(({ id }) => id).join(' ')}`);

  let flow = $state<HTMLElement>();
  let known: string[] = [];
  const run = $derived.by(() => {
    const ids = phases.map(({ id }) => id);
    const kept = known.every((id) => ids.includes(id));
    known = ids;
    return kept ? runs : ++runs;
  });
  let runs = 0;
  let before: { flow: HTMLElement; ids: string[]; spans: Span[] } | undefined;
  let laid: string[] = [];

  function spans(el: HTMLElement): Span[] {
    const box = el.getBoundingClientRect();
    const scale = box.width / el.offsetWidth || 1;
    return [...el.querySelectorAll('.cap')].map((cap) => ({
      left: (cap.firstElementChild!.getBoundingClientRect().left - box.left) / scale,
      right: (cap.getBoundingClientRect().right - box.left) / scale
    }));
  }

  const place = ({ left, right }: Span, width: number) => [
    `translateX(${(right - width).toFixed(2)}px)`,
    `translateX(${(left - right + width).toFixed(2)}px)`
  ];

  $effect.pre(() => {
    void layout;
    before =
      flow && laid.length && motionLevel() !== 'off'
        ? { flow, ids: laid, spans: spans(flow) }
        : undefined;
  });

  $effect(() => {
    void layout;
    const from = before;
    before = undefined;
    laid = phases.map(({ id }) => id);
    if (!flow || from?.flow !== flow) return;
    const full = motionLevel() === 'full';
    const width = flow.offsetWidth;
    const caps = [...flow.querySelectorAll<HTMLElement>('.cap')];
    for (const cap of caps)
      for (const el of [cap, cap.firstElementChild!])
        for (const old of el.getAnimations()) if (old.id === FLOW) old.cancel();
    const to = spans(flow);
    const old = laid.map((id) => from.spans[from.ids.indexOf(id)]);
    if (full && old.every((span, i) => span && far(span, to[i]) < 0.5)) return;
    let end = 0;
    caps.forEach((cap, i) => {
      if (!full) {
        if (!old[i]) cap.animate({ opacity: [0, 1] }, springTiming('glide'));
        return;
      }
      const born = end + (i ? PHASE_BAR.gap : 0);
      const start = old[i] ?? { left: born, right: born };
      end = start.right;
      const [a, b] = [place(start, width), place(to[i], width)];
      [cap, cap.firstElementChild!].forEach((el, k) => {
        el.animate({ transform: [a[k], b[k]] }, springTiming('glide')).id = FLOW;
      });
    });
  });

  const far = (a: Span, b: Span) =>
    Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right));

  const toneOf = (phase: ActivityPhase): ProgressTone =>
    failed && phase.id === current ? 'error' : phaseTone(phase.tone);
</script>

{#if phases.length}
  <span
    class="bar"
    style:--track-height="{PHASE_BAR.height}px"
    style:--inset="{PHASE_BAR.inset}px"
    style:--gap="{PHASE_BAR.gap}px"
    role="img"
    aria-label={timed.map(({ phase, ms }) => `${phase.label} ${clock(ms)}`).join(', ')}
  >
    <ProgressTrack value={running ? share : 1} tone={failed ? 'error' : 'neutral'}>
      {#key run}
        <span class="run" in:swapIn out:swapOut>
          <span class="flow" class:flow--chosen={chosen !== null} bind:this={flow} {@attach enter}>
            {#each phases as phase, i (phase.id)}
              <span
                class="segment"
                class:segment--live={running && phase.id === current}
                class:segment--unknown={unknown}
                class:segment--on={phase.id === chosen}
                style:--phase="var(--progress-{toneOf(phase)})"
                style:--start={i ? ends[i - 1] : 0}
                style:--end={ends[i]}
                style:--index={i}
                style:--gaps={gaps}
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
    position: absolute;
    inset: 0;
    pointer-events: none;
    transform-origin: var(--left) center;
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
  }
  .ink {
    background: var(--phase);
    transform: translateX(calc(var(--left) - var(--right) + 100%));
    transition: background-color var(--fade-color) var(--curve-out);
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
