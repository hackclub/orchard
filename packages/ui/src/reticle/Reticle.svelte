<script lang="ts">
  import { onMount } from 'svelte';
  import type { ReticleProps } from './types';
  import {
    cornersOf,
    gapsOf,
    linesOf,
    nesting,
    paddingOf,
    painted,
    radiusOf,
    rectOf,
    textNodes,
    visible,
    type Line,
    type Rect
  } from './measure';

  let {
    active = $bindable(false),
    enabled = import.meta.env?.DEV ?? false,
    page = 'main'
  }: ReticleProps = $props();

  type Flag = Rect & { text: string };
  type Pick = {
    box: Rect;
    pad: Rect;
    radius: number;
    gaps: ReturnType<typeof gapsOf>;
    flags: Flag[];
    text: string;
  };
  type Column = Rect & { gutterLeft: number; gutterRight: number };

  const TEXT_LIMIT = 600;
  const FLAG_LIMIT = 400;

  let layer = $state<HTMLElement>();
  let size = $state({ width: 0, height: 0 });
  let shift = $state(0);
  let lines = $state.raw<Line[]>([]);
  let column = $state.raw<Column | null>(null);
  let pick = $state.raw<Pick | null>(null);

  const on = $derived(enabled && active);
  const round = (value: number) => Math.round(value * 100) / 100;

  function shortcut(event: KeyboardEvent) {
    if (!enabled || event.code !== 'KeyG' || !event.altKey || !event.shiftKey) return;
    if (event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    active = !active;
  }

  function columnOf(): Column | null {
    const el = document.querySelector(page);
    if (!el) return null;
    const box = rectOf(el);
    const pad = paddingOf(el);
    return { ...box, gutterLeft: pad.left, gutterRight: pad.right };
  }

  const onScreen = ({ top, bottom }: { top: number; bottom: number }) =>
    bottom > 0 && top < innerHeight;

  function pickOf(el: Element): Pick {
    const box = rectOf(el);
    const pad = paddingOf(el);
    const gaps = gapsOf(el);
    const flags: Flag[] = [];
    const shapes = [el, ...el.querySelectorAll('*')]
      .filter((child) => !(child instanceof SVGElement) && onScreen(child.getBoundingClientRect()))
      .filter((child) => radiusOf(child) && painted(child) && visible(child));
    for (const child of shapes.slice(0, FLAG_LIMIT)) {
      const nest = nesting(child);
      if (nest && !nest.ok)
        flags.push({ ...rectOf(child), text: `${round(nest.radius)} > ${round(nest.limit)}` });
    }
    const sides = [pad.top, pad.right, pad.bottom, pad.left].map(round).join(' ');
    const radii = [...new Set(cornersOf(el).map(round))].join(' ');
    const parts = [`${round(box.width)} × ${round(box.height)}`, `radius ${radii}`];
    if (/[1-9]/.test(sides)) parts.push(`padding ${sides}`);
    if (gaps.length) parts.push(`gap ${gaps.map((gap) => round(gap.to - gap.from)).join(' ')}`);
    return {
      box,
      pad: {
        left: box.left + pad.left,
        top: box.top + pad.top,
        right: box.right - pad.right,
        bottom: box.bottom - pad.bottom
      },
      radius: radiusOf(el),
      gaps,
      flags,
      text: parts.join('   ')
    };
  }

  const frameOf = ({ left, top, right, bottom }: Rect) =>
    `M${left} ${top}H${right}V${bottom}H${left}Z`;

  $effect(() => {
    if (!on || !layer) return;
    let target: Element | null = null;
    let queued = 0;
    layer.showPopover?.();

    const draw = () => {
      queued = 0;
      size = { width: innerWidth, height: innerHeight };
      shift = -(scrollY % 16);
      column = columnOf();
      lines = textNodes(document.body)
        .filter((node) => !node.parentElement?.closest('[data-reticle], [data-reticle-skip]'))
        .filter((node) => onScreen(node.parentElement!.getBoundingClientRect()))
        .slice(0, TEXT_LIMIT)
        .flatMap(linesOf)
        .filter(onScreen);
      pick = target?.isConnected ? pickOf(target) : null;
    };
    const queue = () => (queued ||= requestAnimationFrame(draw));
    const point = (event: PointerEvent) => {
      const next = event.target instanceof Element ? event.target : null;
      const el = next?.closest('svg')?.parentElement ?? next;
      if (el === target || el === document.documentElement) return;
      target = el;
      queue();
    };
    const watch = new ResizeObserver(queue);
    const change = new MutationObserver((records) => {
      if (records.some(({ target: at }) => !layer?.contains(at))) queue();
    });

    const settle = ({ target: at }: Event) => {
      if (!(at instanceof Node && layer?.contains(at))) queue();
    };

    addEventListener('pointerover', point, { passive: true });
    addEventListener('scroll', queue, { passive: true, capture: true });
    addEventListener('resize', queue);
    addEventListener('transitionend', settle, true);
    addEventListener('animationend', settle, true);
    watch.observe(document.body);
    change.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ['class', 'style', 'open', 'hidden', 'aria-expanded']
    });
    queue();

    return () => {
      cancelAnimationFrame(queued);
      removeEventListener('pointerover', point);
      removeEventListener('scroll', queue, { capture: true });
      removeEventListener('resize', queue);
      removeEventListener('transitionend', settle, true);
      removeEventListener('animationend', settle, true);
      watch.disconnect();
      change.disconnect();
      pick = null;
    };
  });

  onMount(() => {
    addEventListener('keydown', shortcut);
    return () => removeEventListener('keydown', shortcut);
  });
