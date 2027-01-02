<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { onMount, untrack } from 'svelte';
  import { ArrowUpRight, Check, CircleAlert, Info, TriangleAlert, X } from '@lucide/svelte';
  import { ARRIVE, RIPPLE, tempo, type SpringName } from '../../tokens/springs';
  import {
    arrive,
    depart,
    flight,
    lift,
    reflow,
    swipe,
    type Flight,
    type Lead
  } from '../../motion/index';
  import { keepFocus } from '../lists/focus';
  import NumberRoll from '../content/NumberRoll.svelte';
  import { motionLevel, springTiming } from '../overlays/motion.svelte';
  import { settleDown } from '../data/list-motion';
  import ActivityMark from './ActivityMark.svelte';
  import ActivityMeter from './ActivityMeter.svelte';
  import Announcer from './Announcer.svelte';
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
  type Side = keyof Rect;
  type HeadFace = { key: string; live: LiveActivity };
  type Target = {
    rect: Rect;
    size?: Rect;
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
    window?: HTMLElement;
    from: Rect;
    to: Rect;
    size?: Rect;
    anim?: Animation;
    trip?: Flight<Side>;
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
  const HEAD_IN = 10;
  const FACE_LEAD = 60;
  const FACE_LEAD_ALONE = 40;
  const VANISH_LEAD = 60;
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
  let away = $state(false);
  let windowWidth = $state(1024);
  let windowHeight = $state(768);
  let ownWidth = $state(1024);
  let root = $state<HTMLElement>();
  let headButton = $state<HTMLButtonElement>();
  let sheetEl = $state<HTMLElement>();

  let before: HTMLElement | undefined;

  const blobs = new Map<string, Blob>();
  const plays = new WeakMap<Element, Map<string, Animation>>();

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
  const SIDES: Side[] = ['x', 'y', 'w', 'h', 'r'];
  const STILL: Rect = { x: 0, y: 0, w: 0, h: 0, r: 0 };
  const sameRect = (a: Rect, b: Rect) => SIDES.every((side) => Math.abs(a[side] - b[side]) < 0.25);
  const isDot = (rect: Rect) => rect.w <= DOT + 0.5 && rect.h <= DOT + 0.5;
  const overlaps = (rect: Rect, anchor: Rect) => rect.x < anchor.x + anchor.w - 0.5;
  const dot: Rect = $derived({
    x: -DOT / 2,
    y: inline ? (PILL - DOT) / 2 : -TOP - DOT * 2,
    w: DOT,
    h: DOT,
    r: DOT / 2
  });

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

  const ticking = $derived(
    !away && (open || activities.some((activity) => activity.status === 'running'))
  );

  $effect.pre(() => {
    if (!ticking) return;
    now = Date.now();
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

  $effect(() => {
    if (!inline || !root) return;
    const { style } = root;
    const near = new IntersectionObserver((all) => (away = !all.at(-1)!.isIntersecting), {
      rootMargin: '50px'
    });
    const far = new IntersectionObserver(
      (all) => style.setProperty('--matter', all.at(-1)!.isIntersecting ? 'visible' : 'hidden'),
      { rootMargin: '100%' }
    );
    near.observe(root);
    far.observe(root);
    return () => {
      near.disconnect();
      far.disconnect();
      style.removeProperty('--matter');
      away = false;
    };
  });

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
    out.set('head', { rect: head, size: closed, face: on && !open, attached: false });
    out.set('sheet', { rect: head, size: card, face: on && open, attached: false });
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
        size: { ...rect, w: BUD, h: BUD },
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
        from: untrack(() => dot),
        to: untrack(() => dot),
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
        blob.window = el.closest<HTMLElement>('.sheet-window') ?? undefined;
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

  function current(b: Blob): { rect: Rect; speed: Rect } {
    const an = b.anim;
    if (!an || !b.trip || an.playState === 'finished' || an.playState === 'idle')
      return { rect: b.to, speed: STILL };
    const now = b.trip.at(Number(an.currentTime) || 0);
    const pick = (key: 'value' | 'velocity') =>
      Object.fromEntries(SIDES.map((side) => [side, now[side][key]])) as Rect;
    return { rect: pick('value'), speed: pick('velocity') };
  }

  function carryOver(b: Blob): Lead<Side> {
    const { anim, trip, to } = b;
    const since = Number(anim?.currentTime) || 0;
    const runs = trip && anim?.playState === 'running';
    const rest = Object.fromEntries(
      SIDES.map((side) => [side, { value: to[side], velocity: 0 }])
    ) as Record<Side, { value: number; velocity: number }>;
    return {
      ms: (ARRIVE.lag + RIPPLE.step * RIPPLE.cap) * tempo(),
      at: (ms) => (runs ? trip.at(since + ms) : rest)
    };
  }

  function moving(id?: string) {
    const b = id ? blobs.get(id) : undefined;
    return !!b?.anim && b.anim.playState === 'running' && !sameRect(current(b).rect, b.to);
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

  function faceOf(id: string, rc: Rect, size: Rect): string {
    if (id === 'sheet')
      return `translate(${px(rc.x)}, ${px(rc.y)}) scale(${sc(Math.max(0.001, rc.w / size.w))})`;
    const scale = Math.min(1, rc.w / size.w);
    const grown = id === 'head' ? (rc.h - PILL) / Math.max(1, sheetH - PILL) : 0;
    const open = Math.min(1, Math.max(0, grown * 2));
    const x = rc.x + lerp((rc.w - size.w * scale) / 2, HEAD_IN, open);
    const y = rc.y + (grown > 0 ? HEAD_IN * open : (rc.h - size.h * scale) / 2);
    return `translate(${px(x)}, ${px(y)}) scale(${sc(scale)})`;
  }

  function slide(b: Blob, rects: Rect[], size: Rect, timing: KeyframeAnimationOptions) {
    const { face, window: pane } = b;
    if (!face || !pane) return undefined;
    const scales = rects.map((rc) => Math.max(0.001, rc.w / size.w));
    const tall = Math.ceil(Math.max(size.h, ...rects.map((rc, i) => rc.h / scales[i])));
    pane.style.height = px(tall);
    pane.dataset.moving = '';
    play(
      face,
      'shape',
      { transform: rects.map((rc, i) => `translateY(${px(tall - rc.h / scales[i])})`) },
      timing
    );
    return play(
      pane,
      'shape',
      {
        transform: rects.map(
          (rc, i) =>
            `translate(${px(rc.x)}, ${px(rc.y + rc.h - tall * scales[i])}) scale(${sc(scales[i])})`
        )
      },
      timing
    );
  }

  function stop(el: Element, id: string) {
    const own = plays.get(el);
    own?.get(id)?.cancel();
    own?.delete(id);
  }

  function play(
    el: Element,
    id: string,
    frames: Keyframe[] | PropertyIndexedKeyframes,
    timing: KeyframeAnimationOptions
  ) {
    const animation = el.animate(frames, timing);
    animation.id = id;
    const own = plays.get(el) ?? new Map<string, Animation>();
    own.set(id, animation);
    plays.set(el, own);
    return animation;
  }

  function rest(mover: HTMLElement) {
    delete mover.dataset.moving;
    if (mover.matches('.sheet-window')) mover.style.height = '';
  }

  function wears(id: string, rc: Rect) {
    return id === 'sheet' && Math.abs(rc.w - cardW) < 1;
  }

  function snap(id: string, b: Blob, rc: Rect) {
    b.from = rc;
    b.to = rc;
    b.anim = undefined;
    const tf = shapeOf(rc);
    b.pieces.forEach((el, i) => {
      stop(el, 'shape');
      el.style.transform = tf[i];
    });
    if (b.face) {
      const mover = b.window ?? b.face;
      stop(b.face, 'shape');
      stop(mover, 'shape');
      rest(mover);
      const size = b.size ?? rc;
      const still = motionLevel() !== 'full' && !id.startsWith('bud:');
      mover.style.transform = faceOf(id, still ? size : rc, size);
      b.face.style.width = px(size.w);
      b.face.style.height = px(size.h);
    }
  }

  function fadeGroup(b: Blob, on: boolean, name: SpringName = 'pop', delay = 0) {
    const el = b.group;
    if (!el) return undefined;
    const cur = getComputedStyle(el).opacity;
    stop(el, 'fade');
    el.style.opacity = on ? '1' : '0';
    if (!ready || motionLevel() === 'off') return undefined;
    return play(
      el,
      'fade',
      { opacity: [cur, on ? '1' : '0'] },
      {
        ...springTiming(on ? name : 'settle'),
        delay,
        fill: 'backwards'
      }
    );
  }

  function worn(b: Blob) {
    if (!b.faceIn) return undefined;
    const { opacity, filter } = getComputedStyle(b.faceIn);
    return { opacity, filter };
  }

  function fadeFace(b: Blob, on: boolean, was: ReturnType<typeof worn>, delay = 0) {
    b.faceOn = on;
    const { face, faceIn: el } = b;
    if (!el || !face || !was) return;
    const { opacity: cur, filter } = was;
    face.inert = !on;
    stop(el, 'fade');
    el.style.opacity = on ? '1' : '0';
    if (on) face.style.visibility = '';
    if (!ready || motionLevel() === 'off') {
      if (!on) face.style.visibility = 'hidden';
      return;
    }
    const timing: KeyframeAnimationOptions = {
      ...(on ? { ...springTiming('glide'), delay } : springTiming('settle')),
      fill: 'backwards'
    };
    const frames: PropertyIndexedKeyframes = { opacity: [cur, on ? '1' : '0'] };
    if (motionLevel() === 'full') {
      const blur = on && cur === '0' ? 'blur(4px)' : filter === 'none' ? 'blur(0px)' : filter;
      frames.filter = [blur, on ? 'blur(0px)' : 'blur(4px)'];
    }
    const fade = play(el, 'fade', frames, timing);
    const shape = b.anim?.finished.catch(() => {});
    Promise.all([fade.finished, shape]).then(
      () => {
        if (plays.get(el)?.get('fade') !== fade) return;
        if (!on) face.style.visibility = 'hidden';
      },
      () => {}
    );
  }

  function neckFrames(a: Rect, trip: Flight<Side>, detach: boolean): Keyframe[] {
    const last = trip.frames.x.length - 1;
    let broken = false;
    return trip.frames.x.map((x, i) => {
      const [y, h] = [trip.frames.y[i], trip.frames.h[i]];
      const gap = x - (a.x + a.w);
      const span = Math.min(a.h, h);
      let k = gap <= 0 ? 1 : 1 - gap / (GAP * (detach ? 0.9 : 1));
      if (detach && k <= 0) broken = true;
      k = broken ? 0 : Math.min(1, Math.max(0, k));
      const width = Math.max(1, span * (0.16 + 0.5 * k));
      const length = Math.max(1, gap + OV * 2);
      const middle = (a.y + a.h / 2 + y + h / 2) / 2;
      const transform = `translate(${px(a.x + a.w - OV)}, ${px(middle - width / 2)}) scale(${sc(length / 100)}, ${sc(width / 100)})`;
      return { offset: i / last, transform, opacity: k > 0 ? 1 : 0 };
    });
  }

  function neck(b: Blob, t: Target, from: Rect, to: Rect, trip: Flight<Side>) {
    if (!b.neck || !t.anchor || moving('head')) return;
    const detach = !t.attached && overlaps(from, t.anchor) && !overlaps(to, t.anchor);
    const attach = t.attached && !overlaps(from, t.anchor);
    if (!detach && !attach) return;
    stop(b.neck, 'neck');
    play(b.neck, 'neck', neckFrames(t.anchor, trip, detach), {
      duration: trip.duration,
      easing: 'linear'
    });
  }

  function springFor(from: Rect, to: Rect, t: Target): SpringName {
    if (t.leaving || isDot(to)) return 'smooth';
    if (isDot(from)) return 'bounce';
    if (Math.abs(to.w - from.w) < 1 && Math.abs(to.h - from.h) > 1)
      return to.h > from.h ? 'glide' : 'settle';
    if (to.h > from.h + 4) return 'expand';
    if (to.h < from.h - 4) return 'glide';
    return t.anchor && overlaps(from, t.anchor) && !t.attached ? 'bounce' : 'glide';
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
      snap(id, b, t.rect);
      if (reduced && appearing) fadeGroup(b, true, 'glide');
      else if (b.group) b.group.style.opacity = isDot(t.rect) ? '0' : '1';
      if (t.leaving) settleLeave(id, b);
      return;
    }
    const an = fadeGroup(b, false);
    b.to = t.rect;
    an?.finished.then(
      () => {
        if (b.to === t.rect) snap(id, b, t.rect);
      },
      () => {}
    );
    if (t.leaving) settleLeave(id, b, an);
  }

  function move(id: string, b: Blob, t: Target, start?: Rect) {
    const now = current(b);
    const from = start ?? now.rect;
    const speed = start ? STILL : now.speed;
    const to = t.rect;
    const appearing = isDot(from) && !isDot(to);
    const vanishing = isDot(to) && !isDot(from);
    if (!ready || motionLevel() !== 'full')
      return moveStill(id, b, t, (appearing || !!start) && !isDot(to), vanishing);
    const name = springFor(from, to, t);
    const closes = !start && wears('sheet', b.to) && wears('sheet', to) && to.h < b.to.h;
    const trip = flight(
      Object.fromEntries(
        SIDES.map((side) => [side, { from: from[side], to: to[side], velocity: speed[side] }])
      ) as Record<Side, { from: number; to: number; velocity: number }>,
      name,
      { lead: closes ? carryOver(b) : undefined }
    );
    const rects = trip.frames.x.map(
      (_, i) => Object.fromEntries(SIDES.map((side) => [side, trip.frames[side][i]])) as Rect
    );
    const timing = { duration: trip.duration, easing: 'linear' };
    b.from = from;
    b.to = to;
    b.trip = trip;
    const shapes = rects.map(shapeOf);
    b.pieces.forEach((el, i) => {
      stop(el, 'shape');
      el.style.transform = shapes.at(-1)![i];
      const an = play(el, 'shape', { transform: shapes.map((shape) => shape[i]) }, timing);
      if (i === 0) b.anim = an;
    });
    if (b.face) {
      const mover = b.window ?? b.face;
      stop(b.face, 'shape');
      stop(mover, 'shape');
      const size = b.size ?? to;
      mover.style.transform = faceOf(id, to, size);
      b.face.style.width = px(size.w);
      b.face.style.height = px(size.h);
      const an =
        slide(b, rects, size, timing) ??
        play(mover, 'shape', { transform: rects.map((rect) => faceOf(id, rect, size)) }, timing);
      if (!b.pieces.length) b.anim = an;
      mover.dataset.moving = '';
      an.finished.then(
        () => rest(mover),
        () => {}
      );
    }
    if (appearing) fadeGroup(b, true);
    if (vanishing) fadeGroup(b, false, 'pop', VANISH_LEAD * tempo());
    neck(b, t, from, to, trip);
    if (t.leaving) settleLeave(id, b, b.anim);
  }

  function applyShape(id: string, b: Blob, t: Target) {
    b.size = t.size;
    if (!b.applied) {
      b.applied = true;
      const birth = inline && !ready ? t.rect : (t.birth ?? (ready ? t.rect : dot));
      snap(id, b, birth);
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

  function hideFace(b: Blob) {
    if (b.faceApplied || !b.face) return;
    b.faceApplied = true;
    b.faceOn = false;
    if (b.faceIn) b.faceIn.style.opacity = '0';
    b.face.inert = true;
    b.face.style.visibility = 'hidden';
  }

  function apply() {
    const shown = [...plan].flatMap(([id, target]) => {
      const blob = blobs.get(id);
      return blob ? [{ id, blob, target }] : [];
    });
    for (const { blob } of shown) hideFace(blob);
    const turning = shown
      .filter(({ blob, target }) => blob.face && target.face !== blob.faceOn)
      .map(({ blob, target }) => ({ blob, on: target.face, was: worn(blob) }));
    for (const { id, blob, target } of shown)
      if (blob.group || (blob.face && id === 'sheet')) applyShape(id, blob, target);
    for (const { blob, on, was } of turning)
      fadeFace(blob, on, was, (blob.group ? FACE_LEAD : FACE_LEAD_ALONE) * tempo());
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
  <span
    class="glyph"
    data-tone={live.status === 'running' ? 'phase' : live.status}
    style:--phase={live.status === 'running' && live.tone ? phaseColor(live.tone) : undefined}
    ><ActivityMeter
      value={live.progress}
      tone={live.tone}
      status={live.status}
      unknown="spin"
    /></span
  >
{/snippet}

{#snippet toneGlyph(tone: RecentNote['tone'], small = false)}
  {@const Mark = ICONS[tone]}
  <span class="glyph" class:glyph--small={small} data-tone={tone}>
    <Icon icon={Mark} size={small ? 12 : 14} weight="semibold" />
  </span>
{/snippet}

<div
  class="notifier {className}"
  class:notifier--inline={inline}
  class:notifier--away={away}
  bind:this={root}
  onfocusin={(e) => {
    if (e.relatedTarget instanceof HTMLElement && !root?.contains(e.relatedTarget))
      before = e.relatedTarget;
  }}
  bind:clientWidth={ownWidth}
  style:left={inline ? undefined : `calc(50% + ${offsetLeft / 2}px)`}
  style:height={inline ? `${open ? sheetH : PILL}px` : undefined}
  style:--card-w="{cardW}px"
  class:tight={headMax < 168}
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
              <span class="head-clock"><NumberRoll value={clock(elapsed(live, now))} /></span>
            {/if}
            {@render face(live)}
          </span>
        {/each}
      </span>
    </button>

    <div class="sheet-window">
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
          <ul
            class="lives"
            {@attach reflow()}
            {@attach keepFocus(() => (activities.length ? sheetEl : before), '.act--dismiss')}
          >
            {#each activities as live (live.id)}
              <li
                class="live"
                in:arrive
                out:depart={{ toward: 'left' }}
                {@attach swipe({
                  sides: () => (inline ? ['left'] : ['left', 'right']),
                  enabled: () => !!ondismiss,
                  ondismiss: () => ondismiss?.(live.id)
                })}
              >
                <div class="live-top">
                  {@render glyph(live)}
                  <span class="who">
                    <span class="live-title line" {@attach tip(() => live.title)}>{live.title}</span
                    >
                    {#if live.context}
                      <span class="context line" {@attach tip(() => live.context)}
                        >{live.context}</span
                      >
                    {/if}
                  </span>
                  <span class="state line" data-tone={live.status}>{stateOf(live, labels)}</span>
                  {#if timed(live)}
                    <span class="live-clock"><NumberRoll value={clock(elapsed(live, now))} /></span>
                  {/if}
                  {#if onopen || ondismiss}
                    <span class="acts">
                      {#if onopen}
                        <button
                          type="button"
                          class="act"
                          {@attach lift('control')}
                          aria-label="{labels.open} {live.title}"
                          {@attach tip(() => labels.open)}
                          onclick={() => onopen(live.id)}
                          ><Icon icon={ArrowUpRight} text="footnote" /></button
                        >
                      {/if}
                      {#if ondismiss}
                        <button
                          type="button"
                          class="act act--dismiss"
                          {@attach lift('control')}
                          aria-label="{labels.dismiss} {live.title}"
                          {@attach tip(() => labels.dismiss)}
                          onclick={() => ondismiss(live.id)}><Icon icon={X} text="micro" /></button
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
                      progress={live.status === 'success' ? 1 : live.progress}
                      unknown={live.progress == null}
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
                    <span class="note-title line" {@attach tip(() => note.title)}>{note.title}</span
                    >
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
</div>

<style>
  .notifier {
    --live-r: max(var(--radius-floor), var(--radius-panel) - var(--space-3));
    --nf-gap: calc(var(--space-2) + var(--space-1) / 2);
    position: fixed;
    top: 1rem;
    z-index: var(--z-toast);
    width: 0;
    height: 0;
    pointer-events: none;
    color: var(--text-default);
    font-size: var(--text-callout);
  }
  .notifier--inline {
    position: relative;
    top: auto;
    z-index: auto;
    width: 100%;
  }
  .notifier--away :global(*) {
    animation: none !important;
  }
  @media screen {
    .notifier--inline > .matter {
      visibility: var(--matter, visible);
    }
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
    transform-origin: 0 0;
  }
  .face-in {
    opacity: 0;
    transition: translate calc(var(--hover-in) * var(--motion-move)) var(--curve-out);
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
  .faces :is(.face:global([data-moving]), .sheet-window:global([data-moving]) .face):focus-visible {
    outline-color: transparent;
    transition: none;
  }
  button.face:focus-visible {
    transition: outline-color var(--fade-in) var(--curve-out);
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
    border-radius: 50%;
    color: var(--tone-ink);
    background: color-mix(in oklab, var(--tone) 17%, transparent);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .glyph[data-tone='phase'] {
    --tone: var(--phase, var(--neutral-7));
    --tone-ink: color-mix(in oklab, var(--tone) 72%, var(--text-default));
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
    gap: var(--nf-gap);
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
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-4) 0.375rem;
    min-width: 0;
    height: 1cap;
    overflow: clip;
    overflow-clip-margin: 0.3em;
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
    flex: 1 1 7rem;
    max-width: max-content;
    min-width: 0;
    color: var(--text-muted);
  }
  .head-title:has(~ .head-sub--phase) {
    flex: 1 1 6rem;
    max-width: max-content;
    min-width: 0;
  }
  .head-sub--phase {
    flex: 0 0 auto;
    max-width: min(9rem, calc(100% - 0.375rem));
  }
  .tight .head-clock {
    display: none;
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

  .sheet-window {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--card-w);
    transform-origin: 0 0;
  }
  .sheet-window:global([data-moving]) {
    overflow: clip;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .sheet {
    width: var(--card-w);
    max-height: var(--sheet-max, none);
    overscroll-behavior: contain;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .sheet--scrolls {
    overflow: hidden auto;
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
    padding: var(--space-3);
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
    gap: var(--nf-gap);
    padding: var(--space-2);
    touch-action: pan-y;
    border-radius: calc(var(--live-r) * var(--corner-scale));
    corner-shape: var(--corner);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .live:focus-within {
    background: var(--nf-wash);
  }
  .live:global([data-loft]) {
    --loft-fill: var(--nf-fill);
    transition: none;
    box-shadow: var(--shadow-floating);
  }
  @media (hover: hover) and (pointer: fine) {
    .live:hover {
      background: var(--nf-wash);
    }
  }
  .live-top {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--nf-gap);
    min-height: 1.5rem;
  }
  .who {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-4) 0.375rem;
    min-width: 0;
    height: 1cap;
    overflow: clip;
    overflow-clip-margin: 0.3em;
  }
  .live-title {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 9rem;
    font-weight: var(--weight-medium);
  }
  .context {
    flex: 1 1 4rem;
    max-width: max-content;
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
  .live:focus-within .acts {
    opacity: 1;
  }
  @media (hover: hover) and (pointer: fine) {
    .live:hover .acts {
      opacity: 1;
    }
  }
  .state,
  .live-clock {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .live:focus-within :is(.state, .live-clock) {
    opacity: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .live:hover :is(.state, .live-clock) {
      opacity: 0;
    }
  }
  .act {
    --lift-shadow: none;
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    --motion-also:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .act:hover {
      background: var(--nf-wash-strong);
      color: var(--text-default);
    }
  }
  .act:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .phases {
    margin-inline-start: calc(1.5rem + var(--nf-gap));
  }
  .message {
    margin: 0 0 0 calc(1.5rem + var(--nf-gap));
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
    padding-block-end: var(--space-1);
  }
  .caption {
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }
  .notes {
    gap: var(--nf-gap);
  }
  .note {
    display: flex;
    align-items: center;
    gap: var(--nf-gap);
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

  @media not ((hover: hover) and (pointer: fine)) {
    .acts {
      position: static;
      translate: none;
      opacity: 1;
    }
    .live:is(:focus-within) :is(.state, .live-clock) {
      opacity: 1;
    }
    @media (hover: hover) and (pointer: fine) {
      .live:is(:hover) :is(.state, .live-clock) {
        opacity: 1;
      }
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
  @media (max-width: 30rem) {
    .notifier {
      --nf-gap: var(--gap-related);
    }
    .sheet-in {
      padding: var(--space-2);
    }
  }
</style>
