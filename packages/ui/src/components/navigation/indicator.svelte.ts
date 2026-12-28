import { untrack } from 'svelte';
import { SPRINGS, physics } from '../../tokens/springs';
import { motionLevel } from '../../motion';

export type IndicatorOptions = { axis?: 'x' | 'y'; stretch?: number };

const STRETCH_VELOCITY = 600;
const STRETCH_CAP = 0.4;
const REST_DISTANCE = 0.05;
const REST_VELOCITY = 2;
const MAX_STEP = 1 / 30;
const SUBSTEPS = 4;

function offsetIn(track: HTMLElement, target: HTMLElement) {
  let x = 0;
  let y = 0;
  let at: HTMLElement | null = target;
  while (at && at !== track && track.contains(at)) {
    x += at.offsetLeft;
    y += at.offsetTop;
    at = at.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

type Ride = { source: Animation; copy: Animation };

function shiftOf(el: HTMLElement) {
  const [x = 0, y = 0] = getComputedStyle(el)
    .translate.split(' ')
    .map((v) => parseFloat(v) || 0);
  return { x, y };
}

function travelOf(target: HTMLElement) {
  const row = target.closest<HTMLElement>('[data-reflow] > *');
  return row?.getAnimations().find(({ playState, effect }) => {
    if (playState !== 'running' || !(effect instanceof KeyframeEffect)) return false;
    return effect.target === row && effect.getKeyframes().some((frame) => 'translate' in frame);
  });
}

function copyOf(el: HTMLElement, source: Animation): Ride {
  const effect = source.effect as KeyframeEffect;
  const translate = effect.getKeyframes().map((frame) => String(frame.translate));
  const copy = el.animate({ translate }, effect.getTiming());
  const align = () => {
    if (copy.playState !== 'idle' && source.startTime !== null) copy.startTime = source.startTime;
  };
  if (source.pending) {
    copy.currentTime = source.currentTime;
    source.ready.then(align, () => {});
  } else align();
  return { source, copy };
}

export function indicator(
  getActive: () => HTMLElement | null | undefined,
  { axis = 'x', stretch = 0 }: IndicatorOptions = {}
) {
  return (el: HTMLElement) => {
    const track = el.parentElement;
    if (!track) return;
    const across = axis === 'x';
    let at = 0;
    let size = 0;
    let speed = 0;
    let growth = 0;
    let toAt = 0;
    let toSize = 0;
    let cross = 0;
    let placed = false;
    let frame = 0;
    let riding = 0;
    let carried: Ride | null = null;
    let last = 0;
    let watched = new Set<Element>();

    const paint = () => {
      const pull = 1 + Math.min(STRETCH_CAP, Math.abs(speed) / STRETCH_VELOCITY) * stretch;
      const start = at + size / 2 - toSize / 2;
      const long = toSize ? (size * pull) / toSize : 1;
      el.style.transform = across
        ? `translate(${start}px, ${cross}px) scale(${long}, ${1 / pull})`
        : `translate(${cross}px, ${start}px) scale(${1 / pull}, ${long})`;
    };

    const jump = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      at = toAt;
      size = toSize;
      speed = 0;
      growth = 0;
      paint();
    };

    const tick = (now: number) => {
      const spring = physics(SPRINGS.glide);
      const dt = Math.min(MAX_STEP, (now - last) / 1000) / SUBSTEPS;
      last = now;
      for (let i = 0; i < SUBSTEPS; i++) {
        speed += (-spring.stiffness * (at - toAt) - spring.damping * speed) * dt;
        at += speed * dt;
        growth += (-spring.stiffness * (size - toSize) - spring.damping * growth) * dt;
        size += growth * dt;
      }
      if (
        Math.abs(at - toAt) < REST_DISTANCE &&
        Math.abs(size - toSize) < REST_DISTANCE &&
        Math.abs(speed) < REST_VELOCITY &&
        Math.abs(growth) < REST_VELOCITY
      )
        return jump();
      paint();
      frame = requestAnimationFrame(tick);
    };

    const follow = () => put(frame !== 0);
    const sizes = new ResizeObserver(follow);
    const ride = () => {
      cancelAnimationFrame(riding);
      riding = requestAnimationFrame(follow);
    };
    const content = new MutationObserver(() => {
      watch();
      follow();
      ride();
    });

    function watch() {
      const now = new Set<Element>(track!.children);
      now.delete(el);
      for (const child of watched) if (!now.has(child)) sizes.unobserve(child);
      for (const child of now) if (!watched.has(child)) sizes.observe(child);
      watched = now;
    }

    function carry(source: Animation | undefined) {
      if (source === carried?.source) return !!source;
      const was = shiftOf(el);
      carried?.copy.cancel();
      carried = source ? copyOf(el, source) : null;
      const now = shiftOf(el);
      at += across ? was.x - now.x : was.y - now.y;
      return !!source;
    }

    function put(animated: boolean) {
      const target = getActive();
      if (!target || target.offsetWidth === 0) {
        el.style.opacity = '0';
        placed = false;
        return;
      }
      el.style.opacity = '1';
      el.style.width = `${target.offsetWidth}px`;
      el.style.height = `${target.offsetHeight}px`;
      const spot = offsetIn(track!, target);
      if (carry(travelOf(target))) ride();
      toAt = across ? spot.x : spot.y;
      toSize = across ? target.offsetWidth : target.offsetHeight;
      cross = across ? spot.y : spot.x;
      if (!placed || !animated || motionLevel() !== 'full') {
        placed = true;
        return jump();
      }
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    sizes.observe(track);
    content.observe(track, { childList: true, subtree: true });
    watch();

    $effect(() => {
      getActive();
      untrack(() => put(true));
    });

    return () => {
      sizes.disconnect();
      content.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(riding);
      carried?.copy.cancel();
    };
  };
}