</script>

{#if on}
  <div
    class="reticle"
    bind:this={layer}
    popover="manual"
    data-reticle
    aria-hidden="true"
    style:--shift="{shift}px"
  >
    <svg width={size.width} height={size.height}>
      {#if column}
        <path class="page" d={frameOf(column)} />
        <rect class="gutter" x={column.left} y="0" width={column.gutterLeft} height={size.height} />
        <rect
          class="gutter"
          x={column.right - column.gutterRight}
          y="0"
          width={column.gutterRight}
          height={size.height}
        />
      {/if}
      {#each lines as line, i (i)}
        <path class="cap" d="M{line.left} {line.cap}H{line.right}" />
        <path class="base" d="M{line.left} {line.base}H{line.right}" />
      {/each}
      {#if pick}
        <path class="pad" fill-rule="evenodd" d="{frameOf(pick.box)}{frameOf(pick.pad)}" />
        <rect
          class="box"
          x={pick.box.left}
          y={pick.box.top}
          width={pick.box.right - pick.box.left}
          height={pick.box.bottom - pick.box.top}
          rx={pick.radius}
        />
        {#each pick.gaps as gap, i (i)}
          <path
            class="gap"
            d={gap.axis === 'x'
              ? `M${gap.from} ${gap.at}H${gap.to}`
              : `M${gap.at} ${gap.from}V${gap.to}`}
          />
        {/each}
        {#each pick.flags as flag, i (i)}
          <path class="flag" d={frameOf(flag)} />
        {/each}
      {/if}
    </svg>
    {#if pick}
      <span
        class="tag"
        style:left="{Math.max(4, Math.min(pick.box.left, size.width - 320))}px"
        style:top="{pick.box.top > 28
          ? pick.box.top - 26
          : Math.min(pick.box.bottom + 6, size.height - 28)}px">{pick.text}</span
      >
      {#each pick.flags as flag, i (i)}
        <span class="tag tag--flag" style:left="{flag.left}px" style:top="{flag.bottom + 4}px"
          >{flag.text}</span
        >
      {/each}
    {/if}
  </div>
{/if}

<style>
  .reticle {
    position: fixed;
    inset: 0;
    z-index: var(--z-toast, 9999);
    width: 100%;
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 0;
    overflow: clip;
    border: 0;
    background:
      repeating-linear-gradient(
        to bottom,
        color-mix(in oklab, var(--status-info) 26%, transparent) 0 1px,
        transparent 1px 16px
      ),
      repeating-linear-gradient(
        to bottom,
        color-mix(in oklab, var(--status-info) 11%, transparent) 0 1px,
        transparent 1px 4px
      );
    background-position: 0 var(--shift);
    background-size: 100% calc(100% + 16px);
    pointer-events: none;
  }
  svg {
    position: absolute;
    inset: 0;
    overflow: visible;
  }
  path,
  .box {
    fill: none;
    stroke-width: 1;
  }
  .page {
    stroke: var(--status-info);
  }
  .gutter {
    fill: color-mix(in oklab, var(--status-info) 10%, transparent);
  }
  .cap {
    stroke: color-mix(in oklab, var(--status-success) 60%, transparent);
    stroke-dasharray: 2 2;
  }
  .base {
    stroke: var(--status-success);
  }
  .box {
    stroke: var(--status-info);
    stroke-width: 1.5;
  }
  .pad {
    fill: color-mix(in oklab, var(--status-success) 26%, transparent);
  }
  .gap {
    stroke: var(--status-warning);
    stroke-width: 3;
  }
  .flag {
    stroke: var(--status-error);
    stroke-width: 2;
  }
  .tag {
    position: absolute;
    padding: var(--space-1) var(--space-2);
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--text-default);
    color: var(--bg-app);
    font-family: var(--font-mono);
    font-size: var(--text-micro);
    line-height: 1rem;
    white-space: pre;
  }
  .tag--flag {
    background: var(--status-error);
  }
</style>
