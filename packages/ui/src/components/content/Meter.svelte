<script lang="ts">
  import { untrack } from 'svelte';
  import { motionLevel } from '../../motion';
  import { EASE, FADE, tempo } from '../../tokens/springs';
  import { fade } from './flow';
  import type { MeterProps } from './meter';

  let {
    value = null,
    shape = 'bar',
    size = 'md',
    tone = 'neutral',
    color = undefined,
    working = false,
    settle = false,
    diameter = 16,
    thickness = 2.25,
    missing = false
  }: MeterProps = $props();

  const GAP = 2;
  const CAP = 0.7;

  const ratio = $derived(value == null ? null : Math.min(1, Math.max(0, value || 0)));

  const radius = $derived((diameter - thickness) / 2);
  const around = $derived(2 * Math.PI * radius);
  const gap = $derived(((thickness + GAP * CAP) / around) * 100);
  const drawn = $derived((ratio ?? 0) * 100);
  const left = $derived(drawn > 0 ? Math.max(0, 100 - drawn - gap * 2) : 100);

  let flash = $state<HTMLElement | SVGElement>();
  let was = untrack(() => ratio);

  $effect(() => {
    const now = ratio;
    const before = was;
    was = now;
    if (!settle || now !== 1 || before === 1) return;
    if (motionLevel() === 'off') return;
    untrack(() =>
      flash?.animate(
        { opacity: [0, 0.65, 0] },
        { duration: FADE.long * 1.8 * tempo(), easing: EASE.out }
      )
    );
  });
</script>

