<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import '../forms/internal/controls.css';
  import { tick, untrack } from 'svelte';
  import { Plus } from '@lucide/svelte';
  import { tempo } from '../../tokens/springs';
  import RowBones from '../content/RowBones.svelte';
  import { Spring, motionLevel, springTiming } from '../overlays/motion.svelte';
  import { lift as raise, press } from '../../motion/index';
  import type { LiquidNewButtonProps } from './types';

  let {
    items,
    label = 'New',
    loading = false,
    empty = 'Nothing to add',
    onSelect = undefined,
    onIntent = undefined
  }: LiquidNewButtonProps = $props();

  const BLUR = 8;
  const NECK = 8;
  const GAP = 8;
  const DROP = 0.7;
  const SWALLOW_AT = 0.05;
  const BULGE = 'scale(1.03, 1.06)';
  const BURST_SCALE = 0.4;
  const BURST_TRAVEL = 0.6;
  const RETRACT_LAG = 50;

  const uid = $props.id();
  let root = $state<HTMLElement>();
  let trigger = $state<HTMLButtonElement>();
  let matter = $state<HTMLElement>();
  let sheet = $state<HTMLElement>();
  let open = $state(false);
  let tier = $state<'full' | 'reduced' | 'off'>('full');
  let box = $state({ bw: 72, bh: 32, w: 256, h: 200, rt: 10, r: 18 });

  const p = new Spring(0);
  const fade = new Spring(0);

  const full = $derived(tier === 'full');
  const s = $derived(full ? Math.max(0, p.current) : 1);
  const drawn = $derived(open || (full ? p.current > 0.002 : fade.current > 0.002));
  const tint = $derived(full ? 1 - ramp(0.12, 0.55, s) : 1 - fade.current);
  const veil = $derived(full ? 1 : fade.current);
  const lift = $derived(ramp(0.05, 0.6, s));

  function ramp(a: number, b: number, x: number) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function mix(a: number, b: number, t: number) {
    return a + (b - a) * t;
  }

  const geo = $derived.by(() => {
    const { bw, bh, w, h, rt, r } = box;
    const over = Math.max(0, s - 1);
    const cx = w - bw / 2;
    const drop = bw * DROP;
    const spread = ramp(0.3, 0.95, s);
    const hang = NECK * Math.sin(Math.PI * Math.min(1, s / 0.85));
    const gap = GAP * ramp(0.2, 0.9, s);
    const left = mix(cx - drop / 2, 0, spread) - over * w * 0.2;
    const right = mix(cx + drop / 2, w, spread);
    const top = bh + gap + hang - bh * 0.6 * (1 - ramp(0.05, 0.35, s));
    const bottom = bh + gap + h * Math.pow(Math.min(s, 1), 1.25) + over * h * 0.3;
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);
    return {
      tab: { x: w - bw, y: 0, w: bw, h: bh + (gap + r + rt) * ramp(0.7, 0.95, s), r: rt },
      body: { x: left, y: top, w: width, h: height, r: Math.min(r, width / 2, height / 2) },
      zone: { x: w - bw - r * 2, y: bh - r, w: bw + r * 2 + 2, h: NECK + r * 2.5 }
    };
  });

  const clip = $derived.by(() => {
    const { bh, w, h } = box;
    const b = geo.body;
    const t = Math.max(0, b.y - bh - GAP);
    const l = Math.max(0, b.x);
    const rr = Math.max(0, w - (b.x + b.w));
    const bb = Math.max(0, bh + GAP + h - (b.y + b.h));
    return `inset(${t}px ${rr}px ${bb}px ${l}px round ${b.r}px)`;
  });

  const svgH = $derived(box.bh + GAP + box.h * 1.4);

  function measure() {
    if (!trigger || !matter || !sheet || !root) return;
    const cs = getComputedStyle(root);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const scale = parseFloat(cs.getPropertyValue('--corner-scale')) || 1;
    box = {
      bw: parseFloat(getComputedStyle(trigger).width) || trigger.offsetWidth,
      bh: trigger.offsetHeight,
      w: matter.offsetWidth,
      h: sheet.offsetHeight,
      rt: Math.min(
        trigger.offsetHeight / 2,
        parseFloat(cs.getPropertyValue('--radius-control')) * rem || 18
      ),
      r: parseFloat(getComputedStyle(sheet).borderTopLeftRadius) / scale || 22
    };
  }

  $effect(() => {
    if (!open || !sheet) return;
    const resize = new ResizeObserver(measure);
    resize.observe(sheet);
    return () => resize.disconnect();
  });

  function options() {
    return sheet ? [...sheet.querySelectorAll<HTMLElement>('[role="menuitem"]')] : [];
  }

  let rows: (Animation | null)[] = [];

  function live(el: HTMLElement) {
    const cs = getComputedStyle(el);
    return { transform: cs.transform === 'none' ? 'none' : cs.transform, opacity: cs.opacity };
  }

  function burst(opening: boolean) {
    const els = options();
    const from = els.map((el, i) => (rows[i] ? live(el) : null));
    for (const a of rows) a?.cancel();
    rows = [];
    if (!full || !trigger) return;
    const t = trigger.getBoundingClientRect();
    const ox = t.left + t.width / 2;
    const oy = t.top + t.height / 2;
    rows = els.map((el, i) => {
      const r = el.getBoundingClientRect();
      el.style.transformOrigin = `${ox - r.left}px 50%`;
      const away = `translateY(${(oy - (r.top + r.height / 2)) * BURST_TRAVEL}px) scale(${BURST_SCALE})`;
      const start = from[i];
      const frames: Keyframe[] = opening
        ? [
            start ?? { transform: away, opacity: 0 },
            { opacity: start?.opacity ?? 0, offset: 0.25 },
            { opacity: 1, offset: 0.7 },
            { transform: 'none', opacity: 1 }
          ]
        : [
            start ?? { transform: 'none', opacity: 1 },
            { opacity: start?.opacity ?? 1, offset: 0.15 },
            { transform: away, opacity: 0 }
          ];
      const anim = el.animate(frames, {
        ...springTiming(opening ? 'pop' : 'settle'),
        fill: 'both'
      });
      anim.onfinish = () => {
        if (!opening || !open) return;
        anim.cancel();
        rows[i] = null;
      };
      return anim;
    });
  }

  let swallowed = true;
  let pop: Animation | null = null;

  function swallow() {
    if (!trigger) return;
    pop?.cancel();
    const el = trigger;
    const gulp = el.animate([{ transform: 'none' }, { transform: BULGE }], {
      ...springTiming('press'),
      fill: 'forwards'
    });
    pop = gulp;
    gulp.onfinish = () => {
      if (pop !== gulp) return;
      const settle = el.animate(
        [{ transform: BULGE }, { transform: 'none' }],
        springTiming('bounce')
      );
      gulp.cancel();
      pop = settle;
      settle.onfinish = () => {
        if (pop === settle) pop = null;
      };
    };
  }

  $effect(() => {
    const v = p.current;
    untrack(() => {
      if (open || swallowed || !full || v > SWALLOW_AT) return;
      swallowed = true;
      swallow();
    });
  });

  let retract: ReturnType<typeof setTimeout> | undefined;

  function drive(target: 0 | 1) {
    clearTimeout(retract);
    if (tier === 'full') {
      fade.to(target, 'glide', true);
      if (target) p.to(1, 'bounce');
      else retract = setTimeout(() => p.to(0, 'settle'), RETRACT_LAG * tempo());
    } else if (tier === 'reduced') {
      p.to(target, 'glide', true);
      fade.to(target, 'glide');
    } else {
      p.to(target, 'glide', true);
      fade.to(target, 'glide', true);
    }
  }

  function show(focus: 'first' | 'last' | 'menu') {
    if (open) return;
    onIntent?.();
    tier = motionLevel();
    measure();
    pop?.cancel();
    pop = null;
    open = true;
    swallowed = false;
    drive(1);
    burst(true);
    tick().then(() => {
      const list = options();
      const target = focus === 'menu' ? sheet : (list.at(focus === 'first' ? 0 : -1) ?? sheet);
      target?.focus({ preventScroll: true });
    });
  }

  function hide(refocus: boolean) {
    if (!open) return;
    tier = motionLevel();
    open = false;
    drive(0);
    burst(false);
    if (refocus) trigger?.focus({ preventScroll: true });
  }

  function select(id: string) {
    onSelect?.(id);
    hide(true);
  }

  function onTriggerClick(e: MouseEvent) {
    if (open) hide(e.detail === 0);
    else show(e.detail === 0 ? 'first' : 'menu');
  }

  function onTriggerKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const edge = e.key === 'ArrowDown' ? 'first' : 'last';
    if (!open) return show(edge);
    const list = options();
    (edge === 'first' ? list[0] : list[list.length - 1])?.focus({ preventScroll: true });
  }

  function onSheetKey(e: KeyboardEvent) {
    if (e.key === 'Tab') {
      hide(true);
      return;
    }
    const list = options();
    if (list.length === 0) return;
    const at = list.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % list.length;
    else if (e.key === 'ArrowUp')
      next = at < 0 ? list.length - 1 : (at - 1 + list.length) % list.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      const key = e.key.toLowerCase();
      const order = [...list.slice(at + 1), ...list.slice(0, at + 1)];
      const hit = order.find((el) => el.textContent?.trim().toLowerCase().startsWith(key));
      if (hit) next = list.indexOf(hit);
    }
    if (next < 0) return;
    e.preventDefault();
    list[next].focus({ preventScroll: true });
  }

  function onRootKey(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !open) return;
    e.preventDefault();
    e.stopPropagation();
    hide(true);
  }

  function onFocusOut(e: FocusEvent) {
    const next = e.relatedTarget as Node | null;
    if (open && next && !root?.contains(next)) hide(false);
  }

  function onSheetPointerMove(e: PointerEvent) {
    const item = (e.target as Element).closest<HTMLElement>('[role="menuitem"]');
    if (item && document.activeElement !== item) item.focus({ preventScroll: true });
  }

  function onSheetPointerLeave() {
    if (sheet?.contains(document.activeElement) && document.activeElement !== sheet) {
      sheet.focus({ preventScroll: true });
    }
  }

  function guard(node: HTMLElement) {
    node.addEventListener('keydown', onRootKey);
    node.addEventListener('focusout', onFocusOut);
    return () => {
      node.removeEventListener('keydown', onRootKey);
      node.removeEventListener('focusout', onFocusOut);
    };
  }

  $effect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!root?.contains(e.target as Node)) hide(false);
    };
    document.addEventListener('pointerdown', down, true);
    return () => document.removeEventListener('pointerdown', down, true);
  });

  $effect(() => () => {
    clearTimeout(retract);
    for (const a of rows) a?.cancel();
    pop?.cancel();
    p.stop();
    fade.stop();
  });
