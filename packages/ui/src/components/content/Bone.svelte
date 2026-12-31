<script lang="ts">
  import { handoff } from './handoff';
  import { shimmer } from './shimmer';

  let {
    width = undefined,
    height = undefined,
    radius,
    shape,
    x = undefined,
    y = undefined,
    mask = undefined,
    clip = undefined,
    class: className = ''
  }: {
    width?: string;
    height?: string;
    radius: string;
    shape: string;
    x?: number;
    y?: number;
    mask?: string;
    clip?: string;
    class?: string;
  } = $props();
</script>

<div
  class="bone{className ? ` ${className}` : ''}"
  class:bone--line={!height}
  class:bone--placed={x !== undefined}
  style:--bone-r={radius}
  style:width
  style:height
  style:left={x === undefined ? undefined : `${x}px`}
  style:top={y === undefined ? undefined : `${y}px`}
  style:border-radius={radius}
  style:corner-shape={shape}
  style:mask
  style:clip-path={clip}
  data-allow-clip
  data-bone
  {@attach handoff}
  {@attach shimmer}
  aria-hidden="true"
></div>

<style>
  .bone {
    max-width: 100%;
    position: relative;
    background: var(--shimmer-base);
    overflow: hidden;
    isolation: isolate;
    animation: bone-in var(--fade-long) var(--curve-out) calc(160ms * var(--tempo)) both;
  }
  .bone--placed {
    position: absolute;
    max-width: none;
  }
  @layer base {
    .bone--line {
      height: 1.25rem;
    }
  }
  .bone--line {
    --off-line: max(100% - 1.25rem, 1.25rem - 100%);
    clip-path: inset(
      max(0px, 0.3125rem - max(0px, var(--off-line) - 1px) * 100) 0 round var(--bone-r)
    );
  }
  .bone::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    translate: var(--shimmer-x, 0px) 0;
    width: 100vw;
    background: linear-gradient(90deg, transparent 0%, var(--shimmer-sheen) 50%, transparent 100%);
    transform: translateX(-100%);
    animation: shimmer var(--shimmer-duration) cubic-bezier(0.4, 0, 0.2, 1) infinite;
  }
  :global([data-handoff]) .bone {
    animation-delay: calc(160ms * var(--tempo) - var(--bone-age, 0ms));
    animation-play-state: paused;
  }
  :global(html.motion-reduce) .bone,
  :global(html.motion-reduce) .bone::after {
    animation: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .bone,
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .bone::after {
      animation: none;
    }
  }
  @keyframes bone-in {
    from {
      opacity: 0;
    }
  }
  @keyframes -global-shimmer {
    0% {
      transform: translateX(-100%);
    }
    70%,
    100% {
      transform: translateX(100%);
    }
  }
</style>
