<script lang="ts">
  import type { SkeletonProps } from '../../contracts';
  import { handoff } from './handoff';

  let {
    width = '100%',
    height = undefined,
    rounded = 'calc(var(--radius-mark) * var(--corner-scale))',
    class: className = ''
  }: SkeletonProps = $props();

  const shape = $derived(/%|999|pill/.test(rounded) ? 'round' : 'var(--corner)');
</script>

<div
  class="bone{className ? ` ${className}` : ''}"
  class:bone--line={!height}
  style:--bone-r={rounded}
  style:width
  style:height
  style:border-radius={rounded}
  style:corner-shape={shape}
  data-allow-clip
  data-bone
  {@attach handoff}
  aria-hidden="true"
></div>

<style>
  .bone {
    --sheen: color-mix(in oklab, var(--bg-surface) 55%, transparent);
    max-width: 100%;
    position: relative;
    background: var(--skeleton-base);
    overflow: hidden;
    isolation: isolate;
    animation: bone-in var(--fade-long) var(--curve-out) calc(160ms * var(--tempo)) both;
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
    inset: 0;
    background: linear-gradient(90deg, transparent 0%, var(--sheen) 50%, transparent 100%);
    transform: translateX(-100%);
    animation: bone-sheen 2.2s cubic-bezier(0.4, 0, 0.2, 1) 0.4s infinite;
  }
  :global([data-handoff]) .bone {
    animation-delay: calc(160ms * var(--tempo) - var(--bone-age, 0ms));
    animation-play-state: paused;
  }
  :global([data-handoff]) .bone::after {
    animation-delay: calc(0.4s - var(--bone-age, 0ms));
    animation-play-state: paused;
  }
  :global(.dark) .bone {
    --sheen: color-mix(in oklab, var(--ink) 6%, transparent);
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
  @keyframes bone-sheen {
    0% {
      transform: translateX(-100%);
    }
    60%,
    100% {
      transform: translateX(100%);
    }
  }
</style>
