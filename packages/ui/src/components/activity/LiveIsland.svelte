<script lang="ts">
  import { tip } from '../overlays/tip.svelte';
  import { onMount, untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import type { TransitionConfig } from 'svelte/transition';
  import { press } from '../../motion/index';
  import { EASE, FADE, tempo, type SpringName } from '../../tokens/springs';
  import { Spring, motionLevel, shake, springTiming } from '../overlays/motion.svelte';
  import ActivityMark from './ActivityMark.svelte';
  import Announcer from './Announcer.svelte';
  import NumberRoll from '../content/NumberRoll.svelte';
  import PhaseBar from './PhaseBar.svelte';
  import StatusIcon from './StatusIcon.svelte';
  import { islandRoom, leave, stay } from './motion.svelte';
  import { LABELS, announcements, clock, elapsed, headline, stateOf } from './phase';
  import type { LiveActivity, LiveIslandProps } from './types';

  let {
    activities,
    open = $bindable(false),
    mark = undefined,
    labels: words = {},
    inline = false,
    offsetLeft = 0,
    hold = 2500,
    announce = true,
    onopen = undefined,
    ondismiss = undefined,
    class: className = ''
  }: LiveIslandProps = $props();

  const CANVAS = 440;
  const CH = 280;
  const SIDE = 8;
  const PILL_H = 36;
  const DOT = 10;
  const BUD_R = 18;
  const BUD_GAP = 8;
  const CARD = 352;
  const CARD_R = 22;
  const MIN_PILL = 208;
  const MAX_PILL = 288;
  const BLUR = 5;
  const RISE = 28;
  const STACK_H = 52;
  const STACK_GAP = 8;
  const SHEET_LEAD = 70;
  const ROW_H = 44;
  const ROW_GAP = 8;
  const ROW_START = 0.94;
  const PEEK = 5;
  const PEEKS = 2;

  const uid = $props.id();

  let ready = $state(false);
  let windowWidth = $state(CANVAS);
  let width = $state(CANVAS);
  let now = $state(Date.now());
  let focusId = $state<string | null>(null);
  let hovered = $state(false);
  let pressed = $state(false);
  let faceW = $state(MIN_PILL);
  let sheetH = $state(132);
  let cornerScale = $state(1);
  let tone = $state<'success' | 'error'>('success');

  let root = $state<HTMLElement>();
  let stage = $state<HTMLElement>();
  let tint = $state<SVGPathElement>();
  let sheet = $state<HTMLElement>();
  let hitMain = $state<HTMLButtonElement>();

  const presence = new Spring(0);
  const grow = new Spring(0);
  const split = new Spring(0);
  const pillW = new Spring(MIN_PILL);
  const cardH = new Spring(132);

  const labels = $derived({ ...LABELS, ...words });
  const CW = $derived(inline ? width : Math.min(CANVAS, windowWidth));
  const CX = $derived(CW / 2);
  const CARD_W = $derived(Math.min(CARD, CW - SIDE * 2));

  const primary = $derived(activities.find((a) => a.status !== 'running') ?? activities[0]);
  const secondary = $derived(activities.find((a) => a.id !== primary?.id));
  const hidden = $derived(Math.max(0, activities.length - 2));
  const focused = $derived(activities.find((a) => a.id === focusId) ?? primary);

  let heldPrimary: LiveActivity | undefined;
  let heldSecondary: LiveActivity | undefined;
  let heldFocused: LiveActivity | undefined;
  const shownPrimary = $derived.by(() => (heldPrimary = primary ?? heldPrimary));
  const shownSecondary = $derived.by(() => (heldSecondary = secondary ?? heldSecondary));
  const others = $derived(open ? activities.filter((a) => a.id !== focused?.id) : []);
  const openH = $derived(sheetH + others.length * (STACK_H + STACK_GAP));
  const shownFocused = $derived.by(() => (heldFocused = focused ?? heldFocused));

  const others = $derived(activities.filter(({ id }) => id !== (open ? focused?.id : primary?.id)));
  const fanH = $derived(open ? others.length * (ROW_H + ROW_GAP) : 0);

  const budOut = $derived(!!secondary && !open);
  const pillRoom = $derived(CW - SIDE * 2 - (secondary ? BUD_GAP + 2 * BUD_R : 0));
  const pillMin = $derived(Math.min(MIN_PILL, pillRoom));
  const pillMax = $derived(Math.min(MAX_PILL, pillRoom));
  const pillTarget = $derived(Math.min(pillMax, Math.max(pillMin, faceW)));
  const targetMx = $derived(CX - (budOut ? BUD_GAP + 2 * BUD_R : 0) / 2);

  const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const smooth = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  function squircle(x: number, y: number, w: number, h: number, r: number) {
    const m = Math.max(0, Math.min(w, h) / 2);
    const rr = clamp(r, 0, m);
    const p = Math.min(rr * 1.5, m);
    const a = p > 0 ? (4 * p - 2.343 * rr) / (3 * p) : 0;
    const c = p * a;
    const n = (v: number) => Math.round(v * 100) / 100;
    return [
      `M${n(x + p)} ${n(y)}`,
      `H${n(x + w - p)}`,
      `C${n(x + w - p + c)} ${n(y)} ${n(x + w)} ${n(y + p - c)} ${n(x + w)} ${n(y + p)}`,
      `V${n(y + h - p)}`,
      `C${n(x + w)} ${n(y + h - p + c)} ${n(x + w - p + c)} ${n(y + h)} ${n(x + w - p)} ${n(y + h)}`,
      `H${n(x + p)}`,
      `C${n(x + p - c)} ${n(y + h)} ${n(x)} ${n(y + h - p + c)} ${n(x)} ${n(y + h - p)}`,
      `V${n(y + p)}`,
      `C${n(x)} ${n(y + p - c)} ${n(x + p - c)} ${n(y)} ${n(x + p)} ${n(y)}Z`
    ].join('');
  }

  const geo = $derived.by(() => {
    const full = motionLevel() === 'full';
    const p = presence.current;
    const t1 = full ? Math.max(0, (p - 0.35) / 0.65) : 1;
    const t2 = full ? clamp(p / 0.35) : 1;
    const e = grow.current;
    const s = split.current;
    const baseH = lerp(DOT, PILL_H, t1);
    const baseW = lerp(DOT, pillW.current, t1);
    const w = lerp(baseW, CARD_W, e);
    const h = lerp(baseH, cardH.current, e);
    const r = lerp(baseH / 2, CARD_R * cornerScale, clamp(e));
    const mx = CX - (s * (BUD_GAP + 2 * BUD_R)) / 2;
    const right = mx + w / 2;
    const br = BUD_R * Math.min(1, t1) * lerp(0.55, 1, clamp(s));
    const bx = right - br + s * (BUD_GAP + 2 * br);
    const stretch = full ? Math.sin(Math.PI * clamp(s, 0, 1.3)) * 0.16 : 0;
    return {
      d: squircle(mx - w / 2, 0, w, h, r),
      mx,
      half: w / 2,
      right,
      cy: baseH / 2,
      br,
      bx,
      rx: br * (1 + stretch),
      ry: br * (1 - stretch * 0.5),
      neck: br * 1.4 * (1 - smooth(0.3, 0.78, s)),
      bud: s > 0.01 && br > 0.5,
      goo: full && s > 0.02 && s < 0.98,
      budAlpha: clamp((s - 0.45) / 0.4) * clamp(t1),
      faceAlpha: clamp((t1 - 0.6) / 0.4) * clamp(1 - e * 3),
      rise: full ? -(1 - t2) * RISE : 0,
      alpha: full ? t2 : clamp(p),
      gone: p < 0.002 && activities.length === 0
    };
  });

  function drive(spring: Spring, target: number, name: SpringName) {
    spring.to(target, name, !ready || motionLevel() !== 'full');
  }

  $effect(() => {
    const target = activities.length ? 1 : 0;
    untrack(() => presence.to(target, 'bounce', inline && !ready));
  });

  $effect(() => {
    const target = pillTarget;
    untrack(() => drive(pillW, target, 'morph'));
  });

  $effect(() => {
    const target = open ? 1 : 0;
    untrack(() => drive(grow, target, 'bounce'));
  });

  $effect(() => {
    const target = budOut ? 1 : 0;
    const name = target ? 'pop' : open ? 'settle' : 'bounce';
    untrack(() => drive(split, target, name));
  });

  $effect(() => {
    const target = sheetH;
    untrack(() => cardH.to(target, 'morph', grow.current < 0.01 || motionLevel() !== 'full'));
  });

  $effect(() => {
    void open;
    void budOut;
    untrack(() => {
      if (!ready || !stage || motionLevel() !== 'reduced') return;
      stage.animate({ opacity: [0, 1] }, springTiming('glide'));
    });
  });

  $effect(() => {
    if (!activities.length) untrack(() => (open = false));
  });

  $effect(() => {
    if (!activities.some((activity) => activity.status === 'running')) return;
    const id = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(id);
  });

  islandRoom(() => (inline || !activities.length ? 0 : (open ? sheetH + fanH : PILL_H) + BUD_GAP));

  function rowPose(index: number) {
    if (open) return `translate(0px, ${sheetH + ROW_GAP + index * (ROW_H + ROW_GAP)}px) scale(1)`;
    const depth = Math.min(Math.max(index, 0), PEEKS);
    const scale = (pillTarget / CARD_W) * (1 - depth * 0.08);
    const y = PILL_H + depth * PEEK - ROW_H * scale;
    return `translate(${targetMx - CX}px, ${y}px) scale(${scale})`;
  }

  type Face = { key: string; a: LiveActivity };
  let faces = $state<Face[]>([]);

  $effect(() => {
    const a = shownPrimary;
    if (!a) return;
    const key = `${a.id}:${a.status}`;
    const snap = $state.snapshot(a) as LiveActivity;
    untrack(() => {
      const top = faces.at(-1);
      if (top?.key === key) {
        top.a = snap;
        return;
      }
      faces = [...faces.filter((f) => f.key !== key).slice(-2), { key, a: snap }];
    });
  });

  const seen = new Map<string, LiveActivity['status']>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  $effect(() => {
    const list = activities.map((a) => ({ id: a.id, status: a.status }));
    untrack(() => {
      for (const { id, status } of list) {
        const before = seen.get(id);
        seen.set(id, status);
        if (before === status) continue;
        clearTimeout(timers.get(id));
        timers.delete(id);
        if (status === 'success') {
          if (before) flash('success');
          timers.set(
            id,
            setTimeout(() => {
              timers.delete(id);
              ondismiss?.(id);
            }, hold)
          );
        }
        if (status === 'error' && before) flash('error');
      }
      for (const id of [...seen.keys()]) {
        if (list.some((a) => a.id === id)) continue;
        seen.delete(id);
        clearTimeout(timers.get(id));
        timers.delete(id);
      }
    });
  });

  function flash(kind: 'success' | 'error') {
    tone = kind;
    tint?.animate(
      { opacity: [0.55, 0] },
      {
        duration: FADE.long * tempo(),
        easing: EASE.out
      }
    );
  }

  function show(id: string | undefined) {
    if (!id) return;
    focusId = id;
    open = true;
    hovered = false;
    pressed = false;
    requestAnimationFrame(() => sheet?.focus({ preventScroll: true }));
  }

  function close(refocus = false) {
    open = false;
    if (refocus) requestAnimationFrame(() => hitMain?.focus({ preventScroll: true }));
  }

  $effect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!inline && root && !root.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (inline && !root?.contains(document.activeElement)) return;
      e.preventDefault();
      close(true);
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  });

  function measure(set: (w: number, h: number) => void) {
    return (el: HTMLElement) => {
      const ro = new ResizeObserver(() => set(el.offsetWidth, el.offsetHeight));
      ro.observe(el);
      return () => ro.disconnect();
    };
  }

  function blurIn(el: HTMLElement, delay = 0) {
    const kf: PropertyIndexedKeyframes =
      motionLevel() === 'full'
        ? {
            opacity: [0, 1],
            filter: [`blur(${MORPH_BLUR}px)`, 'blur(0px)']
          }
        : { opacity: [0, 1] };
    return el.animate(kf, { ...springTiming('pop'), delay, fill: 'backwards' });
  }

  function fan(
    _node: Element,
    { index }: { index: number },
    options: { direction?: 'in' | 'out' | 'both' } = {}
  ): TransitionConfig {
    const level = motionLevel();
    if (level === 'off') return { duration: 0 };
    const leaving = options.direction === 'out';
    if (level === 'reduced')
      return { duration: (leaving ? FADE.out : FADE.in) * tempo(), css: (t) => `opacity: ${t}` };
    const { duration, at } = springProgress('bounce', { exit: leaving });
    const from = -(index + 1) * (STACK_H + STACK_GAP) * 0.6;
    return {
      delay: leaving ? 0 : index * 30 * tempo(),
      duration,
      css: (t) => {
        const k = leaving ? 1 - at((1 - t) * duration) : at(t * duration);
        return `opacity: ${Math.min(1, Math.max(0, k * 1.4))}; transform: translateY(${((1 - k) * from).toFixed(2)}px) scale(${(0.9 + 0.1 * k).toFixed(4)})`;
      }
    };
  }

  function rowMotion(el: HTMLElement): TransitionConfig {
    const level = motionLevel();
    const rest = Number(getComputedStyle(el).opacity);
    if (!ready || level === 'off' || rest === 0) return { duration: 0 };
    return {
      duration: springTiming('settle').duration,
      easing: cubicOut,
      css: (t) =>
        level === 'full'
          ? `opacity: ${t * rest}; scale: ${ROW_START + (1 - ROW_START) * t}`
          : `opacity: ${t * rest}`
    };
  }

  function swapIn(el: HTMLElement) {
    if (ready) blurIn(el);
  }

  function sheetMotion(el: HTMLElement) {
    let anim: Animation | null = null;
    $effect(() => {
      const shown = open;
      untrack(() => {
        anim?.cancel();
        if (shown) {
          anim = blurIn(el, SHEET_LEAD * tempo());
          return;
        }
        anim = el.animate(
          motionLevel() === 'full'
            ? { opacity: [1, 0], filter: ['blur(0px)', `blur(${MORPH_BLUR}px)`] }
            : { opacity: [1, 0] },
          { ...springTiming('settle'), fill: 'forwards' }
        );
      });
    });
  }

  onMount(() => {
    const v = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--corner-scale')
    );
    if (Number.isFinite(v) && v > 0) cornerScale = v;
    const raf = requestAnimationFrame(() => (ready = true));
    return () => {
      cancelAnimationFrame(raf);
      for (const t of timers.values()) clearTimeout(t);
      for (const spring of [presence, grow, split, pillW, cardH]) spring.stop();
    };
  });
