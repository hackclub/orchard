<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { ArrowUpRight, Check, CircleAlert, Info, TriangleAlert, X } from 'lucide-svelte';
  import {
    SPRINGS,
    sampleSpring,
    tempo,
    type SpringName,
    type SpringSpec
  } from '../../tokens/springs';
  import { arrive, depart, press, reflow } from '../../motion/index';
  import { Spinner } from '../content';
  import { motionLevel, shake, springTiming } from '../overlays/motion.svelte';
  import { settleDown } from '../data/list-motion';
  import ActivityMark from './ActivityMark.svelte';
  import Announcer from './Announcer.svelte';
  import NumberRoll from '../content/NumberRoll.svelte';
  import PhaseBar from './PhaseBar.svelte';
  import { islandRoom, leave, stay } from './motion.svelte';
  import {
    LABELS,
    ago,
    announcements,
    timed,
    clock,
    elapsed,
    headline,
    phaseColor,
    stateOf
  } from './phase';
  import type { LiveActivity, NotifierProps, RecentNote } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    activities,
    recent = [],
    open = $bindable(false),
    mark = undefined,
    labels: words = {},
    recentLabel = 'Recent',
    inline = false,
    offsetLeft = 0,
    onopen = undefined,
    ondismiss = undefined,
    class: className = ''
  }: NotifierProps = $props();

  type Rect = { x: number; y: number; w: number; h: number; r: number };
  type ShownBud = { id: string; live: LiveActivity; leaving: boolean };
  type HeadFace = { key: string; live: LiveActivity };
  type Target = {
    rect: Rect;
    face: boolean;
    attached: boolean;
    anchor?: Rect;
    birth?: Rect;
    leaving?: boolean;
  };
  type Blob = {
    group?: HTMLElement;
    pieces: HTMLElement[];
    neck?: HTMLElement;
    face?: HTMLElement;
    faceIn?: HTMLElement;
    from: Rect;
    to: Rect;
    anim?: Animation;
    spec?: SpringSpec;
    applied: boolean;
    faceApplied: boolean;
    faceOn: boolean;
    leaving: boolean;
  };

  const PILL = 36;
  const GAP = 8;
  const BUD = 36;
  const DOT = 10;
  const OV = 6;
  const SIDE = 8;
  const TOP = 16;
  const MIN_HEAD = 196;
  const MAX_HEAD = 320;
  const CARD = 368;
  const MAX_BUDS = 2;
  const NOTES = 4;
  const SHAKE = 5;
  const STEP = 1000 / 120;
  const FACE_LEAD = 60;
  const FACE_LEAD_ALONE = 90;
  const SWAP_LEAD = 40;

  const ICONS = { success: Check, error: CircleAlert, warning: TriangleAlert, info: Info };

  const uid = $props.id();

  let rmax = 22.5;
  let ready = false;
  let headRowW = $state(MIN_HEAD);
  let contentH = $state(160);
  let budShown = $state.raw<ShownBud[]>([]);
  let headFaces = $state<HeadFace[]>([]);
  let now = $state(Date.now());
  let windowWidth = $state(1024);
  let windowHeight = $state(768);
  let ownWidth = $state(1024);
  let root = $state<HTMLElement>();
  let headButton = $state<HTMLButtonElement>();
  let sheetEl = $state<HTMLElement>();

  const blobs = new Map<string, Blob>();
  const seenStatus = new Map<string, LiveActivity['status']>();
  let lastHeadId: string | undefined;

  const labels = $derived({ ...LABELS, ...words });
  const room = $derived((inline ? ownWidth : windowWidth) - SIDE * 2);
  const sheetMax = $derived(inline ? Infinity : Math.max(PILL * 3, windowHeight - TOP * 2));
  const sheetH = $derived(Math.min(contentH, sheetMax));
  const cardW = $derived(Math.min(CARD, room));
  const primary = $derived(
    activities.find((activity) => activity.status !== 'running') ?? activities[0]
  );
  const buds = $derived(
    activities.filter((activity) => activity.id !== primary?.id).slice(0, MAX_BUDS)
  );
  const headMax = $derived(Math.min(MAX_HEAD, room - buds.length * (BUD + GAP)));
  const budById = $derived(new Map(budShown.map((bud) => [bud.id, bud])));
  const budIds = $derived(budShown.map((bud) => bud.id));
  const notes = $derived(recent.slice(0, NOTES));

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    w: lerp(a.w, b.w, t),
    h: lerp(a.h, b.h, t),
    r: lerp(a.r, b.r, t)
  });
  const sameRect = (a: Rect, b: Rect) =>
    (['x', 'y', 'w', 'h', 'r'] as const).every((side) => Math.abs(a[side] - b[side]) < 0.25);
  const isDot = (rect: Rect) => rect.w <= DOT + 0.5 && rect.h <= DOT + 0.5;
  const overlaps = (rect: Rect, anchor: Rect) => rect.x < anchor.x + anchor.w - 0.5;
  const dot: Rect = { x: -DOT / 2, y: (PILL - DOT) / 2, w: DOT, h: DOT, r: DOT / 2 };

  function under(anchor: Rect): Rect {
    const size = Math.max(4, Math.min(BUD, anchor.h) - 6);
    return { x: anchor.x + anchor.w - size - 3, y: anchor.y + 3, w: size, h: size, r: size / 2 };
  }

  $effect(() => {
    const want = buds;
    untrack(() => {
      const wanted = new Map(want.map((live) => [live.id, live]));
      const next = budShown.map((bud) => {
        const live = wanted.get(bud.id);
        if (live) return { ...bud, live, leaving: false };
        return bud.leaving ? bud : { ...bud, leaving: true };
      });
      for (const live of want)
        if (!next.some((bud) => bud.id === live.id))
          next.push({ id: live.id, live, leaving: false });
      budShown = next;
    });
  });

  $effect(() => {
    const list = activities.map(({ id, status }) => ({ id, status }));
    untrack(() => {
      for (const { id, status } of list) {
        const before = seenStatus.get(id);
        seenStatus.set(id, status);
        if (status === 'error' && before && before !== 'error')
          queueMicrotask(() => shakeBlob(lastHeadId === id ? 'head' : `bud:${id}`));
      }
      for (const id of seenStatus.keys())
        if (!list.some((activity) => activity.id === id)) seenStatus.delete(id);
    });
  });

  $effect(() => {
    if (!open && !activities.some((activity) => activity.status === 'running')) return;
    const id = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(id);
  });

  $effect(() => {
    if (!activities.length) untrack(() => open && close());
  });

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

  islandRoom(() => (inline || !activities.length ? 0 : (open ? sheetH : PILL) + GAP + 4));

  function openSheet() {
    if (!activities.length) return;
    now = Date.now();
    open = true;
    requestAnimationFrame(() => sheetEl?.focus({ preventScroll: true }));
  }

  function close(refocus = false) {
    open = false;
    if (refocus) requestAnimationFrame(() => headButton?.focus({ preventScroll: true }));
  }

  const plan = $derived.by(() => {
    const out = new Map<string, Target>();
    const on = activities.length > 0;
    const free = on && !open ? budShown.filter((bud) => !bud.leaving).length : 0;
    const headW = Math.min(headMax, Math.max(Math.min(MIN_HEAD, headMax), headRowW));
    const center = -(free * (BUD + GAP)) / 2;
    const closed: Rect = { x: center - headW / 2, y: 0, w: headW, h: PILL, r: PILL / 2 };
    const card: Rect = { x: -cardW / 2, y: 0, w: cardW, h: sheetH, r: rmax };
    const head = !on ? dot : open ? card : closed;
    out.set('head', { rect: head, face: on && !open, attached: false });
    out.set('sheet', { rect: head, face: on && open, attached: false });
    let place = 0;
    for (const bud of budShown) {
      const tucked = bud.leaving || !on || open;
      const tuck = under(head);
      const rect: Rect = {
        x: head.x + head.w + GAP + place * (BUD + GAP),
        y: 0,
        w: BUD,
        h: BUD,
        r: BUD / 2
      };
      if (!tucked) place++;
      out.set(`bud:${bud.id}`, {
        rect: tucked ? tuck : rect,
        face: !tucked,
        attached: tucked,
        anchor: head,
        birth: tuck,
        leaving: bud.leaving
      });
    }
    return out;
  });

  $effect(() => {
    void plan;
    schedule();
  });

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      apply();
    });
  }

  function part(id: string, kind: 'group' | 'face') {
    return (el: HTMLElement) => {
      const blob: Blob = blobs.get(id) ?? {
        pieces: [],
        from: dot,
        to: dot,
        applied: false,
        faceApplied: false,
        faceOn: false,
        leaving: false
      };
      blobs.set(id, blob);
      if (kind === 'group') {
        blob.group = el;
        blob.pieces = [...el.querySelectorAll<HTMLElement>('.piece')];
        blob.neck = el.querySelector<HTMLElement>('.neck') ?? undefined;
      } else {
        blob.face = el;
        blob.faceIn = el.querySelector<HTMLElement>('.face-in') ?? el;
      }
      schedule();
      return () => {
        queueMicrotask(() => {
          if (el.isConnected) return;
          const current = blobs.get(id);
          if (!current) return;
          if (kind === 'group' && current.group === el) {
            current.group = undefined;
            current.applied = false;
          }
          if (kind === 'face' && current.face === el) {
            current.face = undefined;
            current.faceApplied = false;
          }
          if (!current.group && !current.face) blobs.delete(id);
        });
      };
    };
  }

  const curves = new Map<string, number[]>();
  function pointsOf(spec: SpringSpec) {
    const scale = Math.round(tempo() * 20) / 20;
    const key = `${spec.response}:${spec.damping}:${scale}`;
    let pts = curves.get(key);
    if (!pts) {
      pts = sampleSpring(spec, STEP, scale).points;
      curves.set(key, pts);
    }
    return pts;
  }

  function currentRect(b: Blob): Rect {
    const an = b.anim;
    if (!an || !b.spec || an.playState === 'finished' || an.playState === 'idle') return b.to;
    const t = Number(an.currentTime) || 0;
    if (t <= 0) return b.from;
    const pts = pointsOf(b.spec);
    const x = t / STEP;
    const i = Math.floor(x);
    if (i >= pts.length - 1) return b.to;
    return lerpRect(b.from, b.to, pts[i] + (pts[i + 1] - pts[i]) * (x - i));
  }

  function moving(id?: string) {
    const b = id ? blobs.get(id) : undefined;
    return !!b?.anim && b.anim.playState === 'running' && !sameRect(currentRect(b), b.to);
  }

  const px = (v: number) => `${Math.round(v * 100) / 100}px`;
  const sc = (v: number) => Math.max(v, 0.001).toFixed(4);

  function shapeOf(rc: Rect): string[] {
    const r = Math.max(0, Math.min(rc.r, rc.w / 2, rc.h / 2));
    const k = sc(r / rmax);
    const inner = (v: number) => sc(Math.max(0, v) / 100);
    const right = rc.x + rc.w - 2 * r;
    const bottom = rc.y + rc.h - 2 * r;
    return [
      `translate(${px(rc.x)}, ${px(rc.y + r)}) scale(${inner(rc.w)}, ${inner(rc.h - 2 * r)})`,
      `translate(${px(rc.x + r)}, ${px(rc.y)}) scale(${inner(rc.w - 2 * r)}, ${inner(rc.h)})`,
      `translate(${px(rc.x)}, ${px(rc.y)}) scale(${k})`,
      `translate(${px(right)}, ${px(rc.y)}) scale(${k})`,
      `translate(${px(rc.x)}, ${px(bottom)}) scale(${k})`,
      `translate(${px(right)}, ${px(bottom)}) scale(${k})`
    ];
  }

  const placeOf = (rc: Rect) => `translate(${px(rc.x)}, ${px(rc.y)})`;

  function stop(el: Element, id: string) {
    for (const a of el.getAnimations()) if (a.id === id) a.cancel();
  }

  function snap(b: Blob, rc: Rect) {
    b.from = rc;
    b.to = rc;
    b.anim = undefined;
    const tf = shapeOf(rc);
    b.pieces.forEach((el, i) => {
      stop(el, 'shape');
      el.style.transform = tf[i];
    });
    if (b.face) {
      stop(b.face, 'shape');
      b.face.style.transform = placeOf(rc);
      b.face.style.width = px(rc.w);
      b.face.style.height = px(rc.h);
    }
  }

  function fadeGroup(b: Blob, on: boolean, name: SpringName = 'pop') {
    const el = b.group;
    if (!el) return undefined;
    const cur = getComputedStyle(el).opacity;
    stop(el, 'fade');
    el.style.opacity = on ? '1' : '0';
    if (!ready || motionLevel() === 'off') return undefined;
    const an = el.animate({ opacity: [cur, on ? '1' : '0'] }, springTiming(on ? name : 'settle'));
    an.id = 'fade';
    return an;
  }

  function fadeFace(b: Blob, on: boolean, delay = 0) {
    b.faceOn = on;
    const el = b.faceIn;
    if (b.face) b.face.inert = !on;
    if (!el) return;
    const cur = Number(getComputedStyle(el).opacity);
    stop(el, 'fade');
    el.style.opacity = on ? '1' : '0';
    if (!ready || motionLevel() === 'off') return;
    const blur = motionLevel() === 'full';
    const kf: PropertyIndexedKeyframes = on
      ? blur
        ? { opacity: [cur, 1], filter: ['blur(4px)', 'blur(0px)'] }
        : { opacity: [cur, 1] }
      : blur
        ? { opacity: [cur, 0], filter: ['blur(0px)', 'blur(4px)'] }
        : { opacity: [cur, 0] };
    const an = el.animate(kf, {
      ...(on ? { ...springTiming('glide'), delay } : springTiming('settle')),
      fill: 'backwards'
    });
    an.id = 'fade';
  }

  function neckFrames(a: Rect, from: Rect, to: Rect, detach: boolean, pts: number[]): Keyframe[] {
    const last = pts.length - 1;
    const stride = Math.max(1, Math.ceil(last / 48));
    const idx: number[] = [];
    for (let i = 0; i < last; i += stride) idx.push(i);
    idx.push(last);
    let broken = false;
    return idx.map((i) => {
      const b = lerpRect(from, to, pts[i]);
      const gap = b.x - (a.x + a.w);
      const span = Math.min(a.h, b.h);
      let k = gap <= 0 ? 1 : 1 - gap / (GAP * (detach ? 0.9 : 1));
      if (detach && k <= 0) broken = true;
      k = broken ? 0 : Math.min(1, Math.max(0, k));
      const width = Math.max(1, span * (0.16 + 0.5 * k));
      const length = Math.max(1, gap + OV * 2);
      const middle = (a.y + a.h / 2 + b.y + b.h / 2) / 2;
      const transform = `translate(${px(a.x + a.w - OV)}, ${px(middle - width / 2)}) scale(${sc(length / 100)}, ${sc(width / 100)})`;
      return { offset: i / last, transform, opacity: k > 0 ? 1 : 0 };
    });
  }

  function neck(b: Blob, t: Target, from: Rect, to: Rect, spec: SpringSpec) {
    if (!b.neck || !t.anchor || moving('head')) return;
    const detach = !t.attached && overlaps(from, t.anchor) && !overlaps(to, t.anchor);
    const attach = t.attached && !overlaps(from, t.anchor);
    if (!detach && !attach) return;
    const pts = pointsOf(spec);
    stop(b.neck, 'neck');
    b.neck.animate(neckFrames(t.anchor, from, to, detach, pts), {
      duration: (pts.length - 1) * STEP,
      easing: 'linear'
    }).id = 'neck';
  }

  function springFor(from: Rect, to: Rect, t: Target): SpringName {
    if (t.leaving) return 'settle';
    if (isDot(from) || isDot(to) || to.h > from.h + 4) return 'morph';
    if (to.h < from.h - 4) return 'glide';
    return t.anchor && overlaps(from, t.anchor) && !t.attached ? 'morph' : 'glide';
  }

  function settleLeave(id: string, b: Blob, an?: Animation) {
    const done = () => {
      if (blobs.get(id) !== b || !b.leaving) return;
      budShown = budShown.filter((bud) => `bud:${bud.id}` !== id || !bud.leaving);
    };
    if (an) an.finished.then(done, () => {});
    else queueMicrotask(done);
  }

  function moveStill(id: string, b: Blob, t: Target, appearing: boolean, vanishing: boolean) {
    const reduced = ready && motionLevel() === 'reduced';
    if (!reduced || !(t.leaving || vanishing)) {
      snap(b, t.rect);
      if (reduced && appearing) fadeGroup(b, true, 'glide');
      else if (b.group) b.group.style.opacity = isDot(t.rect) ? '0' : '1';
      if (t.leaving) settleLeave(id, b);
      return;
    }
    const an = fadeGroup(b, false);
    b.to = t.rect;
    an?.finished.then(
      () => {
        if (b.to === t.rect) snap(b, t.rect);
      },
      () => {}
    );
    if (t.leaving) settleLeave(id, b, an);
  }

  function move(id: string, b: Blob, t: Target, start?: Rect) {
    const from = start ?? currentRect(b);
    const to = t.rect;
    const appearing = isDot(from) && !isDot(to);
    const vanishing = isDot(to) && !isDot(from);
    if (!ready || motionLevel() !== 'full')
      return moveStill(id, b, t, (appearing || !!start) && !isDot(to), vanishing);
    const name = springFor(from, to, t);
    const timing = { ...springTiming(name), fill: 'backwards' as const };
    b.from = from;
    b.to = to;
    b.spec = SPRINGS[name];
    const before = shapeOf(from);
    const after = shapeOf(to);
    b.pieces.forEach((el, i) => {
      stop(el, 'shape');
      el.style.transform = after[i];
      const an = el.animate([{ transform: before[i] }, { transform: after[i] }], timing);
      an.id = 'shape';
      if (i === 0) b.anim = an;
    });
    if (b.face) {
      stop(b.face, 'shape');
      b.face.style.width = px(to.w);
      b.face.style.height = px(to.h);
      b.face.style.transform = placeOf(to);
      b.face.animate([{ transform: placeOf(from) }, { transform: placeOf(to) }], timing).id =
        'shape';
    }
    if (id === 'head' && sheetEl) {
      stop(sheetEl, 'height');
      if (Math.abs(from.w - to.w) < 1)
        sheetEl.animate({ height: [px(from.h), px(to.h)] }, timing).id = 'height';
    }
    if (appearing) fadeGroup(b, true);
    if (vanishing) fadeGroup(b, false);
    neck(b, t, from, to, b.spec);
    if (t.leaving) settleLeave(id, b, b.anim);
  }

  function applyShape(id: string, b: Blob, t: Target) {
    if (!b.applied) {
      b.applied = true;
      const birth = inline && !ready ? t.rect : (t.birth ?? (ready ? t.rect : dot));
      snap(b, birth);
      const faded = isDot(birth) || (ready && motionLevel() === 'reduced');
      if (b.group) b.group.style.opacity = faded ? '0' : '1';
      if (!sameRect(birth, t.rect) || faded) move(id, b, t, birth);
      return;
    }
    if (t.leaving && !b.leaving) {
      b.leaving = true;
      return move(id, b, t);
    }
    if (!t.leaving) b.leaving = false;
    if (!sameRect(b.to, t.rect)) move(id, b, t);
  }

  function applyFace(b: Blob, t: Target) {
    if (!b.faceApplied) {
      b.faceApplied = true;
      b.faceOn = false;
      if (b.faceIn) b.faceIn.style.opacity = '0';
      if (b.face) b.face.inert = true;
    }
    if (t.face !== b.faceOn) fadeFace(b, t.face, (b.group ? FACE_LEAD : FACE_LEAD_ALONE) * tempo());
  }

  function apply() {
    for (const [id, target] of plan) {
      const blob = blobs.get(id);
      if (!blob) continue;
      if (blob.group) applyShape(id, blob, target);
      if (blob.face) applyFace(blob, target);
    }
    lastHeadId = primary?.id ?? lastHeadId;
  }

  function shakeBlob(id: string) {
    const blob = blobs.get(id);
    shake(SHAKE, blob?.group, blob?.face);
  }

  function measure(set: (el: HTMLElement) => void) {
    return (el: HTMLElement) => {
      set(el);
      const observer = new ResizeObserver(() => set(el));
      observer.observe(el);
      return () => observer.disconnect();
    };
  }

  const measureHead = measure((el) => (headRowW = Math.ceil(el.offsetWidth)));
  const measureSheet = measure((el) => (contentH = Math.ceil(el.offsetHeight)));

  $effect(() => {
    const live = primary;
    if (!live) return;
    const key = `${live.id}:${live.status}`;
    untrack(() => {
      const top = headFaces.at(-1);
      if (top?.key === key) {
        top.live = live;
        return;
      }
      headFaces = [...headFaces.filter((face) => face.key !== key).slice(-2), { key, live }];
    });
  });

  function blurIn(el: HTMLElement, delay = 0) {
    if (!ready || motionLevel() === 'off') return;
    const frames: PropertyIndexedKeyframes =
      motionLevel() === 'full'
        ? { opacity: [0, 1], filter: ['blur(4px)', 'blur(0px)'] }
        : { opacity: [0, 1] };
    el.animate(frames, { ...springTiming('glide'), delay, fill: 'backwards' });
  }

  function swapIn(el: HTMLElement) {
    blurIn(el);
  }

  function headSwap(key: string) {
    return (el: HTMLElement) => {
      let entered = false;
      $effect(() => {
        const current = headFaces.at(-1)?.key === key;
        const many = headFaces.length > 1;
        untrack(() => {
          if (current) stay(el);
          if (current && !entered) {
            entered = true;
            if (many) blurIn(el, SWAP_LEAD * tempo());
            return;
          }
          if (current) return;
          const drop = () => (headFaces = headFaces.filter((face) => face.key !== key));
          if (!ready || motionLevel() === 'off') return drop();
          const frames: PropertyIndexedKeyframes =
            motionLevel() === 'full'
              ? { opacity: [1, 0], filter: ['blur(0px)', 'blur(4px)'] }
              : { opacity: [1, 0] };
          leave(el, frames, drop);
        });
      });
    };
  }

  onMount(() => {
    const scale = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--corner-scale')
    );
    rmax = 18 * (Number.isFinite(scale) && scale > 0 ? scale : 1);
    const frame = requestAnimationFrame(() => {
      ready = true;
      schedule();
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<svelte:window bind:innerWidth={windowWidth} bind:innerHeight={windowHeight} />

{#snippet body()}
  <span class="piece slab"></span>
  <span class="piece slab"></span>
  <span class="piece corner"></span>
  <span class="piece corner"></span>
  <span class="piece corner"></span>
  <span class="piece corner"></span>
  <span class="neck">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0C34 38 66 38 100 0V100C66 62 34 62 0 100Z" />
    </svg>
  </span>
{/snippet}

{#snippet face(live: LiveActivity)}
  {#if mark}{@render mark(live, 'sm')}{:else}
    <ActivityMark title={live.title} image={live.image} icon={live.icon} />
  {/if}
{/snippet}

{#snippet glyph(live: LiveActivity)}
  {#if live.status !== 'running'}
    {@render toneGlyph(live.status)}
  {:else}
    <span
      class="glyph"
      data-tone="phase"
      style:--phase={live.tone ? phaseColor(live.tone) : undefined}
    >
      {#if live.progress == null}<Spinner size={14} />{:else}
        <svg class="meter" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <circle class="meter-track" cx="8" cy="8" r="6" />
          <circle
            class="meter-fill"
            cx="8"
            cy="8"
            r="6"
            pathLength="100"
            stroke-dasharray="100"
            stroke-dashoffset={100 - Math.min(1, Math.max(0, live.progress)) * 100}
          />
        </svg>
      {/if}
    </span>
  {/if}
{/snippet}

{#snippet toneGlyph(tone: RecentNote['tone'], small = false)}
  {@const Icon = ICONS[tone]}
  <span class="glyph" class:glyph--small={small} data-tone={tone}>
    <Icon size={small ? 14 : 16} strokeWidth={2.25} aria-hidden="true" />
  </span>
{/snippet}

<div
  class="notifier {className}"
  class:notifier--inline={inline}
  bind:this={root}
  bind:clientWidth={ownWidth}
  style:left={inline ? undefined : `calc(50% + ${offsetLeft / 2}px)`}
  style:height={inline ? `${open ? sheetH : PILL}px` : undefined}
  style:--card-w="{cardW}px"
  style:--head-max="{headMax}px"
  style:--sheet-max={inline ? undefined : `${sheetMax}px`}
>
  <Announcer events={announcements(activities, labels)} />

  <div class="matter" aria-hidden="true">
    {#each budIds as id (id)}
      <div class="blob" {@attach part(`bud:${id}`, 'group')}>{@render body()}</div>
    {/each}
    <div class="blob" {@attach part('head', 'group')}>{@render body()}</div>
  </div>

  <div class="faces">
    {#each budIds as id (id)}
      {@const bud = budById.get(id)}
      {#if bud}
        <button
          type="button"
          class="face bud-face"
          aria-label="{headline(bud.live, labels)}, show activity"
          {@attach part(`bud:${id}`, 'face')}
          onclick={openSheet}
        >
          <span class="face-in">
            {#if bud.live.status === 'running'}{@render face(bud.live)}{:else}{@render glyph(
                bud.live
              )}{/if}
          </span>
        </button>
      {/if}
    {/each}

    <button
      type="button"
      class="face head-face"
      bind:this={headButton}
      aria-expanded={open}
      aria-controls="{uid}-sheet"
      aria-label={primary ? `${headline(primary, labels)}, show activity` : 'Activity'}
      {@attach part('head', 'face')}
      onclick={openSheet}
    >
      <span class="face-in head-stack">
        {#each headFaces as { key, live }, i (key)}
          <span
            class="head-row"
            class:head-row--past={i !== headFaces.length - 1}
            {@attach headSwap(key)}
            {@attach i === headFaces.length - 1 && measureHead}
          >
            {@render glyph(live)}
            <span class="head-text">
              <span
                class="head-title line"
                data-tone={live.status}
                {@attach tip(() => headline(live, labels))}>{headline(live, labels)}</span
              >
              {#if live.status === 'running' && live.phase}
                {#key live.phase}
                  <span class="head-sub head-sub--phase line" {@attach swapIn}>{live.phase}</span>
                {/key}
              {:else if live.status === 'error' && live.message}
                <span class="head-sub line" {@attach tip(() => live.message)}>{live.message}</span>
              {/if}
            </span>
            {#if timed(live)}
              <span class="head-clock line"><NumberRoll value={clock(elapsed(live, now))} /></span>
            {/if}
            {@render face(live)}
          </span>
        {/each}
      </span>
    </button>

    <div
      class="face sheet"
      class:sheet--scrolls={contentH > sheetMax}
      id="{uid}-sheet"
      role="dialog"
      aria-label="Activity"
      tabindex="-1"
      bind:this={sheetEl}
      {@attach part('sheet', 'face')}
    >
      <div class="face-in sheet-in" {@attach measureSheet}>
        <ul class="lives" {@attach reflow()}>
          {#each activities as live (live.id)}
            <li class="live" in:arrive out:depart>
              <div class="live-top">
                {@render glyph(live)}
                <span class="who">
                  <span class="live-title line" {@attach tip(() => live.title)}>{live.title}</span>
                  {#if live.context}
                    <span class="context line" {@attach tip(() => live.context)}
                      >{live.context}</span
                    >
                  {/if}
                </span>
                <span class="state line" data-tone={live.status}>{stateOf(live, labels)}</span>
                {#if timed(live)}
                  <span class="live-clock line"
                    ><NumberRoll value={clock(elapsed(live, now))} /></span
                  >
                {/if}
                {#if onopen || ondismiss}
                  <span class="acts">
                    {#if onopen}
                      <button
                        type="button"
                        class="act"
                        {@attach press('control')}
                        aria-label="{labels.open} {live.title}"
                        {@attach tip(() => labels.open)}
                        onclick={() => onopen(live.id)}><ArrowUpRight size={14} /></button
                      >
                    {/if}
                    {#if ondismiss}
                      <button
                        type="button"
                        class="act"
                        {@attach press('control')}
                        aria-label="{labels.dismiss} {live.title}"
                        {@attach tip(() => labels.dismiss)}
                        onclick={() => ondismiss(live.id)}><X size={14} /></button
                      >
                    {/if}
                  </span>
                {/if}
              </div>
              {#if live.phases?.length}
                <div class="phases">
                  <PhaseBar
                    phases={live.phases}
                    {now}
                    running={live.status === 'running'}
                    failed={live.status === 'error'}
                    progress={live.status === 'success' ? 1 : (live.progress ?? null)}
                  />
                </div>
              {/if}
              {#if live.message || live.detail}
                <p class="message line">
                  {live.message ?? ''}{#if live.detail}<span class="detail"
                      >{live.message ? ' · ' : ''}{live.detail}</span
                    >{/if}
                </p>
              {/if}
            </li>
          {/each}
        </ul>
        {#if notes.length}
          <div class="recent" in:arrive out:depart {@attach settleDown}>
            <span class="caption line" id="{uid}-recent">{recentLabel}</span>
            <ul class="notes" aria-labelledby="{uid}-recent" {@attach reflow()}>
              {#each notes as note (note.id)}
                <li class="note" in:arrive out:depart>
                  {@render toneGlyph(note.tone, true)}
                  <span class="note-title line" {@attach tip(() => note.title)}>{note.title}</span>
                  <span class="ago line">{ago(note.at, now)}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .notifier {
    --nf-fill: var(--bg-raised);
    --live-r: max(var(--radius-floor), var(--radius-panel) - var(--space-2));
    --nf-edge: color-mix(in oklab, var(--neutral-10) 17%, transparent);
    --nf-shade: color-mix(in oklab, var(--neutral-10) 9%, transparent);
    --nf-shade-far: color-mix(in oklab, var(--neutral-10) 10%, transparent);
    --nf-wash: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    --nf-wash-strong: color-mix(in oklab, var(--neutral-10) 11%, transparent);
    position: fixed;
    top: 1rem;
    z-index: var(--z-toast);
    width: 0;
    height: 0;
    pointer-events: none;
    color: var(--text-default);
    font-size: var(--text-callout);
  }
  :global(:root.dark) .notifier {
    --nf-fill: color-mix(in oklab, var(--neutral-1) 72%, black);
    --nf-edge: color-mix(in oklab, var(--neutral-10) 16%, transparent);
    --nf-shade: color-mix(in oklab, black 34%, transparent);
    --nf-shade-far: color-mix(in oklab, black 42%, transparent);
    --nf-wash: color-mix(in oklab, var(--neutral-10) 8%, transparent);
    --nf-wash-strong: color-mix(in oklab, var(--neutral-10) 14%, transparent);
    --phase-neutral: var(--neutral-8);
    --phase-amber-soft: var(--amber-8);
    --phase-green-soft: var(--green-9);
  }
  .notifier--inline {
    position: relative;
    top: auto;
    z-index: auto;
    width: 100%;
  }
  .notifier--inline > :is(.matter, .faces) {
    left: 50%;
  }

  .matter {
    position: absolute;
    top: 0;
    left: 0;
    filter: drop-shadow(0 0 0.5px var(--nf-edge)) drop-shadow(0 2px 3px var(--nf-shade))
      drop-shadow(0 10px 20px var(--nf-shade-far));
  }
  .blob {
    position: absolute;
    top: 0;
    left: 0;
    opacity: 0;
  }
  .piece,
  .neck {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }
  .piece {
    background: var(--nf-fill);
  }
  .slab {
    width: 100px;
    height: 100px;
  }
  .corner {
    width: calc(2.25rem * var(--corner-scale));
    height: calc(2.25rem * var(--corner-scale));
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .neck {
    width: 100px;
    height: 100px;
    opacity: 0;
  }
  .neck svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: var(--nf-fill);
  }

  .faces {
    position: absolute;
    top: 0;
    left: 0;
  }
  .face {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: auto;
    outline: none;
  }
  .face-in {
    opacity: 0;
  }
  button.face {
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    cursor: pointer;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  button.face:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .line {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }

  .glyph {
    --tone: var(--status-neutral-solid);
    --tone-ink: var(--status-neutral);
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 1.5rem;
    height: 1.5rem;
    color: var(--tone-ink);
  }
  .glyph--small {
    width: 1.25rem;
    height: 1.25rem;
  }
  [data-tone='success'] {
    --tone: var(--status-success-solid);
    --tone-ink: var(--status-success);
  }
  [data-tone='error'] {
    --tone: var(--status-error-solid);
    --tone-ink: var(--status-error);
  }
  [data-tone='warning'] {
    --tone: var(--status-warning-solid);
    --tone-ink: var(--status-warning);
  }
  [data-tone='info'] {
    --tone: var(--status-info-solid);
    --tone-ink: var(--status-info);
  }
  .glyph[data-tone='phase'] {
    --tone: var(--phase, var(--neutral-7));
    --tone-ink: color-mix(in oklab, var(--tone) 72%, var(--text-default));
  }
  .meter {
    transform: rotate(-90deg);
  }
  .meter-track,
  .meter-fill {
    fill: none;
    stroke-width: 2.25;
  }
  .meter-track {
    stroke: color-mix(in oklab, var(--tone) 26%, transparent);
  }
  .meter-fill {
    stroke: var(--tone-ink);
    stroke-linecap: round;
    transition: stroke-dashoffset var(--spring-glide-duration) var(--spring-glide);
  }

  .head-face {
    display: grid;
    place-items: center;
  }
  .head-stack {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
  }
  .head-row {
    grid-area: 1 / 1;
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    width: max-content;
    max-width: var(--head-max);
    height: 2.25rem;
    padding-inline: 0.375rem;
  }
  .head-row--past {
    pointer-events: none;
  }
  .head-text {
    display: flex;
    flex: 1;
    align-items: baseline;
    gap: 0.375rem;
    min-width: 0;
    padding-inline-end: 0.125rem;
  }
  .head-title {
    flex-shrink: 0;
    max-width: min(11rem, 100%);
    font-weight: var(--weight-medium);
  }
  .head-title[data-tone='error'] {
    font-weight: var(--weight-semibold);
  }
  .head-title[data-tone='success'] {
    font-weight: var(--weight-regular);
  }
  .head-sub {
    min-width: 0;
    color: var(--text-muted);
  }
  .head-title:has(~ .head-sub--phase) {
    flex-shrink: 1;
    min-width: 0;
  }
  .head-sub--phase {
    flex-shrink: 0;
    max-width: min(9rem, calc(100% - 0.375rem));
  }
  .head-clock {
    flex-shrink: 0;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }

  .bud-face {
    display: grid;
    place-items: center;
    border-radius: 50%;
  }
  .bud-face .face-in {
    display: grid;
    place-items: center;
  }

  .sheet {
    width: var(--card-w);
    max-height: var(--sheet-max, none);
    overflow: hidden;
    overscroll-behavior: contain;
    transform: translateX(calc(var(--card-w) / -2));
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .sheet--scrolls {
    overflow-y: auto;
  }
  .sheet:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .sheet-in {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-2);
  }
  .lives,
  .notes {
    position: relative;
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .lives {
    gap: var(--space-1);
  }
  .live {
    display: flex;
    flex-direction: column;
    gap: var(--gap-related);
    padding: var(--space-2);
    border-radius: calc(var(--live-r) * var(--corner-scale));
    corner-shape: var(--corner);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .live:hover,
  .live:focus-within {
    background: var(--nf-wash);
  }
  .live-top {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    min-height: 1.5rem;
  }
  .who {
    display: flex;
    flex: 1;
    align-items: baseline;
    gap: 0.375rem;
    min-width: 0;
  }
  .live-title {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 9rem;
    font-weight: var(--weight-medium);
  }
  .context {
    flex: 0 1000 auto;
    min-width: 0;
    color: var(--text-faint);
    font-size: var(--text-caption);
  }
  .state {
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .state[data-tone='success'] {
    color: var(--status-success);
  }
  .state[data-tone='error'] {
    color: var(--status-error);
    font-weight: var(--weight-semibold);
  }
  .live-clock {
    flex-shrink: 0;
    min-width: 2rem;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-align: end;
  }
  .acts {
    position: absolute;
    top: 50%;
    right: -0.25rem;
    display: flex;
    gap: 2px;
    translate: 0 -50%;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .live:hover .acts,
  .live:focus-within .acts {
    opacity: 1;
  }
  .state,
  .live-clock {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .live:hover :is(.state, .live-clock),
  .live:focus-within :is(.state, .live-clock) {
    opacity: 0;
  }
  .act {
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    padding: 0;
    border: none;
    border-radius: calc(
      max(var(--radius-floor), var(--live-r) - var(--space-1)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    --motion-also:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out);
  }
  .act:hover {
    background: var(--nf-wash-strong);
    color: var(--text-default);
  }
  .act:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .phases {
    margin-inline-start: 2rem;
  }
  .message {
    margin: 0 0 0 2rem;
    color: var(--text-default);
  }
  .detail {
    color: var(--text-muted);
  }
  .recent {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding-inline: var(--space-2);
    padding-block-end: var(--space-2);
  }
  .caption {
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }
  .notes {
    gap: var(--gap-related);
  }
  .note {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    min-width: 0;
  }
  .note-title {
    flex: 1;
    min-width: 0;
    color: var(--text-muted);
  }
  .ago {
    flex-shrink: 0;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }

  @media (hover: none) {
    .acts {
      position: static;
      translate: none;
      opacity: 1;
    }
    .live:is(:hover, :focus-within) :is(.state, .live-clock) {
      opacity: 1;
    }
  }
  @media (pointer: coarse) {
    .act {
      position: relative;
    }
    .act::after,
    button.face::after {
      content: '';
      position: absolute;
      inset: -0.625rem -0.0625rem;
    }
    button.face::after {
      inset: -0.25rem 0;
    }
  }
  :global(html.motion-reduce) .meter-fill {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .meter-fill {
      transition: none;
    }
  }
</style>
