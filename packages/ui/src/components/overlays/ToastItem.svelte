<script lang="ts">
  import './overlays.css';
  import { onMount, untrack } from 'svelte';
  import { FADE, tempo } from '../../tokens/springs';
  import { carryOn, peek, swipe, type Carried, type SwipeSide } from '../../motion/index';
  import type { ToastColor } from '../../contracts';
  import Glyph, { type GlyphName } from './Glyph.svelte';
  import Spinner from './Spinner.svelte';
  import { Spring, shake } from './motion.svelte';
  import { TOAST_HEIGHT, TOAST_SHRINK, TOAST_WIDTH } from './stack';
  import { TOAST_DURATION } from './toast';
  import type { Toast, ToastLook, ToastSource } from './types';
  import { tip } from './tip.svelte';

  let {
    toast,
    store,
    look = 'capsule',
    expand,
    align,
    stackHovered,
    urgent = false,
    offset = 0,
    tucked = false,
    depth = 0,
    leaves = undefined,
    cover = undefined,
    settled = false,
    room = Infinity,
    onheight = undefined,
    onwidth = undefined,
    ongone = undefined,
    onrelease = undefined
  }: {
    toast: Toast;
    store: ToastSource;
    look?: ToastLook;
    expand: 'top' | 'bottom';
    align: 'left' | 'center' | 'right';
    stackHovered: boolean;
    urgent?: boolean;
    offset?: number;
    tucked?: boolean;
    depth?: number;
    leaves?: 'edge' | 'stack';
    cover?: number;
    settled?: boolean;
    room?: number;
    onheight?: (height: number) => void;
    onwidth?: (width: number) => void;
    ongone?: () => void;
    onrelease?: () => void;
  } = $props();

  const H = TOAST_HEIGHT;
  const ROUND = 16;
  const BLUR = ROUND * 0.5;
  const INSET = 8;
  const TAIL = 14;
  const MIN_OPEN = H * 2.25;
  const TEXT_X = 44;
  const TEXT_END = 20;
  const PAD = 12;
  const DESC_TOP = 38;
  const OPEN_MAX = 300;
  const CLOSE = 28;
  const EXPAND_AFTER = 0.025;
  const SHAKE = 5;

  const ICONS: Record<Exclude<ToastColor, 'loading'>, GlyphName> = {
    success: 'check',
    error: 'error',
    warning: 'warning',
    info: 'info'
  };

  const uid = $props.id();
  let screen = $state(Infinity);
  const width = $derived(Math.min(TOAST_WIDTH, screen, room));
  let ready = $state(false);
  let root = $state<HTMLElement>();
  let drawn = $state<HTMLElement>();
  let hovered = $state(false);
  let focused = $state(false);
  let auto = $state(false);
  let contentH = $state(0);
  let inner = $state<HTMLElement>();
  let content = $state<HTMLElement>();
  let descNatural = $state(0);
  let natural = $state(TOAST_HEIGHT);

  const progress = new Spring(0);
  const pill = new Spring(H);

  type Layer = { key: string; title: string; color: Toast['color'] };
  let current = $state<Layer>({ key: '', title: '', color: 'info' });
  let previous = $state<Layer | null>(null);

  const hasMore = $derived(!!(toast.description || toast.action));
  const loading = $derived(toast.color === 'loading');
  const failed = $derived(toast.color === 'error');
  const life = $derived(
    store.lifetime?.(toast) ?? toast.duration ?? (loading ? 0 : TOAST_DURATION)
  );
  const closable = $derived(life === 0 && !loading);
  const behind = $derived(depth > 0 && !toast.exiting);
  let wasOpen = false;
  const open = $derived.by(() => {
    if (toast.exiting) return untrack(() => wasOpen);
    if (!hasMore || loading || tucked || behind) return false;
    return hovered || focused || (auto && (closable || !stackHovered));
  });

  const openH = $derived(look !== 'tab' ? DESC_TOP + contentH : Math.max(MIN_OPEN, H + contentH));
  const p = $derived(progress.current);
  const height = $derived(H + p * (openH - H));
  const pillW = $derived(Math.max(H, pill.current));
  const pillX = $derived(
    align === 'right' ? width - pillW : align === 'center' ? (width - pillW) / 2 : 0
  );
  const svgH = $derived(hasMore ? openH : H);
  const pillH = $derived(H + p * BLUR * 3);
  const pillR = $derived(H / 2 - p * (H / 2 - ROUND));
  const bodyH = $derived(Math.max(0, p * (openH - H)));
  const single = $derived(look !== 'tab');
  const targetW = $derived(
    Math.min(
      width,
      Math.min(OPEN_MAX, Math.max(pillW, Math.ceil(descNatural) + TEXT_X + TEXT_END + 2))
    )
  );
  const targetX = $derived(
    align === 'right' ? width - targetW : align === 'center' ? (width - targetW) / 2 : 0
  );
  const shapeW = $derived(single ? pillW + p * (targetW - pillW) : pillW);
  const shapeX = $derived(single ? pillX + p * (targetX - pillX) : pillX);
  const shapeR = $derived(single ? H / 2 - p * (H / 2 - (PAD + 12)) : pillR);
  const flushL = $derived(pillX < 0.5);
  const flushR = $derived(pillX + pillW > width - 0.5);
  const filler = $derived(Math.min(ROUND, bodyH));

  const seams = $derived.by(() => {
    const zones: { x: number; y: number; w: number; h: number }[] = [];
    const left = pillX;
    const right = pillX + pillW;
    if (left < 0.5) zones.push({ x: 0, y: H - ROUND / 2, w: ROUND, h: ROUND * 2 });
    else {
      const x = Math.max(ROUND, left - ROUND * 2);
      zones.push({ x, y: H - ROUND * 1.5, w: left + ROUND / 2 - x, h: ROUND * 2 });
    }
    if (right > width - 0.5)
      zones.push({ x: width - ROUND, y: H - ROUND / 2, w: ROUND, h: ROUND * 2 });
    else {
      const end = Math.min(width - ROUND, right + ROUND * 2);
      zones.push({
        x: right - ROUND / 2,
        y: H - ROUND * 1.5,
        w: end - right + ROUND / 2,
        h: ROUND * 2
      });
    }
    return zones;
  });
  const sign = $derived(expand === 'bottom' ? 1 : -1);

  $effect(() => {
    const next = { key: `${toast.color}:${toast.title}`, title: toast.title, color: toast.color };
    untrack(() => {
      if (current.key === next.key) return;
      if (current.key) {
        const outgoing = current;
        previous = outgoing;
        setTimeout(() => {
          if (previous === outgoing) previous = null;
        }, FADE.long * tempo());
      }
      current = next;
    });
  });

  $effect(() => {
    const target = open ? 1 : 0;
    untrack(() => progress.to(target, target === 0 ? 'settle' : 'bounce', !ready));
  });

  $effect(() => {
    const target = open ? openH : H;
    wasOpen = open;
    untrack(() => onheight?.(target));
  });

  $effect(() => {
    const target = open ? Math.max(natural, targetW) : natural;
    untrack(() => onwidth?.(target));
  });

  let route = $state<'edge' | 'stack'>('edge');

  $effect.pre(() => {
    if (toast.exiting) route = untrack(() => leaves) ?? 'edge';
  });

  let speeds: Carried = new Map();

  $effect.pre(() => {
    void [offset, depth, tucked, toast.exiting, ready];
    untrack(() => {
      if (root) speeds = peek(root);
    });
  });

  $effect(() => {
    const exit = tucked || !!toast.exiting;
    void [offset, depth, ready];
    untrack(() => {
      if (root) carryOn(root, speeds, 'bounce', { exit });
    });
  });

  const seen = $derived(ready && !settled && !tucked && !toast.exiting);
  let shaken = false;

  $effect(() => {
    if (!failed) shaken = false;
    if (!failed || !seen || shaken) return;
    shaken = true;
    untrack(() => shake(SHAKE, drawn));
  });

  $effect(() => {
    void toast.version;
    if (!hasMore || loading || tucked) return;
    const expandAt = setTimeout(() => (auto = true), (life || TOAST_DURATION) * EXPAND_AFTER);
    if (closable) return () => clearTimeout(expandAt);
    const collapseAt = setTimeout(() => (auto = false), Math.max(life - 2000, life * 0.5));
    return () => {
      clearTimeout(expandAt);
      clearTimeout(collapseAt);
    };
  });

  const trailing = $derived(closable ? CLOSE - 6 : 0);

  function measurePill() {
    if (!inner) return;
    natural = Math.min(width, inner.scrollWidth + INSET + TAIL + trailing);
    pill.to(behind && cover ? Math.min(width, cover) : natural, 'bounce', !ready);
  }

  $effect(() => {
    if (!inner) return;
    void trailing;
    void width;
    void behind;
    void cover;
    untrack(measurePill);
    const ro = new ResizeObserver(measurePill);
    ro.observe(inner);
    return () => ro.disconnect();
  });

  $effect(() => {
    if (!content) {
      contentH = 0;
      return;
    }
    const el = content;
    const ro = new ResizeObserver(() => (contentH = el.scrollHeight));
    ro.observe(el);
    return () => ro.disconnect();
  });

  onMount(() => {
    screen = document.documentElement.clientWidth - 24;
    measurePill();
    const raf = requestAnimationFrame(() => (ready = true));
    return () => {
      cancelAnimationFrame(raf);
      progress.stop();
      pill.stop();
      ongone?.();
    };
  });

  $effect(() => {
    if (toast.exiting && root?.contains(document.activeElement)) untrack(() => onrelease?.());
  });

  const toEdge = $derived<SwipeSide>(expand === 'top' ? 'down' : 'up');
  const sides = $derived<SwipeSide[]>(
    align === 'center' ? ['left', 'right', toEdge] : [align, toEdge]
  );

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') store.remove(toast.id);
  }