{#if shape === 'ring'}
  <svg
    class="meter meter--ring meter--{tone}"
    style:--meter-tone={color}
    viewBox="0 0 {diameter} {diameter}"
    width={diameter}
    height={diameter}
    stroke-width={thickness}
    aria-hidden="true"
  >
    {#if ratio === null && !missing}
      <circle class="ring-rest" cx={diameter / 2} cy={diameter / 2} r={radius} />
      <circle
        class="arc arc--turning"
        data-motion="progress"
        cx={diameter / 2}
        cy={diameter / 2}
        r={radius}
        pathLength="100"
        stroke-dasharray="30 100"
      />
    {:else}
      <circle
        class="ring-rest track"
        class:track--missing={missing}
        class:ring-rest--none={left === 0}
        cx={diameter / 2}
        cy={diameter / 2}
        r={radius}
        pathLength={missing ? undefined : 100}
        style:stroke-dasharray={missing ? undefined : `${left} 100`}
        style:stroke-dashoffset={missing || drawn === 0 ? undefined : -(drawn + gap)}
      />
      <circle
        class="arc"
        class:arc--none={drawn === 0}
        cx={diameter / 2}
        cy={diameter / 2}
        r={radius}
        pathLength="100"
        stroke-dasharray="100"
        style:stroke-dashoffset={100 - drawn}
      />
      <circle class="ring-flash" cx={diameter / 2} cy={diameter / 2} r={radius} bind:this={flash} />
    {/if}
  </svg>
{:else}
  <span
    class="meter meter--bar meter--{size} meter--{tone}"
    style:--meter-tone={color}
    aria-hidden="true"
  >
    <span
      class="rest"
      class:rest--missing={missing && ratio === null}
      style:--ratio={ratio ?? 0}
      style:--gap="{ratio ? GAP : 0}px"
      data-meter="track"
    ></span>
    {#if ratio === null && !missing}
      <span class="sweep" data-motion="progress" data-meter="sweep" in:fade out:fade></span>
    {:else if ratio !== null}
      <span class="fill" style:--ratio={ratio} data-meter="fill" in:fade out:fade>
        {#if working}<span class="sheen" data-meter="sheen" out:fade></span>{/if}
      </span>
      <span class="flash" bind:this={flash}></span>
    {/if}
  </span>
{/if}

<style>
  .meter {
    --meter-tone: var(--meter-fill);
    forced-color-adjust: none;
  }
  .meter--accent {
    --meter-tone: var(--accent);
  }
  .meter--success {
    --meter-tone: var(--status-success-solid);
  }
  .meter--warning {
    --meter-tone: var(--status-warning-solid);
  }
  .meter--error {
    --meter-tone: var(--status-error-solid);
  }

  .meter--bar {
    position: relative;
    display: block;
    width: 100%;
    height: var(--meter-height);
    overflow: hidden;
    border-radius: var(--radius-pill);
    isolation: isolate;
  }
  .meter--sm {
    height: var(--meter-height-sm);
  }
  .meter--lg {
    height: var(--meter-height-lg);
  }
  .rest {
    position: absolute;
    inset: 0;
    background: var(--meter-track);
    clip-path: inset(0 0 0 calc(var(--ratio) * (100% + var(--gap)) + var(--gap)) round 999px);
    transition: clip-path calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .rest--missing {
    background: repeating-linear-gradient(90deg, var(--meter-track) 0 4px, transparent 4px 8px);
  }
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -100%;
    width: 200%;
    overflow: hidden;
    border-radius: inherit;
    background: var(--meter-tone);
    transform: translateX(calc((var(--ratio) - 1) * 50%));
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      background-color var(--fade-color) var(--curve-out);
  }
  .sheen {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 24%;
    background: linear-gradient(90deg, transparent, var(--meter-sheen), transparent);
    animation: sheen 2.2s linear infinite;
  }
  .flash {
    position: absolute;
    inset: 0;
    background: var(--meter-flash);
    opacity: 0;
  }
  .sweep {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 36%;
    border-radius: inherit;
    background: var(--meter-tone);
    animation: sweep 1.15s cubic-bezier(0.45, 0, 0.55, 1) infinite alternate;
  }

  .meter--ring {
    display: block;
    flex-shrink: 0;
    transform: rotate(-90deg);
  }
  .ring-rest,
  .arc,
  .ring-flash {
    fill: none;
    stroke-linecap: round;
  }
  .ring-rest {
    stroke: var(--meter-track);
    transition:
      opacity var(--fade-in) var(--curve-out),
      stroke-dasharray calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      stroke-dashoffset calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
  }
  .ring-rest--none {
    opacity: 0;
  }
  .track--missing {
    stroke: var(--border-strong);
    stroke-linecap: butt;
    stroke-dasharray: 2 4;
  }
  .arc {
    stroke: var(--meter-tone);
    transition:
      stroke var(--fade-color) var(--curve-out),
      opacity var(--fade-in) var(--curve-out),
      stroke-dashoffset calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
  }
  .arc--none {
    opacity: 0;
  }
  .arc--turning {
    transform-origin: center;
    animation: turn 0.95s linear infinite;
  }
  .ring-flash {
    stroke: var(--meter-flash);
    opacity: 0;
  }

  @keyframes sheen {
    from {
      transform: translateX(0);
      opacity: 0;
    }
    15% {
      opacity: 1;
    }
    85% {
      opacity: 1;
    }
    to {
      opacity: 0;
      transform: translateX(108%);
    }
  }
  @keyframes sweep {
    from {
      transform: translateX(0);
    }
    to {
      transform: translateX(177.78%);
    }
  }
  @keyframes pulse {
    from {
      opacity: 0.4;
    }
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }

  :global(html.motion-reduce) .sheen {
    display: none;
  }
  :global(html.motion-reduce) :is(.rest, .fill, .ring-rest, .arc) {
    transition-property: stroke, opacity, background-color;
  }
  :global(html.motion-reduce) .sweep {
    width: 100%;
    animation-name: pulse;
  }
  @media (forced-colors: active) {
    .meter--bar {
      box-shadow: inset 0 0 0 1px var(--meter-fill);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .sheen {
      display: none;
    }
    :global(html:not(.motion-full)) :is(.rest, .fill, .ring-rest, .arc) {
      transition-property: stroke, opacity, background-color;
    }
    :global(html:not(.motion-full)) .sweep {
      width: 100%;
      animation-name: pulse;
    }
  }
</style>
