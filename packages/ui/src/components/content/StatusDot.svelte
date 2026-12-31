<script lang="ts">
  import type { DotStep, StatusDotProps } from '../../contracts';
  import { tip } from '../overlays/tip.svelte';

  let {
    meta,
    size = 8,
    tone = undefined,
    steps = undefined,
    orbit = undefined,
    label = undefined,
    tooltip = undefined,
    class: className = ''
  }: StatusDotProps = $props();

  const R = 10;
  const C = 2 * Math.PI * R;
  const SPAN = 270;
  const GAP = 26;
  const CAP = 1.4;

  const live = $derived(!!meta.pulse || !!steps?.length);
  let settling = $state(false);
  let lastMode = $state<'gauge' | 'spin'>('spin');
  let lastSteps = $state.raw<DotStep[]>([]);
  let gauge = $state<SVGSVGElement>();
  let wasLive = false;

  const mode = $derived(steps?.length ? 'gauge' : live ? 'spin' : lastMode);

  $effect.pre(() => {
    if (!live) return;
    lastMode = mode;
    if (steps?.length) lastSteps = steps;
  });

  $effect.pre(() => {
    const landed = wasLive && !live;
    wasLive = live;
    settling = landed;
  });

  $effect(() => {
    if (!settling || !gauge) return;
    let stale = false;
    Promise.allSettled(gauge.getAnimations().map(({ finished }) => finished)).then(() => {
      if (stale) return;
      settling = false;
      lastSteps = [];
    });
    return () => {
      stale = true;
    };
  });

  const ring = $derived(live || settling);
  const kind = $derived(tone ?? meta.kind);

  const arcs = $derived.by(() => {
    const list = steps?.length ? steps : lastSteps;
    const n = list.length;
    if (!n) return [];
    const each = (SPAN - GAP * (n - 1)) / n;
    return list.map((state, i) => {
      const start = 135 + i * (each + GAP) + (CAP / C) * 360;
      const len = Math.max(0.6, (each / 360) * C - CAP * 2);
      return { state, start, len, i };
    });
  });
</script>

<span
  class="dot dot--{kind} {className}"
  class:dot--live={live}
  class:dot--fixed={!!orbit}
  class:dot--settle={settling}
  style:--dot-size="{size}px"
  style:--ring-size={orbit ? `${orbit}px` : undefined}
  data-motion={live ? 'progress' : undefined}
  {@attach tip(() => tooltip)}
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
>
  <span class="core"></span>
  {#if ring}
    <svg bind:this={gauge} class="gauge" viewBox="0 0 24 24" aria-hidden="true">
      <g class="spin-layer" class:layer--off={mode !== 'spin'}>
        <circle class="track" cx="12" cy="12" r={R} />
        <g class="orbit">
          <circle class="arc" cx="12" cy="12" r={R} stroke-dasharray="{C * 0.22} {C}" />
        </g>
      </g>
      <g class="gauge-layer" class:layer--off={mode !== 'gauge'}>
        {#each arcs as a (a.i)}
          <circle
            class="seg seg--{a.state}"
            cx="12"
            cy="12"
            r={R}
            transform="rotate({a.start} 12 12)"
            stroke-dasharray="{a.len} {C}"
            style:--len={a.len}
            style:--i={a.i}
          />
        {/each}
      </g>
    </svg>
  {/if}
</span>

<style>
  .dot {
    --dot-color: var(--status-neutral-solid);
    position: relative;
    display: inline-grid;
    flex-shrink: 0;
    place-items: center;
    isolation: isolate;
    --dot-box: calc(var(--dot-size) * 1.5);
    width: var(--dot-box);
    height: var(--dot-box);
  }
  .dot:not([title]) {
    pointer-events: none;
  }
  .dot::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: calc(var(--space-1) / -2);
    border-radius: 50%;
    background: var(--dot-ground, transparent);
  }
  .dot--fixed {
    --dot-box: var(--dot-size);
  }
  .dot--success {
    --dot-color: var(--status-success-solid);
  }
  .dot--warning {
    --dot-color: var(--status-warning-solid);
  }
  .dot--error {
    --dot-color: var(--status-error-solid);
  }
  .dot--info {
    --dot-color: var(--status-info-solid);
  }
  .dot--progress {
    --dot-color: var(--status-progress-solid);
  }
  .dot--deploy {
    --dot-color: var(--status-deploy-solid);
  }
  .core {
    width: var(--dot-size);
    height: var(--dot-size);
    border-radius: 50%;
    background: var(--dot-color);
    transition: background-color var(--fade-long) var(--curve-out);
  }
  .dot--live:not(.dot--fixed) .core {
    transform: scale(0.5);
  }
  @starting-style {
    .gauge {
      opacity: 0;
    }
  }
  .gauge {
    position: absolute;
    top: 50%;
    left: 50%;
    width: var(--ring-size, var(--dot-box));
    height: var(--ring-size, var(--dot-box));
    overflow: visible;
    pointer-events: none;
    translate: -50% -50%;
    transition: opacity var(--fade-long) var(--curve-out);
  }
  .dot--settle .gauge {
    opacity: 0;
  }
  .spin-layer,
  .gauge-layer {
    transform-origin: 12px 12px;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .layer--off {
    opacity: 0;
  }
  .track,
  .arc,
  .seg {
    fill: none;
    stroke-width: var(--ring-stroke, 2.8);
    stroke-linecap: round;
  }
  .track {
    stroke: color-mix(in oklab, var(--neutral-8) 28%, transparent);
  }
  .arc {
    stroke: var(--dot-color);
  }
  .arc,
  .seg {
    transition: stroke var(--fade-color) var(--curve-out);
  }
  .orbit {
    transform-origin: 12px 12px;
    animation: orbit 0.95s linear infinite;
  }
  .seg {
    stroke-dashoffset: 0;
    animation: seg-in var(--spring-glide-duration) var(--spring-glide) both;
    animation-delay: calc(var(--i) * 30ms);
  }
  .seg--done {
    stroke: color-mix(in oklab, var(--neutral-9) 70%, transparent);
  }
  .seg--pending {
    stroke: color-mix(in oklab, var(--neutral-8) 30%, transparent);
  }
  .seg--failed {
    stroke: var(--status-error-solid);
  }
  .seg--active {
    stroke: var(--dot-color);
    animation:
      seg-in var(--spring-glide-duration) var(--spring-glide) both,
      seg-pulse 1.2s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * 30ms), 0ms;
  }
  @keyframes orbit {
    to {
      transform: rotate(1turn);
    }
  }
  @keyframes seg-in {
    from {
      stroke-dashoffset: calc(var(--len) * 1px);
    }
  }
  @keyframes seg-pulse {
    to {
      opacity: 0.45;
    }
  }
  :global(:where(html.motion-reduce)) .orbit,
  :global(:where(html.motion-reduce)) .seg {
    animation-name: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full))) .orbit,
    :global(:where(html:not(.motion-full))) .seg {
      animation: none;
    }
  }
</style>
