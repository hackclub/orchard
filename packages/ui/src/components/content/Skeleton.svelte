<script lang="ts">
  import type { SkeletonProps } from '../../contracts';
  import { handoff } from './handoff';

  let {
    width = '100%',
    height = undefined,
    rounded = 'var(--radius-control)',
    class: className = ''
  }: SkeletonProps = $props();

  const shape = $derived(
    /%|999|pill|mark|control|switch|strip/.test(rounded) ? 'round' : 'var(--corner)'
  );
  const radius = $derived(
    shape !== 'round' && /^var\(--radius-[\w-]+\)$/.test(rounded)
      ? `calc(${rounded} * var(--corner-scale))`
      : rounded
  );
</script>

<div
  class="bone{className ? ` ${className}` : ''}"
  class:bone--line={!height}
  style:--bone-r={radius}
  style:width
  style:height
  style:border-radius={radius}
  style:corner-shape={shape}
  data-allow-clip
  data-bone
  {@attach handoff}
  aria-hidden="true"
></div>

<style>
  .bone {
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
    background: linear-gradient(90deg, transparent 0%, var(--bone-sheen) 50%, transparent 100%);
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
