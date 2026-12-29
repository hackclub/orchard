import { untrack } from 'svelte';
import { motionLevel } from '../motion';
import { EASE, FADE, tempo } from '../tokens/springs';
import { fitTransform, type Box, type Point } from './geometry';
import { drive } from './spring';

export type IndicatorOptions = { stretch?: number; stick?: boolean };

const STRETCH_SPEED = 600;
const STRETCH_CAP = 0.4;
const SAME_PLACE = 1;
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

function boxIn(track: HTMLElement, target: HTMLElement): Box {
  let left = 0;
  let top = 0;
  let at: HTMLElement | null = target;
  while (at && at !== track && track.contains(at)) {
    left += at.offsetLeft;
    top += at.offsetTop;
    at = at.offsetParent as HTMLElement | null;
  }
  return { left, top, width: target.offsetWidth, height: target.offsetHeight };
}

export function indicator(
  active: () => HTMLElement | null | undefined,
  { stretch = 0.12, stick = false }: IndicatorOptions = {}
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

    function place(glides: boolean, slack = 0) {
      const el = active();
      if (!el?.offsetWidth) {
        delete mark.dataset.on;
        motion.stop();
        placed = false;
        return;
      }
      const next = boxIn(track!, el);
      if (stick) {
        const { x, y, moving } = rideOf(el);
        next.left += x;
        next.top += y;
        if (moving) ride();
      }
      const changed = SIDES.some((side) => Math.abs(next[side] - target[side]) > slack);
      if (placed && !changed) return;
      const { left, top } = motion.values;
      target = next;
      mark.dataset.on = '';
      mark.style.width = `${next.width}px`;
      mark.style.height = `${next.height}px`;
      const level = motionLevel();
      if (placed && glides && level === 'full') {
        motion.to(next, 'glide', Math.hypot(next.left - left, next.top - top));
        mark.style.transform = fitTransform(motion.values, next);
        return;
      }
      motion.stop();
      motion.jump(next);
      if (placed && glides && level === 'reduced')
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

    const sizes = new ResizeObserver((entries) => {
      if (stick) return place(motion.moving());
      place(!windowChanged && entries.every((entry) => entry.target !== track), SAME_PLACE);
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

    $effect(() => {
      const el = active();
      untrack(() => place(true));
      if (!el || stick) return;
      sizes.observe(el, { box: 'border-box' });
      return () => sizes.unobserve(el);
    });

    return () => {
      removeEventListener('resize', onwindow);
      cancelAnimationFrame(clear);
      cancelAnimationFrame(riding);
      content.disconnect();
      sizes.disconnect();
      motion.stop();
      delete mark.dataset.indicator;
      delete mark.dataset.on;
    };
  };
}
