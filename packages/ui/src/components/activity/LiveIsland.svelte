<script lang="ts">
  import { tip } from '../overlays/tip.svelte';
  import { onMount, tick, untrack } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';
  import {
    arrive,
    depart,
    morph,
    press,
    reflow,
    springProgress,
    staggerDelay
  } from '../../motion/index';
  import { EASE, FADE, MORPH_BLUR, STAGGER, tempo, type SpringName } from '../../tokens/springs';
  import { Spring, motionLevel, shake, springTiming } from '../overlays/motion.svelte';
  import ActivityMark from './ActivityMark.svelte';
  import ActivityMeter from './ActivityMeter.svelte';
  import Announcer from './Announcer.svelte';
  import NumberRoll from '../content/NumberRoll.svelte';
  import PhaseBar from './PhaseBar.svelte';
  import { islandRoom } from './motion.svelte';
  import { LABELS, announcements, clock, elapsed, headline, stateOf, timed } from './phase';
  import { renewed } from '../../motion/renewed';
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
  const PILL_R = 14;
  const CARD_R = 18;
  const MIN_PILL = 208;
  const MAX_PILL = 288;
  const BLUR = 5;
  const RISE = 28;
  const SHAKE = 7;
  const STACK_H = 52;
  const STACK_GAP = 8;
  const SHEET_LEAD = 70;
  const TOP = 12;
  const PAD = 8;
  const BAR = 10;

  const uid = $props.id();

  let ready = $state(false);
  let windowWidth = $state(CANVAS);
  let windowHeight = $state(CH);
  let width = $state(CANVAS);
  let now = $state(Date.now());
  let focusId = $state<string | null>(null);
  let hovered = $state(false);
  let faceW = $state(MIN_PILL);
  let sheetH = $state(132);
  let tone = $state<'success' | 'error'>('success');

  let root = $state<HTMLElement>();
  let stage = $state<HTMLElement>();
  let tint = $state<SVGPathElement>();
  let sheet = $state<HTMLElement>();
  let list = $state<HTMLElement>();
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
  const stackH = $derived(others.length * (STACK_H + STACK_GAP));
  const stackRoom = $derived.by(() => {
    const room = inline ? Infinity : windowHeight - TOP * 2 - sheetH;
    if (stackH <= room) return room;
    const step = STACK_H + STACK_GAP;
    const half = STACK_GAP + STACK_H / 2;
    return Math.max(1, Math.floor((room - half) / step)) * step + half;
  });
  const openH = $derived(sheetH + Math.min(stackH, stackRoom));
  const shownFocused = $derived.by(() => (heldFocused = focused ?? heldFocused));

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
    const r = lerp(Math.min(baseH / 2, PILL_R), CARD_R, clamp(e));
    const mx = CX - (s * (BUD_GAP + 2 * BUD_R)) / 2;
    const right = mx + w / 2;
    const br = BUD_R * Math.min(1, t1) * lerp(0.55, 1, clamp(s));
    const bx = right - br + s * (BUD_GAP + 2 * br);
    const stretch = full ? Math.sin(Math.PI * clamp(s, 0, 1.3)) * 0.16 : 0;
    const rx = br * (1 + stretch);
    const ry = br * (1 - stretch * 0.5);
    return {
      d: squircle(mx - w / 2, 0, w, h, r),
      mx,
      right,
      cy: baseH / 2,
      br,
      bx,
      budD: squircle(bx - rx, baseH / 2 - ry, rx * 2, ry * 2, (br * PILL_R) / BUD_R),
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

  const running = $derived(activities.some((activity) => activity.status === 'running'));

  $effect.pre(() => {
    if (!running) return;
    now = Date.now();
    const id = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(id);
  });

  islandRoom(() => (inline || !activities.length ? 0 : (open ? openH : PILL_H) + BUD_GAP));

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
        if (status === 'error' && before) {
          flash('error');
          shake(SHAKE, stage);
        }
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

  function fan(node: HTMLElement, index: number, leaving: boolean): TransitionConfig {
    const level = motionLevel();
    if (level === 'off') return { duration: 0 };
    const style = getComputedStyle(node);
    const back = node.dataset.fanned !== undefined;
    if (level === 'reduced') {
      const seen = leaving || back ? Number(style.opacity) : 0;
      node.dataset.fanned = '';
      return {
        duration: (leaving ? FADE.out : FADE.in) * tempo(),
        css: (t) => `opacity: ${leaving ? seen * t : seen + (1 - seen) * t}`
      };
    }
    const far = -(Math.min(index, STAGGER.cap) + 1) * (STACK_H + STACK_GAP) * 0.6;
    const now = 1 - new DOMMatrix(style.transform).m42 / far;
    const start = leaving || back ? now : 0;
    node.dataset.fanned = '';
    const { duration, at } = springProgress('bounce', { exit: leaving });
    return {
      delay: leaving || back ? 0 : staggerDelay(index) * tempo(),
      duration,
      css: (t) => {
        const k = leaving
          ? start * (1 - at((1 - t) * duration))
          : start + (1 - start) * at(t * duration);
        return `opacity: ${clamp(k * 1.4)}; transform: translateY(${((1 - k) * far).toFixed(2)}px) scale(${(0.9 + 0.1 * k).toFixed(4)})`;
      }
    };
  }

  let turning = false;
  let wasOpen = untrack(() => open);

  $effect.pre(() => {
    if (open === wasOpen) return;
    wasOpen = open;
    turning = true;
    requestAnimationFrame(() => (turning = false));
  });

  function join(node: HTMLElement, { index }: { index: number }): TransitionConfig {
    if ('leaving' in node.dataset || !turning) return arrive(node);
    return fan(node, index, false);
  }

  function part(node: HTMLElement, { index }: { index: number }): TransitionConfig {
    return open ? depart(node) : renewed(() => fan(node, index, true));
  }

  $effect.pre(() => {
    const ids = others.map((other) => other.id);
    const cards = list ? [...list.children] : [];
    const at = cards.findIndex((card) => card.contains(document.activeElement));
    if (at < 0 || !open || ids.includes((cards[at] as HTMLElement).dataset.id!)) return;
    tick().then(() => {
      const left = [
        ...(list?.querySelectorAll<HTMLElement>(':scope > :not([inert]) > button') ?? [])
      ];
      (left[Math.min(at, left.length - 1)] ?? sheet)?.focus({ preventScroll: true });
    });
  });

  function sheetMotion(el: HTMLElement) {
    let anim: Animation | null = null;
    $effect(() => {
      const shown = open;
      untrack(() => {
        const full = motionLevel() === 'full';
        const turned = !!anim;
        const style = getComputedStyle(el);
        const opacity = turned ? Number(style.opacity) : 0;
        const from = !turned ? `blur(${MORPH_BLUR}px)` : style.filter;
        const filter = from === 'none' ? 'blur(0px)' : from;
        anim?.cancel();
        const to = shown ? 1 : 0;
        anim = el.animate(
          full
            ? { opacity: [opacity, to], filter: [filter, `blur(${shown ? 0 : MORPH_BLUR}px)`] }
            : { opacity: [opacity, to] },
          shown
            ? {
                ...springTiming('pop'),
                delay: turned ? 0 : SHEET_LEAD * tempo(),
                fill: 'backwards'
              }
            : { ...springTiming('settle'), fill: 'forwards' }
        );
      });
    });
  }

  onMount(() => {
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

<svelte:window bind:innerWidth={windowWidth} bind:innerHeight={windowHeight} />

<div
  class="island {className}"
  class:island--inline={inline}
  data-gone={geo.gone || undefined}
  bind:this={root}
  bind:clientWidth={width}
  style:left={inline ? undefined : `calc(50% + ${offsetLeft / 2 - CW / 2}px)`}
  style:width={inline ? undefined : `${CW}px`}
  style:height="{inline ? (open ? openH : PILL_H) : CH}px"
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
    <div class="swell" data-hover={(hovered && !open && motionLevel() === 'full') || undefined}>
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
            <path d={geo.budD} />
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
        <path class="shape" d={geo.d} />
        {#if geo.bud}
          <path class="shape" d={geo.budD} />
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
                {#if a.status === 'running' && a.phase}
                  <span class="face-phase">{a.phase}</span>
                {/if}
              </span>
              <ActivityMeter value={a.progress} tone={a.tone} status={a.status} />
            </div>
          {/if}
        </div>

        {#if shownFocused && (open || grow.current > 0.02)}
          {@const f = shownFocused}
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
              <span class="face-mark" {@attach morph(() => f.id)}>{@render face(f, 'md')}</span>
              <span class="sheet-who" {@attach morph(() => f.id)}>
                <span class="sheet-app" {@attach tip(() => f.title)}>{f.title}</span>
                {#if f.context}<span class="sheet-project" {@attach tip(() => f.context)}
                    >{f.context}</span
                  >{/if}
              </span>
              <span class="sheet-state sheet-state--{f.status}">
                <span class="line" {@attach morph(() => stateOf(f, labels), { size: true })}
                  >{stateOf(f, labels)}</span
                >
                {#if timed(f)}<span class="sheet-clock"
                    ><NumberRoll value={clock(elapsed(f, now))} /></span
                  >{/if}
                <ActivityMeter value={f.progress} tone={f.tone} status={f.status} />
              </span>
            </div>
            {#if f.phases?.length}
              <PhaseBar
                phases={f.phases}
                {now}
                running={f.status === 'running'}
                failed={f.status === 'error'}
                progress={f.status === 'running' ? f.progress : undefined}
                unknown={f.status === 'running' && f.progress == null}
              />
            {/if}
            {#if f.message || f.detail}
              <p class="sheet-msg line" {@attach morph(() => `${f.message}:${f.detail}`)}>
                {f.message ?? ''}{#if f.detail}<span class="sheet-detail"
                    >{f.message ? ' · ' : ''}{f.detail}</span
                  >{/if}
              </p>
            {/if}
            {#if onopen || ondismiss}
              <div class="sheet-actions">
                {#if onopen}
                  <button
                    type="button"
                    class="act act--open"
                    {@attach press('control')}
                    onclick={() => onopen(f.id)}>{labels.open}</button
                  >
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
        {/if}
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
      {#if others.length}
        <div
          class="stack"
          class:stack--scrolls={stackH > stackRoom}
          style:left="{CX - CARD_W / 2 - PAD}px"
          style:width="{CARD_W + PAD + Math.min(BAR, (CW - CARD_W) / 2)}px"
          style:max-height={inline ? undefined : `${stackRoom}px`}
          style:transform="translateY({cardH.current.toFixed(1)}px)"
          style:--stack-pad="{PAD}px"
          style:--stack-gap="{STACK_GAP}px"
        >
          <ul
            class="cards"
            role="list"
            bind:this={list}
            style:width="{CARD_W}px"
            {@attach reflow()}
          >
            {#each others as other, i (other.id)}
              <li data-id={other.id} in:join|global={{ index: i }} out:part|global={{ index: i }}>
                <button
                  type="button"
                  class="stacked"
                  style:height="{STACK_H}px"
                  aria-label="{headline(other, labels)}, show details"
                  onclick={() => show(other.id)}
                  {@attach press('card')}
                >
                  {@render face(other, 'sm')}
                  <span
                    class="face-text"
                    {@attach morph(() => `${other.id}:${stateOf(other, labels)}`)}
                  >
                    <span class="face-app face-app--{other.status}">{headline(other, labels)}</span>
                    {#if other.status === 'running' && other.phase}
                      <span class="face-phase">{other.phase}</span>
                    {/if}
                  </span>
                  <ActivityMeter value={other.progress} tone={other.tone} status={other.status} />
                </button>
              </li>
            {/each}
          </ul>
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
  }
  .swell {
    transform-origin: 50% 18px;
    transition: transform calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
  }
  .swell[data-hover] {
    transform: translateY(1px) scale(1.02);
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
  .face-mark {
    display: grid;
    flex-shrink: 0;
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
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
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
    align-items: center;
    gap: 0.375rem;
    color: var(--island-muted);
    font-size: var(--text-callout);
  }
  .sheet-state--success {
    color: var(--island-ok);
  }
  .sheet-state--error {
    color: var(--island-bad);
    font-weight: var(--weight-semibold);
  }
  .sheet-clock {
    text-box: trim-both cap alphabetic;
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
    border-radius: calc(var(--radius-control) * var(--corner-scale));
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
  @media (hover: hover) and (pointer: fine) {
    .act:hover {
      background: color-mix(in oklab, var(--island-fg) 22%, transparent);
    }
  }
  .act--open {
    background: var(--island-fg);
    color: var(--island-fill);
  }
  @media (hover: hover) and (pointer: fine) {
    .act--open:hover {
      background: color-mix(in oklab, var(--island-fg) 88%, var(--island-fill));
    }
  }
  .act:focus-visible,
  .stacked:focus-visible,
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .bud-face {
    display: grid;
    place-items: center;
    position: absolute;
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
  .stack {
    position: absolute;
    top: 0;
    box-sizing: border-box;
    padding: var(--stack-gap) var(--stack-pad) 0;
  }
  .stack--scrolls {
    overflow: hidden auto;
    overscroll-behavior: contain;
    padding-bottom: var(--stack-gap);
    pointer-events: auto;
  }
  .cards {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--stack-gap);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .cards > li {
    width: 100%;
  }
  .stacked {
    display: flex;
    width: 100%;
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
    top: 0;
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-strip) * var(--corner-scale));
    corner-shape: var(--corner);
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
    .hit--bud::after {
      inset-inline: -0.25rem;
    }
  }
</style>