</script>

<div
  bind:this={root}
  class="toast"
  data-ready={ready || undefined}
  data-exiting={toast.exiting ? route : undefined}
  data-behind={behind || undefined}
  data-tucked={tucked || undefined}
  data-held={stackHovered || undefined}
  data-align={align}
  inert={tucked}
  data-edge={expand}
  data-look={look}
  role={urgent ? 'alert' : 'group'}
  aria-label={toast.title}
  tabindex="-1"
  style:--w="{width}px"
  style:--text-x="{TEXT_X}px"
  style:--text-end="{TEXT_END}px"
  style:--h="{height}px"
  style:--offset="{offset}px"
  style:--drop="{open ? openH : H}px"
  style:--depth-scale={1 - depth * TOAST_SHRINK}
  style:--centre="{shapeX + shapeW / 2}px"
  style:--trailing="{trailing}px"
  onpointerenter={() => (hovered = true)}
  onpointerleave={() => (hovered = false)}
  onfocusin={() => (focused = true)}
  onfocusout={() => (focused = false)}
  {onkeydown}
  {@attach swipe({
    sides: () => sides,
    enabled: () => !toast.exiting && !tucked,
    moves: () => drawn,
    ondismiss: () => store.remove(toast.id)
  })}
>
  <div bind:this={drawn} class="drag">
    {#if single}
      <div
        class="plate"
        style:left="{shapeX}px"
        style:width="{shapeW}px"
        style:border-radius="{shapeR}px"
      ></div>
    {/if}
    <div class="canvas" data-edge={expand}>
      <svg {width} height={svgH} viewBox="0 0 {width} {svgH}" aria-hidden="true">
        {#snippet shapes()}
          <rect class="shape" x={pillX} y="0" width={pillW} height={pillH} rx={pillR} />
          {#if hasMore && filler > 0}
            {#if flushL}
              <rect class="shape" x="0" y={H - ROUND} width={ROUND} height={ROUND + filler} />
            {/if}
            {#if flushR}
              <rect
                class="shape"
                x={width - ROUND}
                y={H - ROUND}
                width={ROUND}
                height={ROUND + filler}
              />
            {/if}
          {/if}
          {#if hasMore}
            <rect
              class="shape"
              x="0"
              y={H}
              {width}
              height={bodyH}
              rx={Math.min(ROUND, bodyH / 2)}
              opacity={Math.min(1, p * 3)}
            />
          {/if}
        {/snippet}
        <defs>
          <filter
            id="goo-{uid}"
            filterUnits="userSpaceOnUse"
            x={-BLUR * 2}
            y={-BLUR * 2}
            width={width + BLUR * 4}
            height={svgH + BLUR * 4}
            color-interpolation-filters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation={BLUR} result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -10"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
        {#if !single && hasMore && p > 0.01}
          <clipPath id="seam-{uid}">
            {#each seams as z, i (i)}<rect x={z.x} y={z.y} width={z.w} height={z.h} />{/each}
          </clipPath>
          <g clip-path="url(#seam-{uid})">
            <g filter="url(#goo-{uid})">
              {@render shapes()}
            </g>
          </g>
        {/if}
        {#if !single}{@render shapes()}{/if}
      </svg>
    </div>

    <div
      class="header"
      class:header--single={single}
      data-edge={expand}
      style:left="{single ? shapeX : pillX}px"
      style:max-width="{pillW}px"
      style:transform={single
        ? `translate(${p * (PAD - 8)}px, ${p * (PAD - 8)}px)`
        : `translateY(${p * 3 * sign}px) scale(${1 - p * 0.1})`}
    >
      <div class="stack">
        {#key current.key}
          <div class="layer layer--current" bind:this={inner}>
            {@render face(current)}
          </div>
        {/key}
        {#if previous}
          <div class="layer layer--previous" aria-hidden="true">{@render face(previous)}</div>
        {/if}
      </div>
    </div>

    {#if closable}
      <button
        type="button"
        class="close"
        class:close--single={single}
        data-edge={expand}
        aria-label="Dismiss"
        {@attach tip('Dismiss')}
        style:transform="translateX({(single ? shapeX + shapeW : pillX + pillW) - CLOSE - 4}px)"
        onclick={() => store.remove(toast.id)}
      >
        <Glyph name="close" text="footnote" />
      </button>
    {/if}

    {#if hasMore}
      <div
        class="content"
        class:content--single={single}
        data-edge={expand}
        data-visible={open || undefined}
        style:left={single ? `${targetX}px` : undefined}
        style:width={single ? `${targetW}px` : undefined}
      >
        {#if single && toast.description}
          <span class="measure" aria-hidden="true" bind:clientWidth={descNatural}
            >{toast.description}</span
          >
        {/if}
        <div class="description" bind:this={content}>
          {#if toast.description}<p>{toast.description}</p>{/if}
          {#if toast.action}
            <button
              type="button"
              class="action"
              data-tone={toast.color}
              onclick={() => {
                toast.action?.onClick();
                store.remove(toast.id);
              }}>{toast.action.label}</button
            >
          {/if}
        </div>
      </div>
    {/if}
  </div>
</div>

{#snippet face(layer: Layer)}
  <span class="glyph" data-tone={layer.color} data-icon={layer.color}>
    {#if layer.color === 'loading'}
      <Spinner size={14} />
    {:else}
      <Glyph name={ICONS[layer.color]} text="footnote" weight="semibold" />
    {/if}
  </span>
  <span class="label" data-tone={layer.color} {@attach tip(() => layer.title)}>{layer.title}</span>
{/snippet}

<style>
  .toast {
    --place: calc(var(--offset) * var(--away));
    position: absolute;
    width: var(--w);
    height: var(--h);
    pointer-events: auto;
    touch-action: none;
    outline: none;
    opacity: 0;
    --beyond: calc((var(--drop) + var(--edge, 0.75rem) + var(--space-2)) * var(--away) * -1);
    translate: 0 calc(var(--place) + (var(--beyond) - var(--place)) * var(--motion-move));
    scale: calc(1 - (1 - var(--grow-start)) * var(--motion-move));
    transform-origin: var(--centre) var(--far);
  }
  .toast[data-edge='top'] {
    --away: -1;
    --far: 0;
    bottom: 0;
  }
  .toast[data-edge='bottom'] {
    --away: 1;
    --far: 100%;
    top: 0;
  }
  .toast[data-align='left'] {
    left: 0;
  }
  .toast[data-align='center'] {
    left: calc(var(--w) / -2);
  }
  .toast[data-align='right'] {
    right: 0;
  }
  .toast[data-ready] {
    opacity: 1;
    translate: 0 var(--place);
    scale: var(--depth-scale);
    transition:
      translate calc(var(--spring-bounce-duration) * var(--motion-move)) var(--spring-bounce),
      scale calc(var(--spring-bounce-duration) * var(--motion-move)) var(--spring-bounce),
      opacity var(--fade-in) var(--curve-out);
  }
  .toast[data-ready][data-tucked],
  .toast[data-ready][data-exiting] {
    opacity: 0;
    scale: calc(1 - (1 - var(--grow-start)) * var(--motion-move));
    pointer-events: none;
    transition:
      translate calc(var(--spring-bounce-exit-duration) * var(--motion-move))
        var(--spring-bounce-exit),
      scale calc(var(--spring-bounce-exit-duration) * var(--motion-move)) var(--spring-bounce-exit),
      opacity var(--fade-out) var(--curve-in);
  }
  .toast[data-ready][data-exiting='edge'] {
    translate: 0 calc(var(--place) + (var(--beyond) - var(--place)) * var(--motion-move));
    transition-delay: 0s, 0s, calc(var(--fade-out) * var(--motion-move));
  }
  .toast[data-ready][data-exiting='stack'] {
    transition-delay: 0s, 0s, calc(var(--fade-out) * 0.5 * var(--motion-move));
  }
  .toast[data-ready]:global([data-thrown]) {
    translate: 0 var(--place);
    scale: var(--depth-scale);
    transition-delay: 0s, 0s, calc(var(--fade-out) * 1.5 * var(--motion-move));
  }
  .toast[data-held]:not([data-tucked], [data-exiting], [data-behind])::before {
    content: '';
    position: absolute;
    inset: 0 0 calc(var(--space-3) * -1);
  }
  .toast[data-held][data-edge='top']:not([data-tucked], [data-exiting], [data-behind])::before {
    inset: calc(var(--space-3) * -1) 0 0;
  }

  .drag {
    position: absolute;
    inset: 0;
  }
  .header,
  .close {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .toast[data-behind] :is(.header, .close) {
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--fade-out) var(--curve-in);
  }

  .plate {
    position: absolute;
    top: 0;
    height: var(--h);
    background: var(--toast-fill);
    pointer-events: none;
  }
  .toast:focus-visible .plate {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .canvas {
    position: absolute;
    right: 0;
    left: 0;
    pointer-events: none;
  }
  .plate,
  .canvas {
    filter: drop-shadow(0 0 0.5px color-mix(in oklab, var(--neutral-10) 30%, transparent))
      drop-shadow(0 8px 20px rgb(0 0 0 / 0.16));
  }
  .toast[data-look='tab']:focus-visible .canvas {
    filter: drop-shadow(0 0 1px var(--accent-solid)) drop-shadow(0 0 1px var(--accent-solid));
  }
  .canvas[data-edge='bottom'] {
    top: 0;
  }
  .canvas[data-edge='top'] {
    bottom: 0;
    transform: scaleY(-1);
  }
  .canvas svg {
    display: block;
    overflow: visible;
  }
  .shape {
    fill: var(--toast-fill);
  }

  .header {
    position: absolute;
    z-index: 2;
    display: flex;
    align-items: center;
    height: 40px;
    padding: 0 14px 0 8px;
    overflow: hidden;
    transform-origin: center;
  }
  .header[data-edge='bottom'] {
    top: 0;
  }
  .header[data-edge='top'] {
    bottom: 0;
  }
  .stack {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 100%;
  }
  .layer {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    white-space: nowrap;
  }
  .layer--current {
    animation: face-in var(--fade-long) var(--curve-out) both;
  }
  .layer--previous {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    animation: face-out var(--fade-out) var(--curve-in) forwards;
    pointer-events: none;
  }
  @keyframes face-in {
    from {
      opacity: 0;
      filter: blur(3px);
    }
  }
  @keyframes face-out {
    to {
      opacity: 0;
      filter: blur(3px);
    }
  }

  .glyph {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: var(--space-6);
    height: var(--space-6);
    border-radius: var(--radius-pill);
    color: var(--tone-on);
    background: var(--tone);
  }
  .label {
    max-width: calc(var(--w) - 1.5rem - 0.5rem - 22px - var(--trailing));
    overflow-x: clip;
    text-overflow: ellipsis;
    text-box: trim-both cap alphabetic;
    font-size: var(--text-callout);
    line-height: var(--lh-caption);
    font-weight: var(--weight-medium);
    color: var(--toast-ink);
  }
  .glyph[data-icon='warning'] :global(svg) {
    transform: translateY(-0.5px);
  }
  [data-tone='success'] {
    --tone: var(--toast-success);
    --tone-on: var(--toast-success-on);
  }
  [data-tone='error'] {
    --tone: var(--toast-error);
    --tone-on: var(--toast-error-on);
  }
  [data-tone='warning'] {
    --tone: var(--toast-warning);
    --tone-on: var(--toast-warning-on);
  }
  [data-tone='info'] {
    --tone: var(--toast-info);
    --tone-on: var(--toast-info-on);
  }
  [data-tone='loading'] {
    --tone: var(--toast-loading);
    --tone-on: var(--toast-loading-on);
  }

  .close {
    position: absolute;
    left: 0;
    z-index: 3;
    display: grid;
    place-items: center;
    width: var(--space-6);
    height: var(--space-6);
    margin-block: var(--space-2);
    border: none;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--toast-muted);
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out),
      opacity var(--fade-in) var(--curve-out),
      scale var(--spring-press-duration) var(--spring-press);
  }
  .close:active,
  .action:active {
    scale: calc(1 - 0.04 * var(--motion-move));
  }
  .close:active {
    background: color-mix(in oklab, var(--toast-ink) 14%, transparent);
    color: var(--toast-ink);
  }
  .action:active {
    background: color-mix(in oklab, var(--tone) 40%, transparent);
  }
  .close[data-edge='top'] {
    bottom: 0;
  }
  .close[data-edge='bottom'],
  .close--single[data-edge] {
    top: 0;
    bottom: auto;
  }
  @media (hover: hover) and (pointer: fine) {
    .close:hover {
      background: color-mix(in oklab, var(--toast-ink) 14%, transparent);
      color: var(--toast-ink);
    }
  }
  .close:focus-visible,
  .action:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }

  .content {
    position: absolute;
    left: 0;
    z-index: 1;
    width: 100%;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .content[data-edge='bottom'] {
    top: 40px;
  }
  .content[data-edge='top'] {
    top: 0;
  }
  .content[data-visible] {
    opacity: 1;
    pointer-events: auto;
    transition: opacity var(--fade-long) var(--curve-out) calc(180ms * var(--tempo));
  }
  .measure {
    position: absolute;
    display: inline-block;
    visibility: hidden;
    white-space: nowrap;
    font-size: var(--text-callout);
    pointer-events: none;
  }
  .header--single[data-edge] {
    top: 0;
    bottom: auto;
  }
  .content--single[data-edge] {
    top: 38px;
  }
  .content--single .description {
    gap: var(--space-2);
    padding: 0 var(--text-end) var(--space-3) var(--text-x);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .description {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    color: var(--toast-muted);
    overflow-wrap: anywhere;
  }
  .action {
    display: flex;
    align-items: center;
    justify-content: center;
    height: var(--control-sm);
    padding: 0 var(--control-pad-sm);
    border: none;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--tone) 28%, transparent);
    color: var(--toast-ink);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      scale var(--spring-press-duration) var(--spring-press);
  }
  @media (hover: hover) and (pointer: fine) {
    .action:hover {
      background: color-mix(in oklab, var(--tone) 40%, transparent);
    }
  }
</style>
