<script lang="ts">
  import { untrack } from 'svelte';
  import { Spring, motionLevel } from '../overlays/motion.svelte';
  import type { IslandSheetProps } from './types';

  let { origin = null, tone = 'ok', label, onclose, children }: IslandSheetProps = $props();

  let sheet = $state<HTMLElement>();
  let originX = $state(50);
  let originY = $state(0);
  let closing = $state(false);
  const progress = new Spring(untrack(() => (origin ? 0 : 1)));

  function measure(el: HTMLElement) {
    const box = el.getBoundingClientRect();
    const from = origin?.getBoundingClientRect();
    if (!from?.width || !box.width) return;
    originX = ((from.left + from.width / 2 - box.left) / box.width) * 100;
    originY = ((from.top + from.height / 2 - box.top) / box.height) * 100;
  }

  $effect(() => {
    const el = sheet;
    if (!el) return;
    untrack(() => {
      measure(el);
      if (origin) el.focus({ preventScroll: true });
      progress.to(1, 'morph');
    });
    return () => progress.stop();
  });

  $effect(() => {
    if (closing && progress.current <= 0.02) untrack(onclose);
  });

  export function close() {
    if (closing) return;
    if (sheet?.contains(document.activeElement)) origin?.focus({ preventScroll: true });
    closing = true;
    progress.to(0, 'settle');
  }

  const k = $derived(Math.max(0, progress.current));
</script>

<div
  bind:this={sheet}
  class="sheet sheet--{tone}"
  role="dialog"
  aria-label={label}
  aria-modal="false"
  tabindex="-1"
  style:opacity={Math.min(1, k)}
  style:transform={motionLevel() === 'reduced' ? undefined : `scale(${0.94 + 0.06 * k})`}
  style:transform-origin="{originX}% {originY}%"
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  }}
>
  <div class="content" inert={closing}>
    {@render children()}
  </div>
</div>

<style>
  .sheet {
    --island-fg: var(--text-default);
    --island-muted: var(--text-muted);
    --island-faint: var(--text-faint);
    --island-rule: var(--border-default);
    --island-ok: var(--status-success);
    --island-tone: var(--text-default);
    position: absolute;
    inset: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow:
      inset 0 0 0 0.5px var(--border-strong),
      var(--shadow-raised);
    color: var(--island-fg);
    outline: none;
    will-change: transform, opacity;
  }
  .sheet:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: -2px;
  }
  .sheet--warn {
    --island-tone: var(--status-warning);
  }
  .sheet--bad {
    --island-tone: var(--status-error);
  }
  .content {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 1rem;
    overflow-y: auto;
  }
</style>
