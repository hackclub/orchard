<script lang="ts">
  import { untrack } from 'svelte';
  import { runsOf } from './chart';
  import { appear, ChartMotion, Follower, vanish, type Frame } from './chart-motion.svelte';
  import type { SparklineProps } from './types';

  let {
    values,
    tone = 'neutral',
    height = 24,
    label = undefined,
    interactive = false,
    format = String,
    onscrub = undefined,
    class: className = ''
  }: SparklineProps = $props();

  const W = 100;
  const H = 40;
  const PAD = 3;

  let index = $state<number | null>(null);

  let start = 0;
  let before: readonly (number | null)[] = [];

  const last = $derived(values.length - 1);
  const frame = $derived.by((): Frame => {
    const known = values.filter((value) => value !== null);
    const min = Math.min(...known);
    const range = Math.max(...known) - min;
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
        {
          id: 'values',
          points: values.map((value, i) => {
            const high = value === null ? 0 : range ? (value - min) / range : value ? 0.5 : 0;
            return { x: from + i, y: value, low: 0, high };
          })
        }
      ]
    };
  });
  const motion = new ChartMotion(() => frame);
  const spots = $derived.by(() => {
    const { from, to, layers } = motion.view;
    return layers[0].points.map((point) => ({
      x: last > 0 ? ((point.x - from) / Math.max(1e-6, to - from)) * W : W / 2,
      y: point.y === null ? null : H - PAD - point.high * (H - PAD * 2)
    }));
  });
  const runs = $derived(runsOf(spots, Infinity));
  const line = $derived(
    runs
      .map((run) =>
        run.length === 1
          ? `M${run[0].x - 0.5},${run[0].y}h1`
          : `M${run.map((spot) => `${spot.x},${spot.y}`).join('L')}`
      )
      .join('')
  );
  const area = $derived(
    runs
      .filter((run) => run.length > 1)
      .map(
        (run) =>
          `M${run[0].x},${H}L${run.map((spot) => `${spot.x},${spot.y}`).join('L')}L${run[run.length - 1].x},${H}Z`
      )
      .join('')
  );
  const spot = $derived(index === null || index > last ? null : (spots[index] ?? null));
  const follower = new Follower(() => spot?.x ?? null);
  const at = $derived(spot === null ? null : (follower.current ?? spot.x));
  const knob = $derived.by(() => {
    if (at === null || !spot || spot.y === null) return null;
    const next = spots.findIndex((item) => item.x >= at);
    const b = spots[next];
    const a = spots[Math.max(0, next - 1)];
    if (!b || a.y === null || b.y === null) return spot.y;
    return b.x === a.x ? b.y : a.y + (b.y - a.y) * ((at - a.x) / (b.x - a.x));
  });
  const value = $derived(values[index ?? last]);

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
    pick(Math.round(share * last));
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
    event.preventDefault();
    pick(next);
  }
</script>

{#snippet art()}
  <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">
    <path class="area" d={area} />
    <path class="line" d={line} />
  </svg>
  {#if at !== null}
    <span class="pick" in:appear out:vanish>
      <span class="rest" style:left="{at}%"></span>
      <span class="cross" style:left="{at}%"></span>
      {#if knob !== null}
        <span class="knob" style:left="{at}%" style:top="{(knob / H) * 100}%"></span>
      {/if}
    </span>
  {/if}
{/snippet}

{#if interactive}
  <div
    class="spark spark--{tone} spark--live {className}"
    style:height="{height}px"
    role="slider"
    tabindex="0"
    aria-label={label ?? 'Values'}
    aria-valuemin={0}
    aria-valuemax={Math.max(0, last)}
    aria-valuenow={index ?? Math.max(0, last)}
    aria-valuetext={value == null ? 'No data' : format(value)}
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
    class="spark spark--{tone} {className}"
    style:height="{height}px"
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : 'true'}
  >
    {@render art()}
  </div>
{/if}

<style>
  .spark {
    --spark: var(--accent-7);
    --ground: var(--spark-ground, var(--bg-surface));
    position: relative;
    width: 100%;
    min-width: 0;
  }
  .spark--neutral {
    --spark: var(--neutral-8);
  }
  .spark--success {
    --spark: var(--green-7);
  }
  .spark--warning {
    --spark: var(--amber-7);
  }
  .spark--error {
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
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .area {
    fill: var(--spark);
    opacity: 0.1;
  }
  .line {
    fill: none;
    stroke: var(--spark);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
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
