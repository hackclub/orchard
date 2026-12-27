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

  const marks = $derived.by(() => {
    const height = view.viewport - SLOT;
    const slots = new Map<number, { index: number; error: boolean }>();
    if (height <= 0 || view.total <= view.viewport) return [];
    for (let i = 0; i < lines.length; i++) {
      const level = lineLevel(lines[i]);
      if (level !== 'error' && level !== 'warn') continue;
      const slot = Math.round(((view.offsets[i] / view.total) * height) / SLOT);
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
      <span class="tick" class:tick--error={mark.error} style:top="{mark.y}px"></span>
    {/each}
  </button>
{/if}

<style>
  .rail {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 0.875rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }
  .tick {
    position: absolute;
    right: 0.1875rem;
    width: 0.375rem;
    height: 3px;
    background: var(--status-warning-solid);
  }
  .tick--error {
    right: 0.1875rem;
    width: 0.5rem;
    background: var(--status-error-solid);
  }
</style>