</script>

{#snippet face()}
  <Icon icon={Plus} text="body" />
  <span class="label">{label}</span>
{/snippet}

{#snippet shapes()}
  <rect
    class="shape"
    x={geo.tab.x}
    y={geo.tab.y}
    width={geo.tab.w}
    height={geo.tab.h}
    rx={geo.tab.r}
  />
  {#if geo.body.h > 0.5}
    <rect
      class="shape"
      x={geo.body.x}
      y={geo.body.y}
      width={geo.body.w}
      height={geo.body.h}
      rx={geo.body.r}
    />
  {/if}
{/snippet}

<div class="new-menu ui-control" bind:this={root} data-drawn={drawn || undefined} {@attach guard}>
  <button
    bind:this={trigger}
    type="button"
    class="trigger"
    id="{uid}-trigger"
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls="{uid}-menu"
    data-spin={(open && full) || undefined}
    onclick={onTriggerClick}
    onkeydown={onTriggerKey}
    onpointerenter={() => onIntent?.()}
    onfocus={() => onIntent?.()}
    data-lift="control"
    data-press="tint"
    {@attach raise('control')}
    {@attach press('tint')}
  >
    <span class="skin skin--surface" aria-hidden="true" style:opacity={drawn ? 1 : 0}></span>
    <span class="skin skin--accent" aria-hidden="true" style:opacity={tint}></span>
    <span class="face" style:opacity={tint}>{@render face()}</span>
    <span class="face face--open" aria-hidden="true" style:opacity={1 - tint}>{@render face()}</span
    >
  </button>

  <div
    class="matter"
    bind:this={matter}
    style:opacity={veil}
    style:--tint={tint}
    style:--lift={lift}
  >
    <svg class="canvas" width={box.w} height={svgH} viewBox="0 0 {box.w} {svgH}" aria-hidden="true">
      <defs>
        <filter
          id="goo-{uid}"
          filterUnits="userSpaceOnUse"
          x={geo.zone.x - BLUR * 2}
          y={geo.zone.y - BLUR * 2}
          width={geo.zone.w + BLUR * 4}
          height={geo.zone.h + BLUR * 4}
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
        <clipPath id="seam-{uid}">
          <rect x={geo.zone.x} y={geo.zone.y} width={geo.zone.w} height={geo.zone.h} />
        </clipPath>
      </defs>
      {#if drawn}
        <g clip-path="url(#seam-{uid})">
          <g filter="url(#goo-{uid})">{@render shapes()}</g>
        </g>
        {@render shapes()}
      {/if}
    </svg>

    <div
      class="sheet"
      bind:this={sheet}
      id="{uid}-menu"
      role="menu"
      tabindex="-1"
      aria-labelledby="{uid}-trigger"
      inert={!open}
      style:top="{box.bh + GAP}px"
      style:clip-path={drawn ? clip : undefined}
      onkeydown={onSheetKey}
      onpointermove={onSheetPointerMove}
      onpointerleave={onSheetPointerLeave}
    >
      {#each items as item (item.id)}
        {@const Glyph = item.icon}
        <button
          type="button"
          class="option"
          role="menuitem"
          tabindex="-1"
          onclick={() => select(item.id)}
        >
          <span class="tile" aria-hidden="true"><Icon icon={Glyph} text="body" /></span>
          <span class="text">
            <span class="title">{item.label}</span>
            {#if item.description}<span class="hint">{item.description}</span>{/if}
          </span>
        </button>
      {:else}
        {#if loading}
          <RowBones icon />
        {:else}
          <p class="note" role="presentation">{empty}</p>
        {/if}
      {/each}
    </div>
  </div>
</div>

<style>
  .new-menu {
    --float-pad: var(--space-1);
    --float-r: calc(var(--radius-float) * var(--corner-scale));
    --float-item-r: max(var(--radius-floor), var(--radius-float) - var(--float-pad));
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    max-width: 100%;
  }
  .new-menu[data-drawn] {
    z-index: var(--z-dropdown);
  }

  .trigger {
    position: relative;
    z-index: 2;
    display: inline-grid;
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    max-width: 100%;
    height: var(--ctl-h);
    padding: 0 var(--ctl-pad) 0 var(--ctl-pad-icon);
    border: none;
    border-radius: var(--ctl-r);
    corner-shape: var(--corner-capsule);
    background: none;
    color: var(--on-solid);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    letter-spacing: var(--track-body);
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
  }
  .trigger::before {
    z-index: 1;
    pointer-events: none;
  }
  .trigger[aria-expanded='true']:not(:active)::before {
    opacity: 0;
  }
  .trigger[aria-expanded='false']:active {
    opacity: var(--press-dim);
  }
  .trigger:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .skin {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    pointer-events: none;
  }
  .skin--surface {
    background: var(--bg-raised);
  }
  .skin--accent {
    background: var(--accent-solid);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .trigger[aria-expanded='false']:hover .skin--accent {
      background: var(--accent-solid-hover);
    }
  }

  .face {
    position: relative;
    z-index: 1;
    grid-area: 1 / 1;
    display: inline-flex;
    align-items: center;
    gap: var(--ctl-gap);
    min-width: 0;
    max-width: 100%;
  }
  .face--open {
    color: var(--text-default);
  }
  .face--open :global(svg) {
    color: var(--text-muted);
  }
  .face :global(svg) {
    flex-shrink: 0;
    transition: transform calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
  }
  .trigger[data-spin] .face :global(svg) {
    transform: rotate(45deg);
  }
  .label {
    display: block;
    min-width: 0;
    overflow: clip;
    text-overflow: ellipsis;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }

  .matter {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 1;
    width: 16rem;
    pointer-events: none;
    visibility: hidden;
  }
  .new-menu[data-drawn] .matter {
    visibility: visible;
  }

  .canvas {
    position: absolute;
    top: 0;
    left: 0;
    display: block;
    overflow: visible;
    filter: drop-shadow(
        0 0 0.5px
          color-mix(in oklab, var(--material-glass-edge) calc(var(--lift) * 100%), transparent)
      )
      drop-shadow(
        0 4px 12px color-mix(in oklab, var(--on-media-pill) calc(var(--lift) * 26%), transparent)
      )
      drop-shadow(
        0 12px 32px color-mix(in oklab, var(--on-media-pill) calc(var(--lift) * 34%), transparent)
      );
  }
  .shape {
    fill: color-mix(in srgb, var(--accent-solid) calc(var(--tint) * 100%), var(--bg-raised));
  }

  .sheet {
    position: absolute;
    left: 0;
    display: flex;
    flex-direction: column;
    gap: 0;
    width: 100%;
    padding: var(--float-pad);
    border-radius: var(--float-r);
    corner-shape: var(--corner);
    outline: none;
  }
  .new-menu[data-drawn] .sheet:not([inert]) {
    pointer-events: auto;
  }

  .option {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 2.75rem;
    padding: 0.375rem;
    border: none;
    border-radius: var(--float-item-r);
    corner-shape: var(--corner-capsule);
    background: transparent;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    text-align: left;
    cursor: pointer;
    outline: none;
  }
  .option:focus {
    background: var(--float-hover);
  }
  @media (hover: hover) and (pointer: fine) {
    .option:hover {
      background: var(--float-hover);
    }
  }
  .option:active {
    background: var(--float-press);
  }

  .note {
    display: flex;
    align-items: center;
    gap: var(--float-item-gap);
    min-height: var(--float-item-h);
    margin: 0;
    padding: 0.375rem var(--float-item-px);
    color: var(--text-muted);
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }

  .tile {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 2rem;
    height: 2rem;
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    color: var(--text-default);
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 0.4375rem;
    min-width: 0;
  }
  .title,
  .hint {
    display: block;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .title {
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
  }
  .hint {
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
</style>
