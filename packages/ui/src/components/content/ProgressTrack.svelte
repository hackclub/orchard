<script lang="ts">
  import { untrack } from 'svelte';
  import type { ProgressTrackProps } from '../../contracts';
  import { motionLevel, springTiming } from '../../motion';
  import { EASE, FADE, tempo } from '../../tokens/springs';
  import { fade } from './flow';

  let {
    value = null,
    tone = 'neutral',
    shape = 'bar',
    working = false,
    marker = undefined,
    size = 16,
    thickness = 2.25,
    children = undefined,
    class: className = ''
  }: ProgressTrackProps = $props();

  const clamp = (n: number) => (Number.isNaN(n) ? 0 : Math.min(1, Math.max(0, n)));
  const ratio = $derived(value == null ? null : clamp(value));
  const radius = $derived((size - thickness) / 2);
  const marked = $derived(marker === undefined ? null : clamp(marker));

  let flash = $state<HTMLElement>();
  let last = untrack(() => ratio);

  $effect(() => {
    const next = ratio;
    const before = last;
    last = next;
    if (next !== 1 || before === 1 || before === null || tone === 'error' || !flash) return;
    if (motionLevel() === 'off') return;
    flash.animate(
      { opacity: [0, 0.7, 0] },
      {
        duration: FADE.long * tempo(),
        delay: Number(springTiming('glide').duration),
        easing: EASE.out
      }
    );
  });
</script>

