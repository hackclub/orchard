<script lang="ts">
  import { untrack } from 'svelte';
  import { hasOpenFloat } from '../overlays/focus';
  import { Spring, motionLevel } from '../overlays/motion.svelte';
  import type { IslandSheetProps } from './types';

  let { origin = null, tone = 'ok', label, onclose, children }: IslandSheetProps = $props();

  type Inset = { top: number; right: number; bottom: number; left: number; radius: number };

  const REST: Inset = { top: 0, right: 0, bottom: 0, left: 0, radius: 0 };

  let sheet = $state<HTMLElement>();
  let pill = $state<Inset | null>(null);
  let radius = $state(0);
  let closing = $state(false);
  const progress = new Spring(untrack(() => (origin ? 0 : 1)));

  const corner = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;

  function measure(el: HTMLElement) {
    const from = origin?.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    radius = corner(el);
    if (!origin || !from?.width || !box.width) return (pill = null);
    pill = {
      top: from.top - box.top,
      right: box.right - from.right,
      bottom: box.bottom - from.bottom,
      left: from.left - box.left,
      radius: corner(origin)
    };
  }

  $effect(() => {
    const el = sheet;
    if (!el) return;
    untrack(() => {
      measure(el);
      if (origin) el.focus({ preventScroll: true });
      progress.to(1, 'bounce');
    });
    return () => progress.stop();
  });

  $effect(() => {
    if (closing && progress.current <= 0.02) untrack(onclose);
  });

  $effect(() => {
    const el = origin;
    if (!closing || !el) return;
    const reopen = () => {
      closing = false;
      sheet?.focus({ preventScroll: true });
      progress.to(1, 'bounce');
    };
    el.addEventListener('click', reopen);
    return () => el.removeEventListener('click', reopen);
  });

  export function close() {
    if (closing) return;
    if (sheet) measure(sheet);
    if (sheet?.contains(document.activeElement)) origin?.focus({ preventScroll: true });
    closing = true;
    progress.to(0, 'settle');
  }

  const shape = $derived.by(() => {
    const k = motionLevel() === 'full' && pill ? progress.current : 1;
    const from = pill ?? REST;
    const side = (value: number) => `${(value * (1 - k)).toFixed(2)}px`;
    const inset = [from.top, from.right, from.bottom, from.left].map(side).join(' ');
    const round = pill && k < 1 ? `${(from.radius + (radius - from.radius) * k).toFixed(2)}px` : '';
    return { inset, round, moving: k !== 1 };
  });
  const seen = $derived(
    motionLevel() === 'full' && pill
      ? Math.min(1, Math.max(0, progress.current * 5))
      : Math.min(1, Math.max(0, progress.current))
  );
  const read = $derived(
    motionLevel() === 'full' && pill ? Math.min(1, Math.max(0, (progress.current - 0.35) / 0.6)) : 1
  );
</script>

<div
  bind:this={sheet}
  class="sheet sheet--{tone}"
  data-surface="card"
  class:sheet--closing={closing}
  role="dialog"
  aria-label={label}
  aria-modal="false"
  tabindex="-1"
  style:opacity={seen}
  onkeydown={(e) => {
    if (e.key === 'Escape' && !hasOpenFloat(e.currentTarget)) {
      e.stopPropagation();
      close();
    }
  }}
>
  <span
    class="shell"
    aria-hidden="true"
    style:inset={shape.inset}
    style:border-radius={shape.round || undefined}
  ></span>
  <div
    class="content"
    inert={closing}
    style:opacity={read}
    style:clip-path={shape.moving
      ? `inset(${shape.inset} round ${shape.round || '0px'})`
      : undefined}
  >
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
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--island-fg);
    outline: none;
  }
  .sheet--closing {
    pointer-events: none;
  }
  .shell {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    background: var(--bg-surface);
    box-shadow: var(--shadow-floating);
    pointer-events: none;
  }
  .sheet:focus-visible .shell {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .sheet--warn {
    --island-tone: var(--status-warning);
  }
  .sheet--bad {
    --island-tone: var(--status-error);
  }
  .content {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: var(--card-pad);
    overflow-y: auto;
  }
</style>
