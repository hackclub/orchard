<script lang="ts" module>
  export type TipRow = {
    kind: 'series' | 'before' | 'total' | 'event' | 'note' | 'band' | 'finding' | 'cell' | 'limit';
    name: string;
    value?: string;
    delta?: string;
    detail?: string;
    color: string;
    strong?: boolean;
  };
</script>

<script lang="ts">
  import { appear, vanish } from './chart-motion.svelte';

  let {
    rows,
    at,
    plot,
    heading = undefined,
    aside = undefined,
    top = undefined
  }: {
    rows: TipRow[];
    at: number;
    plot: number;
    heading?: string;
    aside?: string;
    top?: number;
  } = $props();

  const GAP = 12;
  const EDGE = 8;
  let el = $state<HTMLElement | null>(null);
  let width = $state(0);
  let height = $state(0);
  let moved = $state(0);

  $effect(() => {
    const move = () => (moved += 1);
    window.addEventListener('scroll', move, { capture: true, passive: true });
    window.addEventListener('resize', move);
    return () => {
      window.removeEventListener('scroll', move, { capture: true });
      window.removeEventListener('resize', move);
    };
  });

  const clips = $derived.by(() => {
    const all: Element[] = [];
    for (let up = el?.parentElement; up && up !== document.body; up = up.parentElement) {
      const { overflowX, overflowY, position } = getComputedStyle(up);
      if (overflowX !== 'visible' || overflowY !== 'visible') all.push(up);
      if (position === 'fixed' || up.matches(':modal, :popover-open')) break;
    }
    return all;
  });
  const clamp = (value: number, least: number, most: number) =>
    Math.max(least, Math.min(value, most));

  const target = $derived.by(() => {
    void moved;
    const host = el?.offsetParent?.getBoundingClientRect();
    if (!width || !host) return null;
    let left = EDGE;
    let above = EDGE;
    let right = document.documentElement.clientWidth - EDGE;
    let below = window.innerHeight - EDGE;
    for (const clip of clips) {
      const box = clip.getBoundingClientRect();
      left = Math.max(left, box.left);
      above = Math.max(above, box.top);
      right = Math.min(right, box.right);
      below = Math.min(below, box.bottom);
    }
    if (host.bottom <= above || host.top >= below) return null;
    const wanted = at > plot / 2 ? at - GAP - width : at + GAP;
    const x = clamp(wanted, 0, Math.max(0, plot - width));
    const y = top ?? GAP;
    const over = host.top + y + height > below;
    const flipped = -height - (GAP >> 1);
    return {
      x: clamp(x, left - host.left, right - host.left - width),
      y:
        over && top !== undefined && host.top + flipped >= above
          ? flipped
          : clamp(y, above - host.top, below - host.top - height)
    };
  });
</script>

<div
  class="tip"
  bind:this={el}
  style:max-width="min(18rem, {Math.max(96, plot)}px, 100vw - 1rem)"
  style:transform="translate({target?.x ?? 0}px, {target?.y ?? 0}px)"
  style:visibility={target ? undefined : 'hidden'}
  bind:offsetWidth={width}
  bind:offsetHeight={height}
  aria-hidden="true"
  in:appear
  out:vanish
>
  {#if heading}
    <div class="heading">
      <span>{heading}</span>{#if aside}<span class="aside">{aside}</span>{/if}
    </div>
  {/if}
  {#each rows as row, i (i)}
    <div class="row" class:row--strong={row.strong} class:row--limit={row.kind === 'limit'}>
      <span class="swatch swatch--{row.kind}" style:--series={row.color}></span>
      <span class="name"
        >{row.name}{#if row.detail}<span class="detail">{row.detail}</span>{/if}</span
      >
      {#if row.value}<span class="value">{row.value}</span>{/if}
      {#if row.delta}<span class="delta">{row.delta}</span>{/if}
    </div>
  {/each}
</div>

<style>
  .tip {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 2;
    display: grid;
    gap: var(--space-1);
    width: max-content;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    border: 1px solid var(--border-default);
    background: var(--bg-raised);
    box-shadow: var(--shadow-floating);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-caption);
    pointer-events: none;
    --rond: var(--rond-data);
  }
  .heading {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--gap-card);
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .aside {
    color: var(--text-muted);
    font-weight: var(--weight-regular);
  }
  .row {
    display: flex;
    align-items: baseline;
    gap: var(--gap-control);
    min-width: 0;
  }
  .row--strong {
    color: var(--text-default);
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row--limit .name {
    overflow-wrap: anywhere;
    white-space: normal;
  }
  .detail {
    display: block;
    white-space: normal;
    color: var(--text-muted);
  }
  .value {
    flex-shrink: 0;
    white-space: nowrap;
    padding-left: var(--space-2);
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .delta {
    flex-shrink: 0;
    white-space: nowrap;
    text-align: right;
  }
  .swatch {
    flex-shrink: 0;
    align-self: flex-start;
    width: 0.5rem;
    height: 0.5rem;
    margin-top: 0.25rem;
    border-radius: 1px;
    background: var(--series);
  }
  .swatch--series,
  .swatch--before,
  .swatch--total {
    width: 0.75rem;
    height: 2px;
    margin-top: 0.4375rem;
  }
  .swatch--before {
    background: repeating-linear-gradient(90deg, var(--series) 0 2px, transparent 2px 5px);
  }
  .swatch--limit {
    width: 0.75rem;
    height: 2px;
    margin-top: 0.4375rem;
    background: repeating-linear-gradient(90deg, var(--series) 0 5px, transparent 5px 7px);
  }
  .swatch--total {
    background: none;
  }
  .swatch--event {
    scale: 0.75;
    rotate: 45deg;
  }
  .swatch--note {
    border-radius: 50%;
  }
  .swatch--finding {
    border-radius: 50%;
    background: none;
    box-shadow: inset 0 0 0 1.5px var(--series);
  }
</style>