{#if shape === 'ring'}
  <svg
    class="dial {className}"
    class:dial--turning={ratio === null}
    class:dial--neutral={tone === 'neutral'}
    style:--tone="var(--progress-{tone})"
    width={size}
    height={size}
    viewBox="0 0 {size} {size}"
    aria-hidden="true"
    data-motion={ratio === null ? 'progress' : undefined}
  >
    <circle class="groove" cx={size / 2} cy={size / 2} r={radius} stroke-width={thickness} />
    <circle
      class="arc"
      class:arc--none={ratio === 0}
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke-width={thickness}
      pathLength="100"
      style:stroke-dashoffset={100 - (ratio ?? 0.28) * 100}
    />
  </svg>
{:else}
  <span
    class="track {className}"
    class:track--working={working && ratio !== 1}
    class:track--neutral={tone === 'neutral'}
    style:--tone="var(--progress-{tone})"
    aria-hidden="true"
  >
    <span class="well">
      {#if children}
        {@render children()}
      {:else if ratio === null}
        <span class="slide" data-motion="progress" in:fade out:fade></span>
      {:else}
        <span class="fill" class:fill--none={ratio === 0} style:--ratio={ratio} in:fade out:fade
          >{#if working && ratio !== 1}<span class="sheen" data-allow-clip in:fade out:fade
            ></span>{/if}</span
        >
      {/if}
      <span class="flash" bind:this={flash}></span>
    </span>
    {#if marked !== null}<span class="mark" style:left="{marked * 100}%"></span>{/if}
  </span>
{/if}

<style>
  .track--neutral,
  .dial--neutral {
    --progress-neutral: var(--neutral-8);
  }
  :global(
      :is(
        [data-material='thin'],
        [data-material='regular'],
        [data-material='chrome'],
        .island,
        .art--media .bar
      )
    )
    :is(.track--neutral, .dial--neutral) {
    --progress-neutral: inherit;
  }
  @media (forced-colors: active) {
    .track--neutral,
    .dial--neutral {
      --progress-neutral: inherit;
    }
  }
  .track {
    --sheen: white;
    --progress-track: color-mix(in oklab, var(--bg-active) 90%, var(--bg-hover));
    position: relative;
    display: block;
    height: var(--track-height, var(--progress-height));
    forced-color-adjust: none;
  }
  .track--neutral {
    --sheen: var(--progress-ground, var(--bg-app));
  }
  .well {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: var(--radius-pill);
    background: var(--progress-well, var(--progress-track));
    isolation: isolate;
  }
  @media (forced-colors: active) {
    .well {
      border: 1px solid CanvasText;
    }
  }
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -100%;
    width: 200%;
    contain: paint;
    border-radius: inherit;
    background: var(--tone);
    transform: translateX(
      max(calc((var(--ratio) - 1) * 50%), calc(var(--track-height, var(--progress-height)) - 50%))
    );
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      background-color var(--fade-color) var(--curve-out);
  }
  .fill--none {
    transform: translateX(-50%);
  }
  .sheen {
    position: absolute;
    inset: 0 0 0 50%;
    background: linear-gradient(
      90deg,
      transparent,
      color-mix(in oklab, var(--sheen) 55%, transparent),
      transparent
    );
    background-size: 40% 100%;
    background-repeat: no-repeat;
    opacity: 0;
    transform: translateX(-40%);
  }
  .track--working .sheen {
    opacity: 1;
    animation: sheen 2s cubic-bezier(0.4, 0, 0.3, 1) infinite;
  }
  .slide {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 36%;
    border-radius: inherit;
    background: var(--tone);
    animation: slide 1.1s cubic-bezier(0.45, 0, 0.55, 1) infinite alternate;
  }
  .flash {
    position: absolute;
    inset: 0;
    background: var(--sheen);
    opacity: 0;
    pointer-events: none;
  }
  .mark {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    margin-left: -1px;
    border-radius: var(--radius-pill);
    background: var(--progress-mark);
  }
  .dial {
    --progress-track: color-mix(in oklab, var(--bg-active) 90%, var(--bg-hover));
    display: block;
    flex-shrink: 0;
    forced-color-adjust: none;
    transform: rotate(-90deg);
  }
  .dial circle {
    fill: none;
  }
  .groove {
    stroke: var(--progress-well, var(--progress-track));
  }
  .arc {
    stroke: var(--tone);
    stroke-dasharray: 100 100;
    stroke-linecap: round;
    transition:
      stroke var(--fade-color) var(--curve-out),
      opacity var(--fade-in) var(--curve-out),
      stroke-dashoffset calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
  }
  .arc--none {
    opacity: 0;
  }
  .dial--turning {
    animation: turn 0.9s linear infinite;
  }
  @keyframes sheen {
    to {
      transform: translateX(100%);
    }
  }
  @keyframes slide {
    to {
      transform: translateX(178%);
    }
  }
  @keyframes turn {
    from {
      transform: rotate(-90deg);
    }
    to {
      transform: rotate(270deg);
    }
  }
  @keyframes pulse {
    from {
      opacity: 0.35;
    }
  }
  :global(html.motion-reduce) .fill {
    transition-property: background-color;
  }
  :global(html.motion-reduce) .arc {
    transition-property: stroke, opacity;
  }
  :global(html.motion-reduce) .track--working .sheen {
    opacity: 0;
    animation: none;
  }
  :global(html.motion-reduce) .slide {
    width: 100%;
    animation: pulse 1s ease-in-out infinite alternate;
  }
  :global(html.motion-reduce) .dial--turning {
    animation: none;
  }
  :global(html.motion-reduce) .dial--turning .arc {
    animation: pulse 1s ease-in-out infinite alternate;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .fill {
      transition-property: background-color;
    }
    :global(html:not(.motion-full)) .arc {
      transition-property: stroke, opacity;
    }
    :global(html:not(.motion-full)) .track--working .sheen {
      opacity: 0;
      animation: none;
    }
    :global(html:not(.motion-full)) .slide {
      width: 100%;
      animation: pulse 1s ease-in-out infinite alternate;
    }
    :global(html:not(.motion-full)) .dial--turning {
      animation: none;
    }
    :global(html:not(.motion-full)) .dial--turning .arc {
      animation: pulse 1s ease-in-out infinite alternate;
    }
  }
</style>