</script>

{#snippet face(activity: LiveActivity, size: 'sm' | 'md')}
  {#if mark}{@render mark(activity, size)}{:else}
    <ActivityMark title={activity.title} image={activity.image} icon={activity.icon} {size} />
  {/if}
{/snippet}

<svelte:window bind:innerWidth={windowWidth} />

<div
  class="island {className}"
  class:island--inline={inline}
  data-gone={geo.gone || undefined}
  bind:this={root}
  bind:clientWidth={width}
  style:left={inline ? undefined : `calc(50% + ${offsetLeft / 2 - CW / 2}px)`}
  style:width={inline ? undefined : `${CW}px`}
  style:height="{inline ? (open ? sheetH + fanH : PILL_H) : CH}px"
  style:--pill-min="{pillMin}px"
  style:--pill-max="{pillMax}px"
>
  {#if announce}<Announcer events={announcements(activities, labels)} />{/if}
  <div
    class="lift"
    bind:this={stage}
    style:transform="translateY({geo.rise}px)"
    style:opacity={geo.alpha}
  >
    <div class="shake" bind:this={shaker}>
      <div
        class="swell"
        data-hover={(hovered && !open && motionLevel() === 'full') || undefined}
        data-press={(pressed && !open && motionLevel() === 'full') || undefined}
      >
        <div class="pop" bind:this={popper}>
          {#each others as other, i (other.id)}
            <button
              type="button"
              class="stack-row"
              class:stack-row--open={open}
              data-peek={(!open && i > 0 && i <= PEEKS) || undefined}
              tabindex={open ? 0 : -1}
              aria-hidden={open ? undefined : true}
              aria-label="{headline(other, labels)}, show details"
              style:left="{CX - CARD_W / 2}px"
              style:width="{CARD_W}px"
              style:height="{ROW_H}px"
              style:z-index={-i}
              style:transform={rowPose(i)}
              style:--i={i}
              onclick={() => show(other.id)}
              transition:rowMotion
            >
              <span class="stack-card" {@attach press('control')}>
                <span class="stack-in">
                  {@render face(other, 'sm')}
                  <span class="face-text">
                    <span class="stack-title" title={headline(other, labels)}
                      >{headline(other, labels)}</span
                    >
                    {#if other.status === 'running' && other.phase}
                      <span class="stack-phase">{other.phase}</span>
                    {/if}
                  </span>
                  <StatusIcon status={other.status} value={other.progress} tone={other.tone} />
                </span>
              </span>
            </button>
          {/each}

          <svg class="canvas" width={CW} height={CH} viewBox="0 0 {CW} {CH}" aria-hidden="true">
            <defs>
              <filter
                id="goo-{uid}"
                filterUnits="userSpaceOnUse"
                x={geo.right - 60}
                y={-BLUR * 3}
                width={geo.bx - geo.right + geo.br * 2 + 90}
                height={PILL_H + BLUR * 6}
                color-interpolation-filters="sRGB"
              >
                <feGaussianBlur in="SourceGraphic" stdDeviation={BLUR} result="blur" />
                <feColorMatrix
                  in="blur"
                  type="matrix"
                  values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -10"
                />
              </filter>
            </defs>
            {#if geo.goo}
              <g class="shape" filter="url(#goo-{uid})">
                <path d={geo.d} />
                <ellipse cx={geo.bx} cy={geo.cy} rx={geo.rx} ry={geo.ry} />
                {#if geo.neck > 0.5}
                  <rect
                    x={geo.right - geo.br}
                    y={geo.cy - geo.neck / 2}
                    width={Math.max(0, geo.bx - geo.right + geo.br)}
                    height={geo.neck}
                    rx={geo.neck / 2}
                  />
                {/if}
              </g>
            {/if}
          </g>
        {/if}
        <path class="shape" d={geo.d} />
        {#if geo.bud}
          <ellipse class="shape" cx={geo.bx} cy={geo.cy} rx={geo.rx} ry={geo.ry} />
        {/if}
        <path class="tint tint--{tone}" d={geo.d} bind:this={tint} />
      </svg>

      <div class="main-layer" style:clip-path="path('{geo.d}')">
        <div
          class="face"
          style:height="{PILL_H}px"
          style:transform="translateX({geo.mx - CX}px)"
          style:opacity={geo.faceAlpha}
        >
          {#if shownPrimary}
            {@const a = shownPrimary}
            <div class="face-row" data-status={a.status} {@attach measure((w) => (faceW = w))}>
              <span class="face-mark" {@attach morph(() => a.id)}>{@render face(a, 'sm')}</span>
              <span
                class="face-text"
                {@attach morph(() => `${a.id}:${headline(a, labels)}:${a.phase}:${a.status}`)}
              >
                <span class="face-app face-app--{a.status}" {@attach tip(() => headline(a, labels))}
                  >{headline(a, labels)}</span
                >
                  <span class="face-end"></span>
                  <span class="face-text">
                    {#if a.status === 'running'}
                      <span class="face-app" title={a.title}>{a.title}</span>
                      {#key a.phase}
                        <span class="face-phase" in:melt out:melt>{a.phase}</span>
                      {/key}
                    {:else}
                      <span class="face-app face-app--{a.status}" title={headline(a, labels)}
                        >{headline(a, labels)}</span
                      >
                    {/if}
                  </span>
                  <span class="face-end face-end--status"></span>
                </div>
              {/each}
            </div>
            {#if shownPrimary}
              <div
                class="face-fixed"
                style:transform="translateX({geo.mx - geo.half}px)"
                style:opacity={geo.faceAlpha}
              >
                {#key shownPrimary.id}
                  <span class="face-mark" {@attach swapIn}>{@render face(shownPrimary, 'sm')}</span>
                {/key}
              </div>
              <div
                class="face-fixed face-fixed--status"
                style:transform="translateX({geo.mx + geo.half - 28}px)"
                style:opacity={geo.faceAlpha}
              >
                <StatusIcon
                  status={shownPrimary.status}
                  value={shownPrimary.progress}
                  tone={shownPrimary.tone}
                />
              </div>
            {/if}

            {#if shownFocused && (open || grow.current > 0.02)}
              {@const f = shownFocused}
              {@const total = elapsed(f, now)}
              <div
                class="sheet"
                class:sheet--live={open}
                role="dialog"
                aria-label={headline(f, labels)}
                tabindex="-1"
                inert={!open}
                bind:this={sheet}
                style:left="{CX - CARD_W / 2}px"
                style:width="{CARD_W}px"
                {@attach sheetMotion}
                {@attach measure((_, h) => (sheetH = h))}
              >
                <div class="sheet-head">
                  {#key f.id}
                    <span class="sheet-lead" in:melt out:melt>
                      {@render face(f, 'md')}
                      <span class="sheet-who">
                        <span class="sheet-app" title={f.title}>{f.title}</span>
                        {#if f.context}<span class="sheet-project" title={f.context}
                            >{f.context}</span
                          >{/if}
                      </span>
                    </span>
                  {/key}
                  <span class="sheet-state sheet-state--{f.status}">
                    <StatusIcon status={f.status} value={f.progress} tone={f.tone} />
                    {#key stateOf(f, labels)}
                      <span class="line" {@attach swapIn}>{stateOf(f, labels)}</span>
                    {/key}
                    {#if total}
                      <span class="sheet-clock"><NumberRoll value={clock(total)} /></span>
                    {/if}
                  </span>
                </div>
                {#if f.phases?.length}
                  <PhaseBar
                    phases={f.phases}
                    {now}
                    running={f.status === 'running'}
                    unknown={f.progress === undefined}
                  />
                {/if}
                {#if ondismiss}
                  <button
                    type="button"
                    class="act"
                    {@attach press('control')}
                    onclick={() => {
                      close(true);
                      ondismiss(f.id);
                    }}>{f.status === 'running' ? labels.cancel : labels.dismiss}</button
                  >
                {/if}
              </div>
            {/if}
          </div>

          {#if others.length && (open || grow.current > 0.02)}
            <ul
              class="stack"
              inert={!open}
              style:left="{CX - CARD_W / 2}px"
              style:width="{CARD_W}px"
            >
              {#each others as a, i (a.id)}
                {@const at = clamp(geo.e * (1 + i * 0.18) - i * 0.18, 0, 1.1)}
                <li
                  style:--slot="{i * (ROW_H + ROW_GAP)}px"
                  style:z-index={others.length - i}
                  in:arrive
                  out:arrive
                >
                  <button
                    type="button"
                    class="other"
                    style:height="{ROW_H}px"
                    style:transform="translateY({lerp(PILL_H - ROW_H, geo.h + ROW_GAP, at) -
                      (1 - at) * i * (ROW_H + ROW_GAP)}px) scale({lerp(0.82, 1, at)})"
                    style:opacity={clamp(at * 1.6)}
                    aria-label="{headline(a, labels)}, show details"
                    onclick={() => show(a.id)}
                  >
                    {@render face(a, 'sm')}
                    <span class="face-text">
                      <span class="face-app face-app--{a.status}"
                        >{a.status === 'running' ? a.title : headline(a, labels)}</span
                      >
                      {#if a.status === 'running'}<span class="face-phase">{a.phase}</span>{/if}
                    </span>
                    <ActivityState activity={a} compact />
                  </button>
                </li>
              {/each}
            </ul>
          {/if}

          {#if geo.bud && shownSecondary}
            <div
              class="bud-face"
              style:left="{CX - 12}px"
              style:top="{PILL_H / 2 - 12}px"
              style:transform="translate({geo.bx - CX}px, {geo.cy - PILL_H / 2}px) scale({geo.br /
                BUD_R})"
              style:opacity={geo.budAlpha}
            >
              {@render face(shownSecondary, 'sm')}
            </div>
          {/if}

          {#if primary && !open}
            <button
              type="button"
              class="hit hit--main"
              bind:this={hitMain}
              style:left="{targetMx - pillTarget / 2}px"
              style:width="{pillTarget}px"
              style:height="{PILL_H}px"
              aria-expanded="false"
              aria-label="{headline(primary, labels)}, show details"
              onpointerenter={() => (hovered = true)}
              onpointerleave={() => (hovered = pressed = false)}
              onpointerdown={() => (pressed = true)}
              onpointerup={() => (pressed = false)}
              onpointercancel={() => (pressed = false)}
              onfocus={(e) => (hovered = e.currentTarget.matches(':focus-visible'))}
              onblur={() => (hovered = false)}
              onclick={() => show(primary?.id)}
            ></button>
          {/if}
          {#if budOut && secondary}
            <button
              type="button"
              class="hit hit--bud"
              style:left="{targetMx + pillTarget / 2 + BUD_GAP}px"
              style:width="{BUD_R * 2}px"
              style:height="{BUD_R * 2}px"
              aria-label="{headline(secondary, labels)}, show details"
              onpointerenter={() => (hovered = true)}
              onpointerleave={() => (hovered = pressed = false)}
              onpointerdown={() => (pressed = true)}
              onpointerup={() => (pressed = false)}
              onpointercancel={() => (pressed = false)}
              onfocus={(e) => (hovered = e.currentTarget.matches(':focus-visible'))}
              onblur={() => (hovered = false)}
              onclick={() => show(secondary?.id)}
            ></button>
          {/if}
        </div>
      </div>

      {#if geo.bud && shownSecondary}
        <div
          class="bud-face"
          style:left="{CX - 12}px"
          style:top="{PILL_H / 2 - 12}px"
          style:transform="translate({geo.bx - CX}px, {geo.cy - PILL_H / 2}px) scale({geo.br /
            BUD_R})"
          style:opacity={geo.budAlpha}
        >
          <span class="face-mark" {@attach morph(() => shownSecondary.id)}
            >{@render face(shownSecondary, 'sm')}</span
          >
          {#if hidden}<span class="bud-more" aria-hidden="true">+{hidden}</span>{/if}
        </div>
      {/if}
      {#each others as other, i (other.id)}
        <button
          type="button"
          class="stacked"
          style:left="{CX - CARD_W / 2}px"
          style:top="{sheetH + STACK_GAP + i * (STACK_H + STACK_GAP)}px"
          style:width="{CARD_W}px"
          style:height="{STACK_H}px"
          aria-label="{headline(other, labels)}, show details"
          in:fan|global={{ index: i }}
          out:fan|global={{ index: i }}
          onclick={() => show(other.id)}
          {@attach press('card')}
        >
          {@render face(other, 'sm')}
          <span class="face-text" {@attach morph(() => `${other.id}:${stateOf(other, labels)}`)}>
            <span class="face-app face-app--{other.status}">{headline(other, labels)}</span>
            {#if other.status === 'running' && other.phase}
              <span class="face-phase">{other.phase}</span>
            {/if}
          </span>
          <ActivityMeter value={other.progress} tone={other.tone} status={other.status} />
        </button>
      {/each}

      {#if primary && !open}
        <button
          type="button"
          class="hit hit--main"
          bind:this={hitMain}
          style:left="{targetMx - pillTarget / 2}px"
          style:width="{pillTarget}px"
          style:height="{PILL_H}px"
          aria-expanded="false"
          aria-label="{headline(primary, labels)}, show details"
          onpointerenter={() => (hovered = true)}
          onpointerleave={() => (hovered = false)}
          onfocus={(e) => (hovered = e.currentTarget.matches(':focus-visible'))}
          onblur={() => (hovered = false)}
          onclick={() => show(primary?.id)}
        ></button>
      {/if}
      {#if budOut && secondary}
        <button
          type="button"
          class="hit hit--bud"
          style:left="{targetMx + pillTarget / 2 + BUD_GAP}px"
          style:width="{BUD_R * 2}px"
          style:height="{BUD_R * 2}px"
          aria-label="{headline(secondary, labels)}, show details"
          onpointerenter={() => (hovered = true)}
          onpointerleave={() => (hovered = false)}
          onfocus={(e) => (hovered = e.currentTarget.matches(':focus-visible'))}
          onblur={() => (hovered = false)}
          onclick={() => show(secondary?.id)}
        ></button>
      {/if}
    </div>
  </div>
</div>

<style>
  .island {
    --island-fill: var(--neutral-10);
    --island-fg: var(--neutral-app);
    --island-muted: color-mix(in oklab, var(--island-fg) 62%, transparent);
    --island-ok: color-mix(in oklab, var(--green-7) 78%, var(--island-fg));
    --island-bad: color-mix(in oklab, var(--red-7) 72%, var(--island-fg));
    --island-shadow: color-mix(in oklab, var(--neutral-10) 26%, transparent);
    --island-edge: transparent;
    --meter-track: color-mix(in oklab, var(--island-fg) 30%, transparent);
    --meter-sheen: color-mix(in oklab, var(--neutral-surface) 45%, transparent);
    --island-pad: var(--space-3);
    --status-success: var(--island-ok);
    --status-error: var(--island-bad);
    --progress-ground: var(--island-fill);
    --progress-track: color-mix(in oklab, var(--island-fg) 14%, transparent);
    --progress-edge: color-mix(in oklab, var(--island-fg) 48%, transparent);
    --progress-mark: var(--island-fg);
    --progress-neutral: var(--island-fg);
    --progress-idle: color-mix(in oklab, var(--island-fg) 62%, var(--island-fill));
    --progress-info: color-mix(in oklab, var(--blue-7) 72%, var(--island-fg));
    --progress-violet: color-mix(in oklab, var(--hue-violet) 60%, var(--island-fg));
    --progress-success: var(--island-ok);
    --progress-success-soft: color-mix(in oklab, var(--green-7) 50%, var(--island-fg));
    --progress-warning: color-mix(in oklab, var(--amber-7) 78%, var(--island-fg));
    --progress-warning-soft: color-mix(in oklab, var(--amber-7) 50%, var(--island-fg));
    --progress-error: var(--island-bad);
    position: fixed;
    top: 0.75rem;
    z-index: var(--z-toast);
    pointer-events: none;
  }
  :global(:root.dark) .island {
    --meter-sheen: color-mix(in oklab, var(--neutral-10) 45%, transparent);
    --island-fill: color-mix(in oklab, var(--neutral-app) 45%, black);
    --island-fg: var(--neutral-10);
    --island-shadow: color-mix(in oklab, black 55%, transparent);
    --island-edge: color-mix(in oklab, var(--neutral-10) 30%, transparent);
  }
  .island--inline {
    position: relative;
    top: auto;
    z-index: auto;
    width: 100%;
  }
  .island[data-gone] {
    visibility: hidden;
  }
  .lift,
  .swell {
    position: absolute;
    inset: 0;
    isolation: isolate;
  }
  .swell {
    transform-origin: 50% 18px;
    transition: transform calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
  }
  .swell[data-hover] {
    transform: translateY(1px) scale(1.02);
  }
  .swell[data-press] {
    transform: scale(0.97);
  }
  .stack-row {
    position: absolute;
    top: 0;
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-control-lg) * 1.4);
    background: none;
    color: var(--island-fg);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    text-align: left;
    opacity: 0;
    transform-origin: 50% 0;
    transition:
      transform calc(var(--spring-morph-duration) * var(--motion-move)) var(--spring-morph)
        calc(var(--i) * 30ms * var(--motion-move)),
      opacity var(--fade-in) var(--curve-out);
  }
  .stack-row[data-peek],
  .stack-row--open {
    opacity: 1;
  }
  .stack-row--open {
    cursor: pointer;
    pointer-events: auto;
  }
  .stack-card {
    position: relative;
    display: block;
    box-sizing: border-box;
    height: 100%;
    padding: 0 0.875rem 0 0.625rem;
    border-radius: inherit;
    background: color-mix(in oklab, var(--island-fill) 74%, var(--neutral-7));
    box-shadow:
      0 0 0 0.5px var(--island-edge),
      0 8px 18px -6px var(--island-shadow);
    --motion-also: background-color var(--fade-long) var(--curve-out);
  }
  .stack-row--open .stack-card {
    background: var(--island-fill);
  }
  .stack-row--open:hover .stack-card {
    background: color-mix(in oklab, var(--island-fill) 90%, var(--neutral-7));
  }
  .stack-in {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    height: 100%;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .stack-row--open .stack-in {
    opacity: 1;
  }
  .stack-title,
  .stack-phase {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-callout);
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .stack-title {
    min-width: 0;
    font-weight: var(--weight-medium);
  }
  .stack-phase {
    flex-shrink: 0;
    color: var(--island-muted);
  }
  .canvas {
    position: absolute;
    inset: 0;
    display: block;
    overflow: visible;
    filter: drop-shadow(0 0 0.6px var(--island-edge)) drop-shadow(0 8px 18px var(--island-shadow));
  }
  .shape,
  .shape :global(*) {
    fill: var(--island-fill);
  }
  .tint {
    opacity: 0;
    pointer-events: none;
  }
  .tint--success {
    fill: var(--green-7);
  }
  .tint--error {
    fill: var(--red-7);
  }

  .main-layer {
    position: absolute;
    inset: 0;
    z-index: 1;
    color: var(--island-fg);
  }
  .face {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    place-items: center;
    width: 100%;
  }
  .face-row {
    grid-area: 1 / 1;
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    min-width: var(--pill-min);
    max-width: var(--pill-max);
    height: 2.25rem;
    padding-inline: 0.375rem 0.75rem;
  }
  .face-row--past {
    pointer-events: none;
  }
  .face-text {
    display: flex;
    flex: 1;
    align-items: baseline;
    gap: 0.375rem;
    min-width: 0;
    white-space: nowrap;
  }
  .face-app,
  .face-phase,
  .line {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .face-app {
    min-width: 0;
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
  }
  .face-app--success {
    color: var(--island-ok);
  }
  .face-app--error {
    color: var(--island-bad);
    font-weight: var(--weight-semibold);
  }
  .face-phase {
    flex-shrink: 0;
    max-width: min(9rem, calc(100% - 0.375rem));
    color: var(--island-muted);
    font-size: var(--text-callout);
  }
  .face-end {
    flex-shrink: 0;
    width: 1.5rem;
    height: 1.5rem;
  }
  .face-end--status {
    width: 1rem;
  }
  .face-fixed {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
  }
  .face-fixed--status {
    width: 1rem;
  }
  .face-mark {
    display: grid;
  }

  .sheet {
    position: absolute;
    top: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--island-pad);
    pointer-events: none;
    outline: none;
  }
  .sheet:focus-visible {
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .sheet--live {
    pointer-events: auto;
  }
  .sheet-head {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
  }
  .sheet-who {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--gap-related);
    min-width: 0;
  }
  .sheet-app,
  .sheet-project {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .sheet-app {
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
  }
  .sheet-project {
    color: var(--island-muted);
    font-size: var(--text-caption);
  }
  .sheet-state {
    display: flex;
    flex-shrink: 0;
    align-items: baseline;
    gap: 0.375rem;
    color: var(--island-muted);
    font-size: var(--text-callout);
  }
  .sheet-state > :global(.meter) {
    align-self: center;
  }
  .sheet-state--success {
    color: var(--island-ok);
  }
  .sheet-state--error {
    color: var(--island-bad);
    font-weight: var(--weight-semibold);
  }
  .sheet-clock {
    min-width: 2.25em;
    text-align: right;
    color: var(--island-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    font-weight: var(--weight-regular);
  }
  .sheet-msg {
    margin: 0;
    font-size: var(--text-callout);
  }
  .sheet-detail {
    color: var(--island-muted);
  }
  .sheet-actions {
    display: flex;
    gap: var(--gap-related);
  }
  .act {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    height: 2rem;
    padding: 0 var(--space-3);
    border: none;
    border-radius: calc((var(--radius-widget) - var(--island-pad)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--island-fg) 14%, transparent);
    color: var(--island-fg);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    cursor: pointer;
    --motion-also: background-color var(--fade-color) var(--curve-out);
  }
  .act:hover {
    background: color-mix(in oklab, var(--island-fg) 22%, transparent);
  }
  .act--open {
    background: var(--island-fg);
    color: var(--island-fill);
  }
  .act--open:hover {
    background: color-mix(in oklab, var(--island-fg) 88%, var(--island-fill));
  }
  .act:focus-visible,
  .stack-row:focus-visible,
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .bud-face {
    position: absolute;
    z-index: 1;
    width: 1.5rem;
    height: 1.5rem;
    transform-origin: center;
  }
  .bud-more {
    position: absolute;
    right: -0.5rem;
    bottom: -0.375rem;
    min-width: 1rem;
    padding-inline: 0.1875rem;
    border-radius: var(--radius-pill);
    background: var(--island-fg);
    color: var(--island-fill);
    font-size: var(--text-micro);
    font-weight: var(--weight-semibold);
    line-height: 1rem;
    text-align: center;
  }
  .stacked {
    position: absolute;
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    padding: 0 var(--island-pad);
    border: none;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--island-fill);
    box-shadow:
      0 0 0 0.6px var(--island-edge),
      0 8px 18px var(--island-shadow);
    color: var(--island-fg);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    text-align: start;
    cursor: pointer;
    pointer-events: auto;
  }
  .hit {
    position: absolute;
    z-index: 2;
    top: 0;
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background: transparent;
    cursor: pointer;
    pointer-events: auto;
  }
  @media (pointer: coarse) {
    .act::after,
    .hit::after {
      content: '';
      position: absolute;
      inset: -0.375rem 0;
    }
  }
</style>
