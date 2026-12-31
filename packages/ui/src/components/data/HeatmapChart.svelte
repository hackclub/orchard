<script lang="ts">
  import { chartTime, EDGE, kept, straight, timeTicks, trimmed, type Spot } from './chart';
  import { chartAxis } from './chart-axis.svelte';
  import {
    countsOf,
    firstAt,
    gatheredCells,
    gatheredEvents,
    keptEvents,
    named,
    quantileOf,
    repeats
  } from './chart-data';
  import { chartLink, Hold } from './chart-link.svelte';
  import { appear, ChartMotion, vanish, type Frame } from './chart-motion.svelte';
  import { fitCanvas, inkOf, lookNow, watchLooks } from './chart-paint.svelte';
  import ChartNotice from './ChartNotice.svelte';
  import ChartReset from './ChartReset.svelte';
  import ChartTip, { type TipRow } from './ChartTip.svelte';
  import type { HeatmapCell, HeatmapChartProps } from './types';

  let {
    cells: given,
    from: start = undefined,
    to: end = undefined,
    label,
    format,
    formatCount = (count) => count.toLocaleString('en'),
    unit = 'requests',
    height = 200,
    hover = $bindable(null),
    quantiles = [0.5, 0.95],
    selection = $bindable(null),
    onselect = undefined,
    events: marked = [],
    bounds: edges = undefined,
    step: wide = undefined,
    status: told = 'ready',
    onretry = undefined,
    empty = undefined,
    class: className = ''
  }: HeatmapChartProps = $props();

  const uid = $props.id();
  const TOP = 12;
  const AXIS = 24;
  const GAP = 12;
  const STEPS = 12;
  const LEAST = 6;
  const MOST_LABELS = 5;

  let width = $state(0);
  let charWidth = $state(6.6);
  let canvas = $state<HTMLCanvasElement | null>(null);
  let sample = $state<HTMLElement | null>(null);
  let row = $state<number | null>(null);
  let origin = $state<{ x: number; y: number } | null>(null);
  let corner = $state<{ x: number; y: number } | null>(null);
  let selecting = $state(false);
  let own = $state<number | null>(null);
  const touches = new Map<number, { x: number; y: number }>();
  let spread = false;

  watchLooks();

  const link = chartLink();
  const axis = chartAxis();
  const stale = (old: readonly HeatmapCell[], now: readonly HeatmapCell[]) =>
    repeats(countsOf(old), countsOf(now));
  const hold = new Hold(
    () => link?.paused ?? false,
    () => given,
    { key: () => link?.turn, data: (cells) => cells, stale }
  );
  const drawing = new Hold(
    () => link?.reading ?? false,
    () => ({ cells: hold.current, events: marked }),
    {
      key: () => link?.turn,
      data: ({ cells }) => cells,
      stale: (old, now) => stale(old.cells, now.cells),
      extend: (kept, now) => ({
        cells: kept.cells.length ? kept.cells : now.cells,
        events: keptEvents(kept.events, now.events)
      }),
      gather: (seen, now) => {
        const cells = gatheredCells(seen.cells, now.cells, whole, stepOf(latest));
        const events = gatheredEvents(seen.events, now.events, whole);
        return cells === now.cells && events === now.events ? now : { cells, events };
      }
    }
  );
  const cells = $derived(drawing.current.cells);
  const events = $derived(drawing.current.events);
  const status = $derived(told === 'ready' && link?.reconnecting ? 'reconnecting' : told);
  const at = $derived(link ? link.hover : (hover ?? own));

  const columns = $derived.by(() => {
    const byTime = new Map<number, HeatmapCell[]>();
    for (const cell of cells) {
      const column = byTime.get(cell.x);
      if (column) column.push(cell);
      else byTime.set(cell.x, [cell]);
    }
    return [...byTime]
      .sort((a, b) => a[0] - b[0])
      .map(([x, inside]) => ({
        x,
        inside,
        total: inside.reduce((sum, cell) => sum + cell.count, 0),
        marks: quantiles.map((share) => quantileOf(inside, share))
      }));
  });
  const stepOf = (times: readonly number[]) => {
    if (wide) return wide;
    let least = Infinity;
    for (let i = 1; i < times.length; i += 1) least = Math.min(least, times[i] - times[i - 1]);
    return Number.isFinite(least) ? least : 60_000;
  };
  const step = $derived(stepOf(columns.map(({ x }) => x)));
  const latest = $derived([...new Set(hold.current.map(({ x }) => x))].sort((a, b) => a - b));
  const spans = $derived.by(() => {
    const from = start ?? latest[0];
    const to = end ?? (latest.length ? latest[latest.length - 1] + stepOf(latest) : undefined);
    return from === undefined || to === undefined ? null : { from, to };
  });
  $effect.pre(() =>
    link?.join(() => ({ range: spans, step: latest.length > 1 ? stepOf(latest) : 0 }))
  );
  const whole = $derived(link?.whole ?? spans ?? { from: start ?? 0, to: end ?? 1 });
  const from = $derived(link?.zoom?.from ?? whole.from);
  const to = $derived(link?.zoom?.to ?? whole.to);
  const span = $derived(Math.max(1, to - from));

  const bounds = $derived(
    [...new Set(edges ?? cells.flatMap((cell) => [cell.low, cell.high]))].sort((a, b) => a - b)
  );
  const rows = $derived(Math.max(1, bounds.length - 1));
  const bottom = $derived(Math.max(TOP + 1, height - AXIS));
  const filled = $derived(cells.some((cell) => cell.count > 0));
  const selects = $derived(!!onselect && filled && bounds.length > 1);
  const most = $derived(cells.reduce((top, cell) => Math.max(top, cell.count), 1));

  const labels = $derived.by(() => {
    const every = Math.max(1, Math.ceil(bounds.length / MOST_LABELS));
    return bounds
      .map((value, i) => ({ value, i, text: format(value) }))
      .filter(({ i }) => i % every === 0);
  });
  const ownGutter = $derived(
    Math.ceil(Math.max(0, ...labels.map(({ text }) => text.length)) * charWidth) + GAP
  );
  const gutter = $derived(Math.max(ownGutter, axis?.gutter ?? 0));
  const plot = $derived(Math.max(1, width - gutter));
  const inset = $derived(Math.max(EDGE, axis?.inset ?? 0));
  const room = $derived(Math.max(1, plot - inset * 2));
  $effect(() => axis?.report(uid, ownGutter, EDGE));
  $effect(() => () => axis?.drop(uid));

  const motion = new ChartMotion((): Frame => ({ from, to, min: 0, max: 1, step, layers: [] }));
  const view = $derived(motion.view);

  const sx = (t: number) => inset + ((t - view.from) / Math.max(1, view.to - view.from)) * room;
  const across = (x: number, width: number) => {
    const left = Math.max(inset, x);
    return { left, width: Math.max(0, Math.min(inset + room, x + width) - left) };
  };
  const rowY = (i: number) => bottom - (i / rows) * (bottom - TOP);
  const sy = (value: number) => {
    const above = bounds.findIndex((bound) => bound >= value);
    if (above <= 0) return rowY(above < 0 ? rows : 0);
    const low = bounds[above - 1];
    return rowY(above - 1 + (value - low) / (bounds[above] - low));
  };
  const timeAt = (x: number) => from + Math.min(1, Math.max(0, (x - inset) / room)) * span;
  const rowAt = (y: number) =>
    Math.min(rows - 1, Math.max(0, Math.floor(((bottom - y) / (bottom - TOP)) * rows)));
  const columnAt = (t: number) => {
    const i = firstAt(columns, t + 1) - 1;
    return i >= 0 && t < columns[i].x + step ? columns[i] : null;
  };

  const heat = (level: number) =>
    `color-mix(in oklab, var(--heat) ${Math.round(12 + (level / (STEPS - 1)) * 88)}%, var(--heat-ground))`;
  const ink = $derived.by(() => {
    void lookNow();
    return sample && inkOf(sample);
  });

  $effect(() => {
    if (!canvas || !ink) return;
    const pen = fitCanvas(canvas, plot, bottom + EDGE);
    const cellHeight = (bottom - TOP) / rows;
    const cellWidth = sx(view.from + step) - inset;
    const gap = Math.min(cellHeight, cellWidth) >= 5 ? 1 : 0;
    const round = Math.min(cellHeight, cellWidth) >= 8 ? 2 : 0;
    const rowOf = new Map(bounds.map((bound, i) => [bound, i]));
    for (const column of columns) {
      const { left, width } = across(sx(column.x), Math.max(1, cellWidth - gap));
      if (!width) continue;
      for (const cell of column.inside) {
        if (!cell.count) continue;
        const level = Math.round(Math.sqrt(cell.count / most) * (STEPS - 1));
        const i = rowOf.get(cell.low);
        if (i === undefined) continue;
        pen.fillStyle = ink(heat(level));
        pen.beginPath();
        pen.roundRect(left, rowY(i + 1) + gap, width, Math.max(1, cellHeight - gap), round);
        pen.fill();
      }
    }
  });

  const lines = $derived(
    quantiles.map((share, i) => {
      const runs: Spot[][] = [];
      let last: number | null = null;
      for (const column of columns) {
        const value = column.marks[i];
        if (value === null) {
          last = null;
          continue;
        }
        if (last === null || column.x - last > step * 1.5) runs.push([]);
        runs[runs.length - 1].push([sx(column.x + step / 2), sy(value)]);
        last = column.x;
      }
      const d = runs.map((run) => straight(trimmed(run, inset, inset + room))).join('');
      return { name: `p${Math.round(share * 100)}`, d };
    })
  );

  const ticks = $derived(
    timeTicks(from, to, plot).map((tick) => ({
      ...tick,
      x: sx(tick.t),
      at: kept(sx(tick.t), tick.text.length * charWidth, plot)
    }))
  );
  const marks = $derived(
    named(
      [...(link?.events ?? []), ...events].filter((event) => event.t >= from && event.t <= to),
      (event) => `${event.t} ${event.label}`
    )
  );
  const current = $derived(at === null || at < from || at > to ? null : columnAt(at));
  const cross = $derived(at === null || at < from || at > to ? null : sx(at));
  const cell = $derived(
    current && row !== null ? current.inside.find((item) => item.low === bounds[row!]) : undefined
  );
  const now = $derived(at === null ? '' : chartTime(current?.x ?? at, span));
  const nowWidth = $derived(now.length * charWidth + 12);

  const tip = $derived.by((): TipRow[] => {
    if (cross === null || origin || !current) return [];
    const out: TipRow[] = [];
    if (row !== null)
      out.push({
        kind: 'cell',
        name: `${format(bounds[row])} to ${format(bounds[row + 1])}`,
        value: formatCount(cell?.count ?? 0),
        delta: `${Math.round(((cell?.count ?? 0) / Math.max(1, current.total)) * 100)}%`,
        color: heat(cell?.count ? Math.round(Math.sqrt(cell.count / most) * (STEPS - 1)) : 0)
      });
    quantiles.forEach((share, i) => {
      const value = current!.marks[i];
      if (value !== null)
        out.push({
          kind: i === 0 && quantiles.length > 1 ? 'before' : 'series',
          name: `p${Math.round(share * 100)}`,
          value: format(value),
          color: 'var(--text-default)'
        });
    });
    for (const event of marks)
      if (Math.abs(sx(event.t) - cross) <= 6)
        out.push({
          kind: 'event',
          name: event.label,
          detail: [event.detail, event.actor && `by ${event.actor}`].filter(Boolean).join(', '),
          color: `var(--status-${event.tone === 'neutral' || !event.tone ? 'neutral' : event.tone}-solid)`
        });
    return out;
  });

  const box = $derived.by(() => {
    if (origin && corner && selecting)
      return {
        x: Math.min(origin.x, corner.x),
        y: Math.min(origin.y, corner.y),
        width: Math.abs(corner.x - origin.x),
        height: Math.abs(corner.y - origin.y)
      };
    if (selection) {
      const x = Math.max(inset, sx(selection.from));
      const y = sy(selection.high);
      return {
        x,
        y,
        width: Math.max(0, Math.min(inset + room, sx(selection.to)) - x),
        height: sy(selection.low) - y
      };
    }
    const picked = link?.measured;
    if (!picked || picked.to <= from || picked.from >= to) return null;
    const x = Math.max(inset, sx(picked.from));
    return { x, y: TOP, width: Math.min(inset + room, sx(picked.to)) - x, height: bottom - TOP };
  });

  const summary = $derived.by(() => {
    const inside = columns.filter((column) => column.x + step > from && column.x < to);
    const all = inside.flatMap((column) => column.inside);
    const total = all.reduce((sum, item) => sum + item.count, 0);
    if (!total) return 'No data';
    const parts = quantiles.map(
      (share) => `p${Math.round(share * 100)} ${format(quantileOf(all, share)!)}`
    );
    return `${chartTime(from, span)} to ${chartTime(to, span)}. ${formatCount(total)} ${unit}, ${parts.join(', ')}`;
  });
  const spoken = $derived(
    !current
      ? 'No time picked'
      : [now, ...tip.map((item) => `${item.name} ${item.value ?? ''}`)].join(', ')
  );

  function point(t: number | null) {
    own = t;
    hover = t;
    if (link) link.hover = t;
  }

  function place(event: PointerEvent) {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return {
      x: Math.min(Math.max(event.clientX - rect.left, inset), inset + room - 0.01),
      y: Math.min(Math.max(event.clientY - rect.top, TOP), bottom)
    };
  }

  function move(event: PointerEvent) {
    const spot = place(event);
    if (touches.has(event.pointerId)) touches.set(event.pointerId, spot);
    if (touches.size === 2 && touches.has(event.pointerId)) {
      const [a, b] = [...touches.values()];
      if (!spread) selecting = selects;
      spread = true;
      origin = a;
      return reach(b);
    }
    if (spread && event.pointerType === 'touch') return;
    row = rowAt(spot.y);
    if (origin) reach(spot);
    point(timeAt(spot.x));
  }

  function reach(spot: { x: number; y: number }) {
    if (origin) {
      corner = spot;
      if (!selecting && link) {
        link.measurer = null;
        link.measured = {
          from: Math.min(timeAt(origin.x), timeAt(spot.x)),
          to: Math.max(timeAt(origin.x), timeAt(spot.x))
        };
      }
    }
  }

  function down(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      if (!touches.size) {
        spread = false;
        if (link) link.measured = null;
      }
      if (selects || link) touches.set(event.pointerId, place(event));
      return move(event);
    }
    if (event.button !== 0 || (!selects && !link)) return;
    selecting = selects && !(event.shiftKey && link);
    origin = corner = place(event);
    if (link) link.measured = null;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function up(event: PointerEvent) {
    if (touches.size) {
      const both = touches.size === 2;
      touches.delete(event.pointerId);
      if (!touches.size) spread = false;
      if (!both) return;
    }
    const done = origin;
    const last = corner;
    origin = corner = null;
    if (!done || !last) return;
    const wide = Math.abs(last.x - done.x) >= LEAST;
    if (selecting) {
      select(wide ? done : null, last);
      return;
    }
    if (!link) return;
    const picked = link.measured;
    if (!wide || link.drag === 'zoom') link.measured = null;
    if (wide && picked && link.drag === 'zoom') link.zoomTo(picked.from, picked.to);
  }

  function select(a: { x: number; y: number } | null, b: { x: number; y: number }) {
    if (!a) {
      selection = null;
      return onselect?.(null);
    }
    const first = columnAt(timeAt(Math.min(a.x, b.x)))?.x ?? timeAt(Math.min(a.x, b.x));
    const last = columnAt(timeAt(Math.max(a.x, b.x)))?.x ?? timeAt(Math.max(a.x, b.x));
    const low = bounds[rowAt(Math.max(a.y, b.y))];
    const high = bounds[rowAt(Math.min(a.y, b.y)) + 1];
    const inside = cells.filter((item) => item.x >= first && item.x <= last);
    selection = {
      from: first,
      to: last + step,
      low,
      high,
      count: inside
        .filter((item) => item.low >= low && item.high <= high)
        .reduce((sum, item) => sum + item.count, 0),
      total: inside.reduce((sum, item) => sum + item.count, 0)
    };
    onselect?.(selection);
  }

  function leave() {
    if (origin) return;
    row = null;
    point(null);
  }

  function keydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape' && (selection || at !== null)) {
      event.preventDefault();
      event.stopPropagation();
      if (!selection) return leave();
      selection = null;
      return onselect?.(null);
    }
    const inside = columns.filter((column) => column.x >= from && column.x < to);
    if (!inside.length) return;
    const last = inside.length - 1;
    const here = current ? inside.indexOf(current) : -1;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const by = event.key === 'ArrowUp' ? 1 : -1;
      row = row === null ? (by > 0 ? 0 : rows - 1) : Math.min(rows - 1, Math.max(0, row + by));
      if (here < 0) point(inside[last].x + step / 2);
      return;
    }
    const next = {
      ArrowRight: here < 0 ? 0 : Math.min(last, here + 1),
      ArrowLeft: here < 0 ? last : Math.max(0, here - 1),
      Home: 0,
      End: last
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    point(inside[next].x + step / 2);
  }

  function probe(el: HTMLElement) {
    const observer = new ResizeObserver(() => {
      charWidth = el.offsetWidth / 10 || charWidth;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }
</script>

<figure class="chart {className}" aria-label={label} aria-busy={status === 'loading' || undefined}>
  <div
    class="plot"
    data-plot
    style:height="{height}px"
    bind:clientWidth={() => width, (next) => (width = next || width)}
  >
    <span class="probe" aria-hidden="true" {@attach probe}>0000000000</span>
    <span class="sample" bind:this={sample} aria-hidden="true"></span>
    {#if width > 0}
      <canvas
        bind:this={canvas}
        aria-hidden="true"
        style:left="{gutter}px"
        style:width="{plot}px"
        style:height="{bottom + EDGE}px"
      ></canvas>
      <svg {width} {height} aria-hidden="true" in:appear>
        {#each labels as item (item.value)}
          <text class="axis" x="0" y={rowY(item.i)} dominant-baseline="middle">{item.text}</text>
        {/each}
        <g transform="translate({gutter} 0)">
          {#each lines as line (line.name)}
            <path class="halo" d={line.d} />
            <path class="line" class:line--dashed={line.name === 'p50'} d={line.d} />
          {/each}
          {#each marks as mark (mark.key)}
            <g style:--mark="var(--status-{mark.tone ?? 'neutral'}-solid)" in:appear out:vanish>
              <line class="event" x1={sx(mark.t)} x2={sx(mark.t)} y1={TOP - 4} y2={bottom} />
              <rect
                class="event-head"
                x={sx(mark.t) - 4}
                y={TOP - 8}
                width="8"
                height="8"
                rx="1"
                transform="rotate(45 {sx(mark.t)} {TOP - 4})"
              />
            </g>
          {/each}
          {#if current && row !== null && !origin}
            {@const over = across(sx(current.x), sx(current.x + step) - sx(current.x))}
            <rect
              class="cell"
              x={over.left}
              y={rowY(row + 1)}
              width={over.width}
              height={rowY(row) - rowY(row + 1)}
              rx="2"
            />
          {/if}
          {#if box}
            <rect
              class="picked"
              x={box.x}
              y={box.y}
              width={box.width}
              height={box.height}
              in:appear
              out:vanish
            />
          {/if}
          {#if cross !== null}
            <line class="cross" x1={cross} x2={cross} y1={TOP} y2={bottom} in:appear out:vanish />
          {/if}
          {#each ticks as tick (tick.t)}
            {#if tick.x > 12 && tick.x < plot - 12}
              <text
                class="axis axis--time"
                class:axis--under={cross !== null && Math.abs(tick.x - cross) < nowWidth / 2 + 24}
                x={tick.at}
                y={height - 6}
                text-anchor="middle"
                in:appear
                out:vanish>{tick.text}</text
              >
            {/if}
          {/each}
        </g>
      </svg>
      <div class="field" style:left="{gutter}px" style:width="{plot}px">
        {#if cross !== null}
          <span
            class="now"
            style:width="{nowWidth}px"
            style:transform="translateX({Math.min(
              Math.max(cross - nowWidth / 2, 0),
              Math.max(-gutter, plot - nowWidth)
            )}px)"
            in:appear
            out:vanish>{now}</span
          >
        {/if}
        <div
          class="hit"
          role="slider"
          tabindex="0"
          aria-label="Time on {label}"
          aria-describedby="{uid}-summary"
          aria-valuemin={from}
          aria-valuemax={to}
          aria-valuenow={at ?? to}
          aria-valuetext={spoken}
          style:height="{bottom}px"
          onpointermove={move}
          onpointerdown={down}
          onpointerup={up}
          onpointercancel={() => {
            touches.clear();
            spread = false;
            origin = corner = null;
            if (link) link.measured = null;
            leave();
          }}
          onpointerleave={leave}
          ondblclick={() => link?.reset()}
          onkeydown={keydown}
          onblur={leave}
        ></div>
        {#if link?.resets}<ChartReset onclick={link.reset} />{/if}
        {#if tip.length && cross !== null && (own !== null || !link)}<ChartTip
            rows={tip}
            at={cross}
            {plot}
          />{/if}
      </div>
    {/if}
    <ChartNotice {status} {onretry} empty={filled ? undefined : empty} foot={AXIS} shape="grid" />
  </div>
  <p class="summary" id="{uid}-summary">{summary}</p>
  <div class="key" class:key--none={!filled} aria-hidden="true">
    {#each lines as line (line.name)}
      <span class="named"
        ><span class="dash" class:dash--dashed={line.name === 'p50'}></span>{line.name}</span
      >
    {/each}
    <span class="ramp">
      <span>0</span>
      <span class="steps"
        >{#each Array.from({ length: 6 }, (_, i) => heat(i * 2.2)) as color, i (i)}<span
            style:background={color}
          ></span>{/each}</span
      >
      <span>{formatCount(most)} {unit}</span>
    </span>
  </div>
</figure>

<style>
  .chart {
    --heat: light-dark(#1f6fd0, #3e8dec);
    --heat-ground: var(--chart-ground, var(--bg-surface));
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--gap-control);
    width: 100%;
    min-width: 0;
    margin: 0;
    font-size: var(--text-micro);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-micro);
    --rond: var(--rond-data);
  }
  .plot {
    position: relative;
    min-width: 0;
    user-select: none;
  }
  svg {
    position: absolute;
    inset: 0;
    display: block;
    overflow: visible;
    pointer-events: none;
  }
  canvas {
    position: absolute;
    top: 0;
  }
  .probe {
    position: absolute;
    visibility: hidden;
    font-weight: var(--weight-medium);
  }
  .sample {
    display: none;
  }
  .axis {
    fill: var(--text-faint);
    font-weight: var(--weight-medium);
  }
  .axis--time {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .axis--under {
    opacity: 0;
  }
  .line,
  .halo {
    fill: none;
    stroke: var(--text-default);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }
  .halo {
    stroke: var(--heat-ground);
    stroke-width: 4;
    opacity: 0.7;
  }
  .line--dashed {
    stroke-dasharray: 4 3;
  }
  .event {
    stroke: var(--mark);
    stroke-dasharray: 2 3;
  }
  .event-head {
    fill: var(--mark);
  }
  .cell {
    fill: none;
    stroke: var(--text-default);
    stroke-width: 1.5;
  }
  .picked {
    fill: color-mix(in oklab, var(--text-default) 10%, transparent);
    stroke: var(--text-default);
    stroke-width: 1;
    shape-rendering: crispEdges;
  }
  .cross {
    stroke: color-mix(in oklab, var(--text-default) 45%, transparent);
    shape-rendering: crispEdges;
  }
  .field {
    position: absolute;
    top: 0;
    bottom: 0;
  }
  .now {
    position: absolute;
    bottom: 0;
    left: 0;
    height: 1.25rem;
    border-radius: var(--radius-mark-sm);
    corner-shape: var(--corner-capsule);
    background: var(--text-default);
    color: var(--bg-surface);
    font-weight: var(--weight-medium);
    line-height: var(--lh-callout);
    text-align: center;
    white-space: nowrap;
    pointer-events: none;
  }
  .hit {
    position: absolute;
    inset: 0 0 auto;
    cursor: crosshair;
    touch-action: pan-y;
  }
  .hit:focus-visible {
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .summary {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .key,
  .named,
  .ramp {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
  }
  .key {
    flex-wrap: wrap;
    gap: var(--space-1) var(--gap-card);
    min-height: 1.5rem;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .key--none {
    visibility: hidden;
  }
  .dash {
    width: 1rem;
    height: 2px;
    background: var(--text-default);
  }
  .dash--dashed {
    background: repeating-linear-gradient(90deg, var(--text-default) 0 4px, transparent 4px 6px);
  }
  .ramp {
    margin-left: auto;
  }
  .steps {
    display: flex;
    gap: 1px;
  }
  .steps > span {
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 2px;
  }
</style>
