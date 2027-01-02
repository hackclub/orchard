<script lang="ts">
  import { tip } from '../overlays/tip.svelte';
  import { onMount, tick, untrack } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';
  import { arrive, depart, lift, reflow, springProgress, staggerDelay } from '../../motion/index';
  import { FADE, MORPH_BLUR, STAGGER, tempo, type SpringName } from '../../tokens/springs';
  import { Spring, motionLevel, shake, springTiming } from '../overlays/motion.svelte';
  import ActivityMark from './ActivityMark.svelte';
  import ActivityMeter from './ActivityMeter.svelte';
  import Announcer from './Announcer.svelte';
  import Bone from '../content/Bone.svelte';
  import NumberRoll from '../content/NumberRoll.svelte';
  import PhaseBar from './PhaseBar.svelte';
  import { islandRoom, swapIn, swapOut } from './motion.svelte';
  import { LABELS, announcements, clock, elapsed, headline, stateOf, timed } from './phase';
  import { renewed } from '../../motion/renewed';
  import type { LiveActivity, LiveIslandProps } from './types';

  let {
    activities,
    open = $bindable(false),
    mark = undefined,
    labels: words = {},
    inline = false,
    loading = false,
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
  const MIN_PILL = 208;
  const MAX_PILL = 288;
  const RISE = 28;
  const SHAKE = 7;
  const STACK_H = 52;
  const STACK_GAP = 8;
  const FACE_FROM = 0.88;
  const FACE_GONE = 0.33;
  const SHEET_FROM = 0.5;
  const SHEET_FULL = 0.95;
  const SHEET_SCALE = 0.96;
  const SPARE = 64;
  const SHOWS = 0.35;
  const SLAB = 100;
  const NECK_IN = 8;
  const NECK_PLUMP = 1.3;
  const CHEER = 1.07;
  const CHEER_OPEN = 1.02;
  const REST = 160;
  const TOP = 12;
  const PAD = 8;
  const BAR = 10;

  let ready = $state(false);
  let windowWidth = $state(CANVAS);
  let windowHeight = $state(CH);
  let width = $state(CANVAS);
  let now = $state(Date.now());
  let focusId = $state<string | null>(null);
  let hovered = $state(false);
  let faceW = $state(0);
  let sheetH = $state(132);
  let tone = $state<'success' | 'error'>('success');

  let root = $state<HTMLElement>();
  let stage = $state<HTMLElement>();
  let tint = $state<HTMLElement>();
  let cornerW = $state(56);
  let moving = $state(false);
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
  const cardTall = $derived(sheetH + SPARE);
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

  const round = (v: number) => Math.round(v * 10) / 10;
  const px = (v: number) => `${round(v)}px`;
  const sc = (v: number) => Math.max(0, v).toFixed(4);

  function plate(...at: [number, number, number, number]) {
    const [x, w, h, r] = at.map(round);
    const k = sc((2 * r) / cornerW);
    const [right, bottom] = [px(x + w - 2 * r), px(h - 2 * r)];
    return [
      `translate(${px(x)}, ${px(r)}) scale(${sc(w / SLAB)}, ${sc((h - 2 * r) / SLAB)})`,
      `translate(${px(x + r)}, 0) scale(${sc((w - 2 * r) / SLAB)}, ${sc(h / SLAB)})`,
      `translate(${px(x)}, 0) scale(${k})`,
      `translate(${right}, 0) scale(${k})`,
      `translate(${px(x)}, ${bottom}) scale(${k})`,
      `translate(${right}, ${bottom}) scale(${k})`
    ];
  }

  const geo = $derived.by(() => {
    const full = motionLevel() === 'full';
    const p = presence.current;
    const t1 = full ? Math.max(0, (p - SHOWS) / (1 - SHOWS)) : 1;
    const t2 = full ? clamp(p / SHOWS) : 1;
    const e = grow.current;
    const s = split.current;
    const baseH = lerp(DOT, PILL_H, t1);
    const baseW = lerp(DOT, pillW.current, t1);
    const w = lerp(baseW, CARD_W, e);
    const h = lerp(baseH, cardH.current, e);
    const r = Math.min(w / 2, h / 2, lerp(baseH / 2, cornerW / 2, clamp(e)));
    const mx = CX - (s * (BUD_GAP + 2 * BUD_R)) / 2;
    const right = mx + w / 2;
    const br = BUD_R * Math.min(1, t1) * lerp(0.55, 1, clamp(s));
    const bx = right - br + s * (BUD_GAP + 2 * br);
    const stretch = full ? Math.sin(Math.PI * clamp(s, 0, 1.3)) * 0.16 : 0;
    const cy = baseH / 2;
    const gap = bx - br - right;
    const neck = br * 1.4 * (1 - smooth(0.3, 0.78, s)) * NECK_PLUMP;
    const side = CX - CARD_W / 2;
    const tall = cardTall;
    const [clipL, clipR, clipY] = [
      mx - w / 2 - side,
      mx + w / 2 - side - CARD_W,
      Math.min(0, h - tall)
    ];
    const seen = clamp((e - SHEET_FROM) / (SHEET_FULL - SHEET_FROM));
    const size = full ? lerp(SHEET_SCALE, 1, seen) : 1;
    return {
      plate: plate(mx - w / 2, w, h, r),
      card: e > 0.5,
      mx,
      cy,
      br,
      bx,
      faceL: mx - baseW / 2,
      faceR: mx + baseW / 2,
      budAt: `translate(${px(bx - BUD_R)}, ${px(cy - BUD_R)}) scale(${sc((br * (1 + stretch)) / BUD_R)}, ${sc((br * (1 - stretch * 0.5)) / BUD_R)})`,
      neckAt: `translate(${px(right - NECK_IN)}, ${px(cy - neck / 2)}) scale(${sc((gap + NECK_IN * 2) / SLAB)}, ${sc(neck / SLAB)})`,
      necked: full && s > 0.02 && neck > 0.5 && gap > -NECK_IN,
      bud: s > 0.01 && br > 0.5,
      tall,
      clipA: `translate(${px(clipR)}, ${px(clipY)})`,
      clipB: `translate(${px(clipL - clipR)}, 0)`,
      sheetAt: `translate(${px(-clipL)}, ${px(-clipY)}) scale(${size.toFixed(4)})`,
      sheetAlpha: seen,
      sheetBlur: full && seen < 1 ? `blur(${((1 - seen) * MORPH_BLUR).toFixed(2)}px)` : 'none',
      budAlpha: clamp((s - 0.45) / 0.4) * clamp(t1),
      faceAlpha: clamp((t1 - FACE_FROM) / (1 - FACE_FROM)) * clamp(1 - e / FACE_GONE),
      rise: full ? -(1 - t2) * RISE : 0,
      alpha: full ? t2 : clamp(p),
      gone: p < 0.002 && activities.length === 0
    };
  });

  $effect(() => {
    void geo;
    moving = true;
    const id = setTimeout(() => (moving = false), REST);
    return () => clearTimeout(id);
  });

  function drive(spring: Spring, target: number, name: SpringName) {
    spring.to(target, name, !ready || motionLevel() !== 'full');
  }

  $effect(() => {
    const target = activities.length ? 1 : 0;
    untrack(() => presence.to(target, target ? 'glide' : 'settle', inline && !ready));
  });

  let sized = false;
  $effect(() => {
    const target = pillTarget;
    const still = !sized || motionLevel() !== 'full';
    untrack(() => pillW.to(target, 'glide', still || presence.current < SHOWS));
    sized = faceW > 0;
  });

  $effect(() => {
    const target = open ? 1 : 0;
    untrack(() => drive(grow, target, target ? 'glide' : 'settle'));
  });

  $effect(() => {
    const target = budOut ? 1 : 0;
    const name = target ? 'pop' : open ? 'settle' : 'glide';
    untrack(() => drive(split, target, name));
  });

  let measured = false;
  $effect(() => {
    const target = sheetH;
    untrack(() =>
      cardH.to(target, 'morph', !measured || grow.current < 0.01 || motionLevel() !== 'full')
    );
    measured = !!sheet;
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
          if (before) cheer();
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
    tint?.animate({ opacity: [0.55, 0] }, springTiming('cinematic'));
  }

  function cheer() {
    flash('success');
    if (motionLevel() !== 'full') return;
    stage?.animate({ scale: [String(open ? CHEER_OPEN : CHEER), '1'] }, springTiming('bouncy'));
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

  function beside(state: HTMLElement) {
    const sign = state.querySelector<HTMLElement>('.sheet-sign')!;
    const cell = state.querySelector<HTMLElement>('.cell--end')!;
    let placed = false;
    const place = () => {
      const word = [...cell.children].reverse().find((el) => !(el as HTMLElement).inert);
      if (!word) return;
      sign.style.translate = `${(word as HTMLElement).offsetLeft - cell.offsetLeft}px`;
      if (!placed) requestAnimationFrame(() => (sign.dataset.placed = ''));
      placed = true;
    };
    const sized = new ResizeObserver(place);
    const watch = () => {
      sized.disconnect();
      sized.observe(cell);
      for (const el of cell.children) sized.observe(el);
    };
    const swapped = new MutationObserver(watch);
    swapped.observe(cell, { childList: true });
    watch();
    return () => {
      sized.disconnect();
      swapped.disconnect();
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

{#snippet body()}
  {#each geo.plate as at, i (i)}
    <span class="piece {i < 2 ? 'slab' : 'corner'}" style:transform={at}></span>
  {/each}
{/snippet}

{#snippet saying(a: LiveActivity)}
  <span
    class="face-app face-app--{a.status}"
    class:face-app--long={headline(a, labels).length > 14}
    {@attach tip(() => headline(a, labels))}>{headline(a, labels)}</span
  >
  {#if a.status === 'running' && a.phase}
    <span class="cell face-step"
      >{#key a.phase}<span class="face-phase" in:swapIn out:swapOut>{a.phase}</span>{/key}</span
    >
  {/if}
{/snippet}

{#snippet meter(a: LiveActivity, value: number | undefined)}
  {#key `${a.id}:${a.status}`}
    <span in:swapIn out:swapOut><ActivityMeter {value} tone={a.tone} status={a.status} /></span>
  {/key}
{/snippet}

{#snippet lead(a: LiveActivity)}
  {#key `${a.id}:${a.status === 'running' || a.status}`}
    <span in:swapIn out:swapOut>
      {#if a.status === 'running'}
        {@render face(a, 'sm')}
      {:else}
        <span class="glyph glyph--{a.status}"><ActivityMeter status={a.status} /></span>
      {/if}
    </span>
  {/key}
{/snippet}

{#snippet trail(a: LiveActivity)}
  {#key `${a.id}:${a.status}`}
    <span class="end" class:end--mark={a.status !== 'running'} in:swapIn out:swapOut>
      {#if a.status === 'running'}
        <ActivityMeter value={a.progress} tone={a.tone} />
      {:else}
        {@render face(a, 'sm')}
      {/if}
    </span>
  {/key}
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
  <span class="ruler" aria-hidden="true" bind:offsetWidth={cornerW}></span>
  {#if loading && !activities.length}
    <div class="waiting" out:swapOut>
      <span class="spoken" role="status">Loading activity</span>
      <Bone width="{MIN_PILL}px" height="{PILL_H}px" radius="var(--radius-pill)" shape="round" />
    </div>
  {/if}
  <div
    class="lift"
    bind:this={stage}
    style:transform="translateY({geo.rise}px)"
    style:opacity={geo.alpha}
    style:transform-origin="{geo.mx}px {PILL_H / 2}px"
    data-moving={moving || undefined}
  >
    <div class="swell" data-hover={(hovered && !open && motionLevel() === 'full') || undefined}>
      <div class="canvas" class:canvas--card={geo.card} aria-hidden="true">
        {@render body()}
        {#if geo.necked}
          <svg
            class="piece neck"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style:transform={geo.neckAt}
          >
            <path d="M0 0C34 38 66 38 100 0V100C66 62 34 62 0 100Z" />
          </svg>
        {/if}
        {#if geo.bud}<span class="piece bud" style:transform={geo.budAt}></span>{/if}
        <span class="tint tint--{tone}" bind:this={tint}>{@render body()}</span>
      </div>

      <div class="main-layer">
        {#if shownPrimary}
          {@const a = shownPrimary}
          <div
            class="face"
            style:transform="translate({px(geo.faceL)}, {px(geo.cy - PILL_H / 2)})"
            style:opacity={geo.faceAlpha}
          >
            <div class="face-row" data-status={a.status} {@attach measure((w) => (faceW = w))}>
              <span class="face-mark cell">{@render lead(a)}</span>
              <span class="cell face-cell"
                >{#key `${a.id}:${a.status}:${headline(a, labels)}`}<span
                    class="face-text"
                    in:swapIn
                    out:swapOut>{@render saying(a)}</span
                  >{/key}</span
              >
            </div>
          </div>
          <span
            class="face-meter cell"
            style:transform="translate({px(geo.faceR)}, {px(geo.cy - PILL_H / 2)})"
            style:opacity={geo.faceAlpha}>{@render trail(a)}</span
          >
        {/if}

        {#if shownFocused && (open || grow.current > 0.02)}
          {@const f = shownFocused}
          <div
            class="clip"
            style:left="{CX - CARD_W / 2}px"
            style:width="{CARD_W}px"
            style:height="{geo.tall}px"
            style:transform={geo.clipA}
          >
            <div class="clip" style:transform={geo.clipB}>
              <div
                class="sheet"
                class:sheet--live={open}
                role="dialog"
                aria-label={headline(f, labels)}
                tabindex="-1"
                inert={!open}
                bind:this={sheet}
                style:transform={geo.sheetAt}
                style:opacity={geo.sheetAlpha}
                style:filter={geo.sheetBlur}
                {@attach measure((_, h) => (sheetH = h))}
              >
                <div class="sheet-head">
                  <span class="face-mark cell"
                    >{#key f.id}<span in:swapIn out:swapOut>{@render face(f, 'md')}</span
                      >{/key}</span
                  >
                  <span class="cell sheet-names"
                    >{#key f.id}<span class="sheet-who" in:swapIn out:swapOut>
                        <span class="sheet-app" {@attach tip(() => f.title)}>{f.title}</span>
                        {#if f.context}<span class="sheet-project" {@attach tip(() => f.context)}
                            >{f.context}</span
                          >{/if}
                      </span>{/key}</span
                  >
                  <span class="sheet-state" {@attach beside}>
                    <span class="cell sheet-sign">{@render meter(f, undefined)}</span>
                    <span class="cell cell--end"
                      >{#key `${f.id}:${f.status}:${stateOf(f, labels)}`}<span
                          class="line sheet-word sheet-word--{f.status}"
                          in:swapIn
                          out:swapOut>{stateOf(f, labels)}</span
                        >{/key}</span
                    >
                    {#if timed(f)}<span class="sheet-clock"
                        ><NumberRoll value={clock(elapsed(f, now))} /></span
                      >{/if}
                  </span>
                </div>
                {#if f.phases?.length}
                  <span class="cell"
                    >{#key f.id}<span in:swapIn out:swapOut
                        ><PhaseBar
                          phases={f.phases}
                          {now}
                          running={f.status === 'running'}
                          failed={f.status === 'error'}
                          progress={f.status === 'running' ? f.progress : undefined}
                          unknown={f.status === 'running' && f.progress == null}
                        /></span
                      >{/key}</span
                  >
                {/if}
                {#if f.message || f.detail}
                  <div class="cell">
                    {#key `${f.id}:${f.status}:${f.message}`}<p
                        class="sheet-msg line"
                        in:swapIn
                        out:swapOut
                      >
                        {f.message ?? ''}{#if f.detail}<span class="sheet-detail"
                            >{f.message ? ' · ' : ''}{f.detail}</span
                          >{/if}
                      </p>{/key}
                  </div>
                {/if}
                {#if onopen || ondismiss}
                  <div class="sheet-actions">
                    {#if onopen}
                      <button
                        type="button"
                        class="act act--open"
                        {@attach lift('control')}
                        onclick={() => onopen(f.id)}>{labels.open}</button
                      >
                    {/if}
                    {#if ondismiss}
                      {@const word = f.status === 'running' ? labels.cancel : labels.dismiss}
                      <button
                        type="button"
                        class="act"
                        {@attach lift('control')}
                        onclick={() => {
                          close(true);
                          ondismiss(f.id);
                        }}
                        ><span class="cell cell--mid"
                          >{#key word}<span in:swapIn out:swapOut>{word}</span>{/key}</span
                        ></button
                      >
                    {/if}
                  </div>
                {/if}
              </div>
            </div>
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
          <span class="face-mark cell"
            >{#key shownSecondary.id}<span in:swapIn out:swapOut
                >{@render face(shownSecondary, 'sm')}</span
              >{/key}</span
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
                  {@attach lift('row')}
                >
                  {@render face(other, 'sm')}
                  <span class="cell face-cell"
                    >{#key `${other.status}:${headline(other, labels)}`}<span
                        class="face-text"
                        in:swapIn
                        out:swapOut>{@render saying(other)}</span
                      >{/key}</span
                  >
                  <span class="cell">{@render meter(other, other.progress)}</span>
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
    --island-muted: color-mix(in oklab, var(--island-fg) 62%, transparent);
    --island-ok: color-mix(in oklab, var(--green-7) 78%, var(--island-fg));
    --island-bad: color-mix(in oklab, var(--red-7) 72%, var(--island-fg));
    --island-pad: calc(var(--space-1) * 3.5);
    --status-success: var(--island-ok);
    --status-error: var(--island-bad);
    --progress-ground: var(--island-fill);
    --progress-well: color-mix(in oklab, var(--island-fg) 14%, transparent);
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
  .waiting {
    visibility: visible;
    position: absolute;
    top: 0;
    left: 50%;
    translate: -50% 0;
  }
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .island--inline {
    position: relative;
    top: auto;
    z-index: auto;
    width: 100%;
    overflow-x: clip;
    overflow-clip-margin: var(--space-4);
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
    transform: scale(1.02);
  }
  .canvas {
    position: absolute;
    top: 0;
    left: 0;
    filter: drop-shadow(0 0 0.6px var(--island-edge)) drop-shadow(0 8px 18px var(--island-shadow));
  }
  .piece {
    position: absolute;
    top: 0;
    left: 0;
    background: var(--island-paint, var(--island-fill));
    transform-origin: 0 0;
  }
  .lift[data-moving] :is(.piece, .clip, .face, .face-meter, .sheet) {
    will-change: transform;
  }
  .slab {
    width: 100px;
    height: 100px;
  }
  .ruler,
  .corner {
    width: calc(var(--radius-card) * var(--corner-scale) * 2);
    height: calc(var(--radius-card) * var(--corner-scale) * 2);
  }
  .ruler {
    position: absolute;
    visibility: hidden;
  }
  .corner {
    border-radius: 50%;
    corner-shape: var(--corner-capsule);
  }
  .canvas--card .corner {
    corner-shape: var(--corner);
  }
  .bud {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 50%;
    transform-origin: center;
  }
  .neck {
    width: 100px;
    height: 100px;
    background: none;
    fill: var(--island-fill);
  }
  .tint {
    position: absolute;
    top: 0;
    left: 0;
    opacity: 0;
    pointer-events: none;
  }
  .tint--success {
    --island-paint: var(--green-7);
  }
  .tint--error {
    --island-paint: var(--red-7);
  }

  .main-layer {
    position: absolute;
    inset: 0;
    color: var(--island-fg);
  }
  .cell {
    display: grid;
    min-width: 0;
    grid-template-columns: minmax(0, 1fr);
  }
  .cell > :global(*) {
    grid-area: 1 / 1;
    min-width: 0;
  }
  .cell--end {
    justify-items: end;
  }
  .cell--end > .line {
    max-width: 100%;
  }
  .cell--mid {
    place-items: center;
  }
  .face,
  .face-meter {
    position: absolute;
    top: 0;
    left: 0;
  }
  .face-meter {
    width: 2.25rem;
    height: 2.25rem;
    margin-left: -2.25rem;
    place-items: center end;
  }
  .end {
    display: grid;
    margin-right: var(--space-3);
  }
  .end--mark {
    margin-right: 0.375rem;
  }
  .face-row {
    --face-gap: calc(var(--space-5) / 2);
    display: flex;
    box-sizing: border-box;
    align-items: center;
    gap: var(--face-gap);
    width: max-content;
    min-width: var(--pill-min);
    max-width: var(--pill-max);
    height: 2.25rem;
    padding-inline: 0.375rem calc(var(--space-3) + var(--space-4) + var(--face-gap));
  }
  .face-row[data-status='success'],
  .face-row[data-status='error'] {
    padding-inline-end: calc(0.375rem + var(--space-6) + var(--face-gap));
  }
  .glyph {
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
  }
  .glyph--success {
    background: color-mix(in oklab, var(--island-ok) 22%, transparent);
  }
  .glyph--error {
    background: color-mix(in oklab, var(--island-bad) 22%, transparent);
  }
  .face-cell {
    flex: 1;
  }
  .face-mark {
    flex-shrink: 0;
  }
  .face-text {
    display: flex;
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
    flex-shrink: 3;
    min-width: 0;
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
  }
  .face-app--long {
    flex-shrink: 1000;
    min-width: 5.5rem;
  }
  .face-app--success {
    color: var(--island-ok);
  }
  .face-app--error {
    color: var(--island-bad);
    font-weight: var(--weight-semibold);
  }
  .face-step {
    max-width: min(9rem, calc(100% - 0.375rem));
  }
  .face-phase {
    color: var(--island-muted);
    font-size: var(--text-callout);
  }
  .clip {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    overflow: clip;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    pointer-events: none;
  }
  .sheet {
    container: island-sheet / inline-size;
    position: absolute;
    top: 0;
    left: 0;
    box-sizing: border-box;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--island-pad);
    padding: var(--island-pad);
    pointer-events: none;
    outline: none;
  }
  .sheet:focus-visible {
    border-radius: calc(var(--radius-card) * var(--corner-scale));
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
  .sheet-names {
    flex: 0 1 auto;
  }
  .sheet-who {
    display: flex;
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
    flex: 1 0 auto;
    max-width: min(60%, calc(100% - 9.5rem));
    margin-left: auto;
    align-items: center;
    gap: 0.375rem;
    color: var(--island-muted);
    font-size: var(--text-callout);
  }
  .sheet-state > .cell--end {
    flex: 1;
  }
  .sheet-sign {
    flex-shrink: 0;
  }
  .sheet-sign[data-placed] {
    transition: translate calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  @container island-sheet (max-width: 20rem) {
    .sheet-head {
      flex-wrap: wrap;
      row-gap: var(--space-3);
    }
    .sheet-names {
      flex: 1 1 8rem;
    }
    .sheet-state {
      flex-basis: 100%;
      max-width: none;
    }
    .sheet-state > .cell--end {
      justify-items: start;
    }
  }
  .sheet-word--success {
    color: var(--island-ok);
  }
  .sheet-word--error {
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
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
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
  .act:focus-visible {
    outline-color: var(--island-muted);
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
    right: -0.75rem;
    bottom: -0.5rem;
    min-width: 1.5rem;
    height: 1.25rem;
    border-radius: var(--radius-pill);
    background: var(--island-fg);
    color: var(--island-fill);
    font-size: var(--text-micro);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-callout);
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
    padding: 0 var(--space-3);
    border: none;
    border-radius: var(--radius-card);
    corner-shape: var(--corner-capsule);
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
    border-radius: var(--radius-pill);
    corner-shape: var(--corner-capsule);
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
