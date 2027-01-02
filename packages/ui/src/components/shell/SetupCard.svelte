<script lang="ts">
  import { motionLevel, springTiming } from '../overlays/motion.svelte';
  import type { SetupCardProps } from './types';

  let { total, index, children }: SetupCardProps = $props();

  let shell = $state<HTMLElement>();
  let measured = 0;

  function arrive(el: HTMLElement) {
    const level = motionLevel();
    if (level === 'off') return;
    const from =
      level === 'full'
        ? { opacity: 0, transform: 'translateY(44px)', filter: 'blur(12px)' }
        : { opacity: 0 };
    const to =
      level === 'full' ? { opacity: 1, transform: 'none', filter: 'blur(0px)' } : { opacity: 1 };
    el.animate([from, to], { ...springTiming('cinematic'), fill: 'backwards' });
  }

  export function grow() {
    if (!shell || motionLevel() !== 'full') return;
    const from = measured || shell.offsetHeight;
    requestAnimationFrame(() => {
      if (!shell) return;
      const to = shell.scrollHeight;
      measured = to;
      if (to === from) return;
      shell.animate(
        [{ height: `${from}px` }, { height: `${to}px` }],
        springTiming('glide', { distance: Math.abs(to - from) })
      );
    });
  }
</script>

<div class="setup-card-wrap" {@attach arrive}>
  <div class="setup-halo" data-reticle-skip></div>
  <div class="setup-card" data-surface="card" data-scheme="light" bind:this={shell}>
    <div class="setup-dots">
      {#each { length: total } as _, i (i)}
        <i class:on={i < index} class:now={i === index}></i>
      {/each}
    </div>
    {@render children()}
  </div>
</div>

<style>
  .setup-card-wrap {
    position: relative;
    width: min(27rem, 100%);
    flex: none;
    margin: auto 0;
  }

  .setup-halo {
    position: absolute;
    inset: -16% -14%;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(56px);
    opacity: 0.9;
    background:
      radial-gradient(46% 56% at 20% 30%, var(--setup-glow-rose), transparent 70%),
      radial-gradient(46% 54% at 84% 20%, var(--setup-glow-warm), transparent 70%),
      radial-gradient(54% 52% at 60% 92%, rgba(191, 55, 71, 0.24), transparent 72%);
  }

  .setup-card[data-scheme] {
    --text-default: var(--setup-ink);
    --text-muted: var(--setup-ink-soft);
    --text-faint: var(--setup-ink-faint);
    --focus-ring-color: var(--setup-crimson);
  }

  .setup-card {
    position: relative;
    isolation: isolate;
    color: var(--text-default);
    overflow: hidden;
    text-align: center;
    --setup-inset: calc(var(--space-8) + var(--space-1));
    padding: var(--space-10) var(--setup-inset) var(--setup-inset);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: linear-gradient(168deg, var(--setup-paper) 0%, var(--setup-paper-deep) 100%);
    box-shadow:
      0 1px 0 rgba(255, 255, 255, 0.9) inset,
      0 24px 56px -30px rgba(84, 30, 38, 0.26);
  }

  .setup-card::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.26;
    mix-blend-mode: multiply;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    z-index: -1;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.92' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='150' height='150' filter='url(%23g)' opacity='.46'/%3E%3C/svg%3E");
  }

  .setup-dots {
    display: flex;
    justify-content: center;
    gap: var(--space-2);
    margin-bottom: var(--space-8);
    position: relative;
    z-index: 2;
  }

  .setup-dots i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: rgba(42, 35, 32, 0.14);
    transition: background-color var(--fade-color) var(--curve-out);
  }

  .setup-dots i.on {
    background: rgba(42, 35, 32, 0.32);
  }

  .setup-dots i.now {
    background: var(--setup-crimson);
  }

  @media (max-height: 47.5rem) {
    .setup-card {
      padding: calc(var(--space-6) + var(--space-1)) var(--space-8) var(--space-6);
    }

    .setup-dots {
      margin-bottom: var(--space-6);
    }
  }
</style>
