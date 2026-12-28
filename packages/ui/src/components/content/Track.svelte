<script lang="ts">
  import type { ProgressTone, Size } from '../../contracts';
  import { fade } from './flow';
  import { PROGRESS_COLOR, placeParts, settles, shareOf, type TrackPart } from './share.svelte';

  let {
    value = null,
    parts = undefined,
    size = 'md',
    tone = 'neutral',
    color = undefined,
    working = false,
    unknown = false,
    marker = undefined
  }: {
    value?: number | null;
    parts?: readonly TrackPart[];
    size?: Size;
    tone?: ProgressTone;
    color?: string;
    working?: boolean;
    unknown?: boolean;
    marker?: number;
  } = $props();

  const fill = $derived(color ?? PROGRESS_COLOR[tone]);
  const share = $derived(
    parts
      ? Math.min(
          1,
          parts.reduce((sum, part) => sum + part.share, 0)
        )
      : value === null
        ? null
        : shareOf(value)
  );
  const shown = $derived(
    placeParts(
      parts ??
        (share === null ? [] : [{ id: 'fill', share, color: fill, working: working && share < 1 }])
    )
  );
</script>

<span
  class="track track--{size}"
  class:track--unknown={unknown}
  style:--gaps={Math.max(0, shown.length - 1)}
>
  <span class="lane" data-allow-clip>
    {#each shown as part, i (part.id)}
      <span
        class="part"
        data-part={part.id}
        style:--from={part.from}
        style:--i={i}
        in:fade
        out:fade
      >
        <span class="fill" style:--share={part.share} style:--fill={part.color ?? fill}>
          {#if part.working && !unknown}<span class="sheen"></span>{/if}
        </span>
      </span>
    {/each}
    {#if share === null}
      <span class="slider" style:--fill={fill} data-motion="progress" in:fade out:fade></span>
    {:else if unknown}
      <span class="shimmer" data-motion="progress" in:fade out:fade></span>
    {/if}
    <span class="settle" {@attach settles(() => share)}></span>
  </span>
  {#if marker !== undefined}
    <span class="marker" style:--at={shareOf(marker)}></span>
  {/if}
</span>

<style>
  .track {
    --bar: var(--progress-height);
    --gap: 2px;
    --room: calc(100% - var(--gaps) * var(--gap));
    position: relative;
    display: block;
    width: 100%;
    min-width: 0;
    height: var(--bar);
    forced-color-adjust: none;
  }
  .track--sm {
    --bar: calc(var(--progress-height) - 2px);
  }
  .track--lg {
    --bar: calc(var(--progress-height) + 2px);
  }
  .lane {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: var(--radius-pill);
    background: var(--progress-track);
    box-shadow: inset 0 0 0 1px var(--progress-edge);
    isolation: isolate;
  }
  .part {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: inherit;
    transform: translateX(calc(var(--room) * var(--from) + var(--i) * var(--gap)));
    transition: transform calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -100%;
    width: 200%;
    overflow: hidden;
    border-radius: inherit;
    background: var(--fill);
    transform: translateX(calc(((100% - var(--gaps) * var(--gap) * 2) * var(--share) - 100%) / 2));
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      background-color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out);
  }
  .track--unknown .fill {
    opacity: 0.4;
  }
  .sheen {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 25%;
    background: linear-gradient(90deg, transparent, var(--progress-sheen), transparent);
    animation: sheen 2.2s ease-in-out infinite;
  }
  .slider {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 40%;
    border-radius: inherit;
    background: var(--fill);
    animation: slide 1.1s ease-in-out infinite alternate;
  }
  .shimmer {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, transparent 20%, var(--progress-sheen), transparent 80%);
    animation: shimmer 1.6s ease-in-out infinite;
  }
  .settle {
    position: absolute;
    inset: 0;
    background: white;
    opacity: 0;
    pointer-events: none;
  }
  .marker {
    position: absolute;
    top: -3px;
    bottom: -3px;
    left: calc(var(--at) * 100% - 1px);
    width: 2px;
    border-radius: var(--radius-pill);
    background: var(--text-muted);
  }
  @keyframes sheen {
    from {
      transform: translateX(calc(var(--share) * -200%));
    }
    60%,
    to {
      transform: translateX(100%);
    }
  }
  @keyframes slide {
    from {
      transform: translateX(0);
    }
    to {
      transform: translateX(150%);
    }
  }
  @keyframes shimmer {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(100%);
    }
  }
  @keyframes pulse {
    from {
      opacity: 0.35;
    }
    to {
      opacity: 1;
    }
  }
  :global(html:is(.motion-reduce, .motion-off)) .part {
    transition-property: none;
  }
  :global(html:is(.motion-reduce, .motion-off)) .fill {
    transition-property: background-color, opacity;
  }
  :global(html:is(.motion-reduce, .motion-off)) .sheen {
    display: none;
  }
  :global(html:is(.motion-reduce, .motion-off)) :is(.slider, .shimmer) {
    width: 100%;
    animation-name: pulse;
    animation-direction: alternate;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .part {
      transition-property: none;
    }
    :global(html:not(.motion-full)) .fill {
      transition-property: background-color, opacity;
    }
    :global(html:not(.motion-full)) .sheen {
      display: none;
    }
    :global(html:not(.motion-full)) :is(.slider, .shimmer) {
      width: 100%;
      animation-name: pulse;
      animation-duration: 1.1s !important;
      animation-iteration-count: infinite !important;
      animation-direction: alternate;
    }
  }
</style>
