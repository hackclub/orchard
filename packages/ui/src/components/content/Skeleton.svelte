<script lang="ts">
  import type { SkeletonProps } from '../../contracts';

  let {
    width = '100%',
    height = '1rem',
    rounded = 'calc(var(--radius-mark) * var(--corner-scale))',
    class: className = ''
  }: SkeletonProps = $props();

  const shape = $derived(/%|999|pill/.test(rounded) ? 'round' : 'var(--corner)');
</script>

<div
  class="bone{className ? ` ${className}` : ''}"
  style:width
  style:height
  style:border-radius={rounded}
  style:corner-shape={shape}
  data-allow-clip
  aria-hidden="true"
></div>

<style>
  .bone {
    --sheen: color-mix(in oklab, var(--bg-surface) 55%, transparent);
    position: relative;
    background: var(--skeleton-base);
    overflow: hidden;
    isolation: isolate;
    animation: bone-in var(--fade-long) var(--curve-out) calc(160ms * var(--tempo)) both;
  }
  .bone::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, transparent 0%, var(--sheen) 50%, transparent 100%);
    transform: translateX(-100%);
    animation: bone-sheen 2.2s cubic-bezier(0.4, 0, 0.2, 1) 0.4s infinite;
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
