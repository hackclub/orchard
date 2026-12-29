<script lang="ts">
  import { untrack } from 'svelte';
  import { runsOf } from './chart';
  import { appear, ChartMotion, vanish, type Frame } from './chart-motion.svelte';
  import ChartTip from './ChartTip.svelte';
  import DeltaChip from './DeltaChip.svelte';
  import { shapeOf } from './sparkline';
  import type { SparklineProps } from './types';

  let {
    values,
    variant = 'area',
    tone = 'neutral',
    color = undefined,
    height = 24,
    label = undefined,
    interactive = false,
    format = String,
    formatIndex = undefined,
    onscrub = undefined,
    markers = false,
    band = undefined,
    previous = undefined,
    base = undefined,
    delta = false,
    better = 'neither',
    live = false,
    class: className = ''
  }: SparklineProps = $props();

  const W = 100;

  let index = $state<number | null>(null);
  let width = $state(0);

  let start = 0;
  let before: readonly (number | null)[] = [];

  const last = $derived(values.length - 1);
  const barred = $derived(variant === 'bar' || variant === 'winloss');
  const plain = $derived(
    variant === 'area' && !markers && !band && !previous && !delta && !live && !color
  );
  const shape = $derived(shapeOf(height, plain));
  const pad = $derived((shape.pad / height) * 100);
  const zero = $derived(base ?? 0);

  const bounds = $derived.by(() => {
    const known = [...values, ...(previous ?? []), ...(band ?? [])].filter(
      (value) => value !== null
    );
    if (variant === 'bar') known.push(zero);
    const min = Math.min(...known);
    const range = Math.max(...known) - min;
    return { min, range };
  });

  const heightOf = (value: number) => {
    if (variant === 'winloss') return value > zero ? 1 : value < zero ? 0 : 0.5;
    const { min, range } = bounds;
    return range ? (value - min) / range : value ? 0.5 : 0;
  };

  const layerOf = (id: string, items: readonly (number | null)[], from: number) => ({
    id,
    points: items.map((value, i) => ({
      x: from + i,
      y: value,
      low: 0,
      high: value === null ? 0 : heightOf(value)
    }))
  });

  const frame = $derived.by((): Frame => {
    if (values !== before) {
      start += shifted(before, values);
      before = values;
    }
    const from = start;
    return {
      from,
      to: from + Math.max(1, last),
      max: 1,
      step: 1,
      layers: [
        layerOf('values', values, from),
        ...(previous ? [layerOf('before', previous, from)] : [])
      ]
    };
  });
  const motion = new ChartMotion(() => frame);

  const sy = (high: number) => 100 - pad - high * (100 - pad * 2);
  const spotsOf = (at: number) => {
    const { from, to, layers } = motion.view;
    const slot = barred ? 1 : 0;
    const span = Math.max(1e-6, to - from + slot);
    return (layers[at]?.points ?? []).map((point) => ({
      x: last > 0 || barred ? ((point.x - from + slot / 2) / span) * W : W / 2,
      y: point.y === null ? null : sy(point.high)
    }));
  };
  const spots = $derived(spotsOf(0));

  const lineOf = (all: { x: number; y: number | null }[]) =>
    runsOf(all, Infinity)
      .map((run) =>
        run.length === 1
          ? `M${run[0].x - 0.5},${run[0].y}h1`
          : `M${run.map((spot) => `${spot.x},${spot.y}`).join('L')}`
      )
      .join('');
  const line = $derived(barred ? '' : lineOf(spots));
  const ghost = $derived(previous ? lineOf(spotsOf(1)) : '');
  const area = $derived(
    variant !== 'area' || !shape.area
      ? ''
      : runsOf(spots, Infinity)
          .filter((run) => run.length > 1)
          .map(
            (run) =>
              `M${run[0].x},100L${run.map((spot) => `${spot.x},${spot.y}`).join('L')}L${run[run.length - 1].x},100Z`
          )
          .join('')
  );

  const bars = $derived.by(() => {
    if (!barred) return [];
    const slot = W / Math.max(1, values.length);
    const roomy = width ? (width / Math.max(1, values.length)) * 0.25 >= 1 : true;
    const wide = slot * (roomy ? 0.75 : 0.9);
    const foot = variant === 'winloss' ? 50 : sy(heightOf(zero));
    return spots.flatMap((spot, i) => {
      if (spot.y === null) return [];
      const value = values[i]!;
      const edge =
        variant === 'winloss' && value !== zero ? (value > zero ? pad : 100 - pad) : spot.y;
      const least = 100 / height;
      const tall = Math.max(least, Math.abs(edge - foot));
      return [
        {
          i,
          x: spot.x - wide / 2,
          y: value === zero ? foot - least / 2 : Math.min(edge, foot),
          width: wide,
          height: tall,
          way: value > zero ? 'up' : value < zero ? 'down' : 'even'
        }
      ];
    });
  });

  const range = $derived(
    band && variant !== 'winloss'
      ? { top: sy(heightOf(band[1])), height: sy(heightOf(band[0])) - sy(heightOf(band[1])) }
      : null
  );

  const wanted = $derived(
    markers === true ? (['min', 'max', 'last'] as const) : markers === false ? [] : markers
  );
  const dots = $derived.by(() => {
    if (variant === 'winloss') return [];
    let low = -1;
    let high = -1;
    let end = -1;
    values.forEach((value, i) => {
      if (value === null) return;
      if (low < 0 || value < values[low]!) low = i;
      if (high < 0 || value > values[high]!) high = i;
      end = i;
    });
    const at = { min: low, max: high, last: end };
    const kinds = live && !wanted.includes('last') ? [...wanted, 'last' as const] : wanted;
    return kinds.flatMap((kind) => {
      const spot = spots[at[kind]];
      return spot && spot.y !== null ? [{ kind, x: spot.x, y: spot.y }] : [];
    });
  });

  const spot = $derived(index === null || index > last ? null : (spots[index] ?? null));
  const at = $derived(spot?.x ?? null);
  const knob = $derived.by(() => {
    if (at === null || !spot || spot.y === null || variant === 'winloss') return null;
    if (barred) return spot.y;
    const next = spots.findIndex((item) => item.x >= at);
    const b = spots[next];
    const a = spots[Math.max(0, next - 1)];
    if (!b || a.y === null || b.y === null) return spot.y;
    return b.x === a.x ? b.y : a.y + (b.y - a.y) * ((at - a.x) / (b.x - a.x));
  });
  const value = $derived(values[index ?? last]);
  const was = $derived(previous?.[index ?? last] ?? null);
  const opening = $derived(
    previous
      ? (previous.findLast((item) => item !== null) ?? null)
      : (values.find((item) => item !== null) ?? null)
  );
  const closing = $derived(values.findLast((item) => item !== null) ?? null);
  const spoken = $derived(
    value == null
      ? 'No data'
      : [
          index !== null && formatIndex ? formatIndex(index) : '',
          format(value),
          was === null ? '' : `before ${format(was)}`
        ]
          .filter(Boolean)
          .join(', ')
  );
  const callout = $derived(!!formatIndex && width >= 64);

  $effect.pre(() => {
    const end = last;
    untrack(() => {
      if (index !== null && index > end) pick(null);
    });
  });

  function shifted(old: readonly (number | null)[], next: readonly (number | null)[]) {
    if (old.length < 3 || old.length !== next.length) return 0;
    return old.slice(1).every((value, i) => value === next[i]) && old[0] !== next[0] ? 1 : 0;
  }

  function pick(next: number | null) {
    if (next === index) return;
    index = next;
    onscrub?.(next);
  }

  function move(event: PointerEvent) {
    if (last < 1) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    pick(barred ? Math.min(last, Math.floor(share * values.length)) : Math.round(share * last));
  }

  function keydown(event: KeyboardEvent) {
    const at = index ?? last;
    const next = {
      ArrowLeft: Math.max(0, at - 1),
      ArrowRight: Math.min(last, at + 1),
      Home: 0,
      End: last,
      Escape: null
    }[event.key];
    if (next === undefined || last < 1) return;
    if (event.key === 'Escape') {
      if (index === null) return;
      event.stopPropagation();
    }
    event.preventDefault();
    pick(next);
  }
