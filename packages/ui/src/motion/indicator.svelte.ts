import { untrack } from 'svelte';
import { motionLevel } from '../motion';
import { EASE, FADE, tempo } from '../tokens/springs';
import { fitTransform, layoutSize, localBox, type Box, type Point } from './geometry';
import { drive } from './spring';

export type IndicatorOptions = { stretch?: number; stick?: boolean; exact?: boolean };

const STRETCH_SPEED = 600;
const STRETCH_CAP = 0.4;
const SAME_PLACE = 1;
const SETTLED = 0.01;
const ROUNDING = 0.51;
const SIDES = ['left', 'top', 'width', 'height'] as const;

function rideOf(target: HTMLElement): Point & { moving: boolean } {
  const still = { x: 0, y: 0, moving: false };
  const row = target.closest<HTMLElement>('[data-reflow] > *');
  const moving = row?.getAnimations().some(({ playState, effect }) => {
    if (playState !== 'running' || !(effect instanceof KeyframeEffect)) return false;
    return effect.target === row && effect.getKeyframes().some((frame) => 'translate' in frame);
  });
  if (!row || !moving) return still;
  const [x = 0, y = 0] = getComputedStyle(row)
    .translate.split(' ')
    .map((value) => parseFloat(value) || 0);
  return { x, y, moving };
}

function movedBy(el: HTMLElement): Point {
  const { transform, translate } = getComputedStyle(el);
  const { e, f } = new DOMMatrix(transform === 'none' ? '' : transform);
  const [x = 0, y = 0] = translate.split(' ').map((value) => parseFloat(value) || 0);
  return { x: e + x, y: f + y };
}

function boxIn(track: HTMLElement, target: HTMLElement, exact: boolean): Box {
  const rough = { left: 0, top: 0 };
  let steps = 0;
  let at: HTMLElement | null = target;
  while (at && at !== track && track.contains(at)) {
    rough.left += at.offsetLeft;
    rough.top += at.offsetTop;
    steps++;
    at = at.offsetParent as HTMLElement | null;
  }
  if (!exact) return { ...rough, width: target.offsetWidth, height: target.offsetHeight };
  const { width, height } = layoutSize(target);
  const seen = localBox(
    track.getBoundingClientRect(),
    target.getBoundingClientRect(),
    layoutSize(track),
    { x: track.clientLeft - track.scrollLeft, y: track.clientTop - track.scrollTop }
  );
  let left = seen.left + (seen.width - width) / 2;
  let top = seen.top + (seen.height - height) / 2;
  for (let up: HTMLElement | null = target; up && up !== track; up = up.parentElement) {
    const { x, y } = movedBy(up);
    left -= x;
    top -= y;
  }
  const near = (at: number, rounded: number) =>
    Math.abs(at - rounded) <= ROUNDING * steps ? at : rounded;
  return { left: near(left, rough.left), top: near(top, rough.top), width, height };
}

export function indicator(
  active: () => HTMLElement | null | undefined,
  { stretch = 0.12, stick = false, exact = false }: IndicatorOptions = {}
) {
  return (mark: HTMLElement) => {
    const track = mark.parentElement;
    if (!track) return;
    let target: Box = { left: 0, top: 0, width: 0, height: 0 };
    let placed = false;
    let riding = 0;
    mark.dataset.indicator = '';
    mark.dataset.on = '';

    const motion = drive({ ...target }, (box) => {
      if (!target.width || !target.height) return;
      const speed = motion.velocities();
      const along = (value: number) =>
        1 + Math.min(STRETCH_CAP, Math.abs(value) / STRETCH_SPEED) * stretch;
      const width = (box.width * along(speed.left)) / along(speed.top);
      const height = (box.height * along(speed.top)) / along(speed.left);
      mark.style.transform = fitTransform(
        {
          left: box.left - (width - box.width) / 2,
          top: box.top - (height - box.height) / 2,
          width,
          height
        },
        target
      );
    });

    const ride = () => {
      cancelAnimationFrame(riding);
      riding = requestAnimationFrame(() => place(motion.moving()));
    };

    function place(glides: boolean) {
      const el = active();
      if (!el?.offsetWidth) {
        delete mark.dataset.on;
        motion.stop();
        placed = false;
        return;
      }
      const next = boxIn(track!, el, exact);
      if (stick) {
        const { x, y, moving } = rideOf(el);
        next.left += x;
        next.top += y;
        if (moving) ride();
      }
      const off = Math.max(...SIDES.map((side) => Math.abs(next[side] - target[side])));
      if (placed && off <= SETTLED) return;
      const travels = placed && glides && (off > SAME_PLACE || motion.moving());
      const { left, top } = motion.values;
      target = next;
      mark.dataset.on = '';
      mark.style.width = `${next.width}px`;
      mark.style.height = `${next.height}px`;
      const level = motionLevel();
      if (travels && level === 'full') {
        motion.to(next, 'glide', Math.hypot(next.left - left, next.top - top));
        mark.style.transform = fitTransform(motion.values, next);
        return;
      }
      motion.stop();
      motion.jump(next);
      if (travels && level === 'reduced')
        mark.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
      placed = true;
    }

    let windowChanged = false;
    let clear = 0;
    const onwindow = () => {
      windowChanged = true;
      cancelAnimationFrame(clear);
      clear = requestAnimationFrame(() => {
        clear = requestAnimationFrame(() => (windowChanged = false));
      });
    };
    addEventListener('resize', onwindow);
    const onfonts = () => place(false);
    document.fonts.addEventListener('loadingdone', onfonts);

    const sizes = new ResizeObserver((entries) => {
      if (stick) return place(motion.moving());
      place(!windowChanged && entries.every((entry) => entry.target !== track));
    });
    sizes.observe(track);
    let watched = new Set<Element>();
    const watch = () => {
      if (!stick) return;
      const now = new Set<Element>(track.children);
      now.delete(mark);
      for (const child of watched) if (!now.has(child)) sizes.unobserve(child);
      for (const child of now) if (!watched.has(child)) sizes.observe(child);
      watched = now;
    };
    watch();
    const content = new MutationObserver(() => {
      watch();
      place(!stick || motion.moving());
      if (stick) ride();
    });
    content.observe(track, { childList: true, subtree: true, characterData: true });
    const turns = stick ? ['introstart', 'outrostart'] : [];
    for (const turn of turns) track.addEventListener(turn, ride, true);

    $effect(() => {
      const el = active();
      untrack(() => place(true));
      if (!el || stick) return;
      sizes.observe(el, { box: 'border-box' });
      return () => sizes.unobserve(el);
    });

    return () => {
      removeEventListener('resize', onwindow);
      document.fonts.removeEventListener('loadingdone', onfonts);
      cancelAnimationFrame(clear);
      cancelAnimationFrame(riding);
      for (const turn of turns) track.removeEventListener(turn, ride, true);
      content.disconnect();
      sizes.disconnect();
      motion.stop();
      delete mark.dataset.indicator;
      delete mark.dataset.on;
    };
  };
}
