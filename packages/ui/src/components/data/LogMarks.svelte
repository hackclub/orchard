<script lang="ts">
  import { lineLevel } from './log';
  import type { LogWindow } from './log-window.svelte';
  import type { LogLine } from './types';

  let {
    lines,
    view,
    right,
    go
  }: {
    lines: readonly LogLine[];
    view: LogWindow;
    right: number;
    go: (index: number) => void;
  } = $props();

  const SLOT = 4;
  const TICK = 3;
  const CORNER = 12;

  const marks = $derived.by(() => {
    const lead = view.head - view.inset;
    const content = lead + view.total + view.foot;
    const track = view.viewport - view.inset - CORNER;
    const slots = new Map<number, { index: number; error: boolean }>();
    if (track <= TICK || content <= track + CORNER + 1) return [];
    for (let i = 0; i < lines.length; i++) {
      const level = lineLevel(lines[i]);
      if (level !== 'error' && level !== 'warn') continue;
      const middle = lead + (view.offsets[i] + view.offsets[i + 1]) / 2;
      const top = (middle / content) * track - TICK / 2;
      const slot = Math.round(Math.min(track - TICK, Math.max(0, top)) / SLOT);
      const known = slots.get(slot);
      if (!known || (level === 'error' && !known.error))
        slots.set(slot, { index: i, error: level === 'error' });
    }
    return [...slots].map(([slot, mark]) => ({ ...mark, y: slot * SLOT }));
  });

  function pick(event: MouseEvent) {
    const y = event.clientY - (event.currentTarget as HTMLElement).getBoundingClientRect().top;
    const nearest = marks.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
    go(nearest.index);
  }
</script>

{#if marks.length}
  <button
    type="button"
    class="rail"
    style:right="{right}px"
    tabindex="-1"
    aria-hidden="true"
    onclick={pick}
  >
    {#each marks as mark (mark.y)}
      <span
        class="tick"
        class:tick--error={mark.error}
        data-line={mark.index}
        style:top="{mark.y}px"
      ></span>
    {/each}
  </button>
{/if}

<style>
  .rail {
    position: absolute;
    z-index: 1;
    top: var(--log-bar, 0px);
    bottom: var(--space-3);
    width: 0.875rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }
  .rail:focus-visible {
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .tick {
    position: absolute;
    right: 3px;
    width: 0.375rem;
    height: 3px;
    border-radius: 1px;
    background: var(--status-warning-solid);
    transform-origin: right;
    transition: transform calc(var(--hover-out) * var(--motion-move)) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .rail:hover .tick {
      transform: scaleX(calc(1 + 0.25 * var(--motion-move)));
    }
  }
  .tick--error {
    width: 0.5rem;
    background: var(--status-error-solid);
  }
</style>