</script>

{#snippet art()}
  {#if range}
    <span class="band" style:top="{range.top}%" style:height="{Math.max(2, range.height)}%"></span>
  {/if}
  <svg viewBox="0 0 {W} 100" preserveAspectRatio="none" aria-hidden="true">
    {#if ghost && !barred}<path class="ghost" d={ghost} />{/if}
    {#if area}<path class="area" d={area} />{/if}
    {#if barred}
      {#each bars as bar (bar.i)}
        <rect
          class="bar"
          class:bar--down={bar.way === 'down'}
          class:bar--even={bar.way === 'even'}
          class:bar--on={index === bar.i}
          x={bar.x}
          y={bar.y}
          width={bar.width}
          height={bar.height}
        />
      {/each}
    {:else}
      <path class="line" d={line} />
    {/if}
  </svg>
  {#each dots as dot (dot.kind)}
    <span
      class="mark mark--{dot.kind}"
      class:mark--live={live && dot.kind === 'last'}
      data-motion={live && dot.kind === 'last' ? 'progress' : undefined}
      style:left="{dot.x}%"
      style:top="{dot.y}%"
    ></span>
  {/each}
  {#if at !== null}
    <span class="pick" in:appear out:vanish>
      {#if !barred}<span class="rest" style:left="{at}%"></span>{/if}
      <span class="cross" style:left="{at}%"></span>
      {#if knob !== null}
        <span class="knob" style:left="{at}%" style:top="{knob}%"></span>
      {/if}
    </span>
    {#if callout && index !== null}
      <ChartTip
        at={(at / 100) * width}
        plot={width}
        top={height + 6}
        heading={formatIndex?.(index)}
        rows={[
          {
            kind: 'series',
            name: 'Value',
            value: value == null ? 'No data' : format(value),
            color: 'var(--spark)'
          },
          ...(was === null
            ? []
            : [
                {
                  kind: 'before' as const,
                  name: 'Before',
                  value: format(was),
                  color: 'var(--spark)'
                }
              ])
        ]}
      />
    {/if}
  {/if}
{/snippet}

{#snippet spark()}
  {#if interactive}
    <div
      class="spark spark--{tone} spark--live {delta ? '' : className}"
      style:height="{height}px"
      style:--weight="{shape.stroke}px"
      style:--dot="{shape.dot * 2}px"
      style:--spark={color}
      bind:clientWidth={width}
      role="slider"
      tabindex="0"
      aria-label={label ?? 'Values'}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, last)}
      aria-valuenow={index ?? Math.max(0, last)}
      aria-valuetext={spoken}
      onpointerdown={move}
      onpointermove={move}
      onpointerleave={() => pick(null)}
      onpointercancel={() => pick(null)}
      onblur={() => pick(null)}
      onkeydown={keydown}
    >
      {@render art()}
    </div>
  {:else}
    <div
      class="spark spark--{tone} {delta ? '' : className}"
      style:height="{height}px"
      style:--weight="{shape.stroke}px"
      style:--dot="{shape.dot * 2}px"
      style:--spark={color}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    >
      {@render art()}
    </div>
  {/if}
{/snippet}

{#if delta}
  <div class="with {className}">
    {@render spark()}
    <DeltaChip
      value={index === null ? closing : (value ?? null)}
      previous={index === null ? opening : previous ? was : opening}
      {format}
      {better}
      size={height < 20 ? 'sm' : 'md'}
    />
  </div>
{:else}
  {@render spark()}
{/if}

<style>
  .with {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    width: 100%;
    min-width: 0;
  }
  .spark {
    --ground: var(--spark-ground, var(--bg-surface));
    position: relative;
    flex: 1;
    width: 100%;
    min-width: 0;
  }
  :where(.spark) {
    --spark: var(--accent-7);
  }
  :where(.spark--neutral) {
    --spark: var(--neutral-8);
  }
  :where(.spark--success) {
    --spark: var(--green-7);
  }
  :where(.spark--warning) {
    --spark: var(--status-warning-solid);
  }
  :where(.spark--error) {
    --spark: var(--red-7);
  }
  .spark--live {
    touch-action: pan-y;
  }
  .spark:focus-visible {
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  svg {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .area {
    fill: var(--spark);
    opacity: 0.1;
  }
  .line,
  .ghost {
    fill: none;
    stroke: color-mix(in oklab, var(--spark) var(--line-strength), var(--text-default));
    stroke-width: var(--weight);
    stroke-linejoin: round;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  .ghost {
    stroke-dasharray: 1 4;
    opacity: 0.6;
  }
  .bar {
    fill: var(--spark);
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .bar--down {
    fill: var(--red-7);
  }
  .bar--even {
    fill: var(--neutral-7);
  }
  svg:has(.bar--on) .bar:not(.bar--on) {
    opacity: 0.35;
  }
  .band {
    position: absolute;
    right: 0;
    left: 0;
    border-radius: 2px;
    background: color-mix(in oklab, var(--text-default) 9%, transparent);
  }
  .mark {
    position: absolute;
    width: var(--dot);
    height: var(--dot);
    border-radius: 50%;
    background: var(--spark);
    box-shadow: 0 0 0 1px var(--ground);
    translate: -50% -50%;
    pointer-events: none;
  }
  .mark--min,
  .mark--max {
    background: var(--ground);
    box-shadow: inset 0 0 0 1.5px var(--spark);
  }
  .mark--live::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--spark);
    animation: beat 1.8s ease-out infinite;
  }
  @keyframes beat {
    from {
      opacity: 0.5;
    }
    to {
      opacity: 0;
      transform: scale(calc(1 + 1.75 * var(--motion-move)));
    }
  }
  .pick {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .rest {
    position: absolute;
    top: -2px;
    right: -2px;
    bottom: -2px;
    background: color-mix(in oklab, var(--ground) 66%, transparent);
  }
  .cross {
    position: absolute;
    top: -2px;
    bottom: -2px;
    width: 1px;
    background: color-mix(in oklab, var(--spark) 50%, transparent);
    translate: -50% 0;
  }
  .knob {
    position: absolute;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--spark);
    box-shadow: 0 0 0 2px var(--ground);
    translate: -50% -50%;
  }
</style>
