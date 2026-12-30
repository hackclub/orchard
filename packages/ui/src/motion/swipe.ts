import { tempo, type SpringName } from '../tokens/springs';
import { motionLevel } from '../motion';
import { project, rubberBand } from './momentum';
import { isLofted, loft, unloft } from './loft';
import { drive } from './spring';

export type SwipeSide = 'left' | 'right' | 'up' | 'down';

export type Swipe = { x: number; y: number };

export type SwipeOptions = {
  sides: () => readonly SwipeSide[];
  ondismiss: (side: SwipeSide) => void;
  enabled?: () => boolean;
  moves?: () => HTMLElement | null | undefined;
  share?: number;
  back?: SpringName;
};

export const SWIPE = {
  start: 6,
  share: 0.3,
  reach: 300,
  give: 48,
  pause: 60,
  clear: 24,
  wait: 700
} as const;

const AXIS: Record<SwipeSide, { axis: 'x' | 'y'; sign: 1 | -1 }> = {
  left: { axis: 'x', sign: -1 },
  right: { axis: 'x', sign: 1 },
  up: { axis: 'y', sign: -1 },
  down: { axis: 'y', sign: 1 }
};

export function swipeOffset(moved: number, axis: 'x' | 'y', sides: readonly SwipeSide[]) {
  const free = sides.some((side) => AXIS[side].axis === axis && AXIS[side].sign * moved > 0);
  return free ? moved : rubberBand(moved, SWIPE.give);
}

export function swipeSide(
  at: Swipe,
  velocity: Swipe,
  size: { width: number; height: number },
  sides: readonly SwipeSide[],
  share: number = SWIPE.share
): SwipeSide | null {
  let best: SwipeSide | null = null;
  let most = 1;
  for (const side of sides) {
    const { axis, sign } = AXIS[side];
    const travel = at[axis] * sign;
    if (travel <= 0 || velocity[axis] * sign < -50) continue;
    const reach = (travel + project(velocity[axis] * sign)) / share;
    const part =
      reach / Math.max(1, Math.min(SWIPE.reach, axis === 'x' ? size.width : size.height));
    if (part < most) continue;
    most = part;
    best = side;
  }
  return best;
}

const thrown = new WeakSet<Element>();

export const wasThrown = (el: Element) => thrown.has(el);

const PRESSES = 'button, a, input, select, textarea, [contenteditable]';

export function swipe(options: SwipeOptions) {
  return (el: HTMLElement) => {
    let active = -1;
    let axis: 'x' | 'y' | null = null;
    let start: Swipe = { x: 0, y: 0 };
    let base: Swipe = { x: 0, y: 0 };
    let last: Swipe & { at: number } = { x: 0, y: 0, at: 0 };
    let speed: Swipe = { x: 0, y: 0 };
    let swallow = false;
    let flown = false;
    let kept: ReturnType<typeof setTimeout> | undefined;

    const land = () => {
      delete el.dataset.swiping;
      if (!options.moves) unloft(el);
    };

    const mover = () => options.moves?.() ?? el;
    const motion = drive({ x: 0, y: 0 }, ({ x, y }, moving) => {
      const node = mover();
      const still = !moving && active === -1 && x === 0 && y === 0;
      node.style.translate = still ? '' : `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      if (still) land();
    });

    const back = (velocity: Swipe) => {
      const at = motion.values;
      if (motionLevel() !== 'full') {
        motion.jump({ x: 0, y: 0 });
        land();
        return;
      }
      if (at.x === 0 && at.y === 0) {
        land();
        return;
      }
      motion.kick(velocity);
      motion.to({ x: 0, y: 0 }, options.back ?? 'bounce');
    };

    const release = () => {
      const moved = axis;
      active = -1;
      axis = null;
      if (moved) back({ x: 0, y: 0 });
    };

    const down = (event: PointerEvent) => {
      if (active === event.pointerId) release();
      if (active !== -1 || flown || event.button !== 0 || options.enabled?.() === false) return;
      if ((event.target as Element).closest(PRESSES)) return;
      active = event.pointerId;
      axis = null;
      swallow = false;
      start = { x: event.clientX, y: event.clientY };
      last = { ...start, at: event.timeStamp };
      speed = { x: 0, y: 0 };
      base = { ...motion.values };
      if (motion.moving()) {
        motion.stop();
        motion.jump(base);
        axis = Math.abs(base.x) >= Math.abs(base.y) ? 'x' : 'y';
      }
    };

    const move = (event: PointerEvent) => {
      if (event.pointerId !== active) return;
      if (!(event.buttons & 1)) return release();
      const by = { x: event.clientX - start.x, y: event.clientY - start.y };
      const sides = options.sides();
      if (!axis) {
        if (Math.max(Math.abs(by.x), Math.abs(by.y)) < SWIPE.start) return;
        const next = Math.abs(by.x) >= Math.abs(by.y) ? 'x' : 'y';
        if (!sides.some((side) => AXIS[side].axis === next)) {
          active = -1;
          return;
        }
        axis = next;
        start[axis] += Math.sign(by[axis]) * SWIPE.start;
        by[axis] -= Math.sign(by[axis]) * SWIPE.start;
      }
      if (!el.hasPointerCapture(active)) {
        el.setPointerCapture(active);
        window.getSelection()?.removeAllRanges();
      }
      if (!options.moves && !isLofted(el)) loft(el, true);
      el.dataset.swiping = '';
      swallow = true;
      const dt = event.timeStamp - last.at;
      if (dt > 0) {
        const now = {
          x: ((event.clientX - last.x) / dt) * 1000,
          y: ((event.clientY - last.y) / dt) * 1000
        };
        speed = { x: speed.x * 0.3 + now.x * 0.7, y: speed.y * 0.3 + now.y * 0.7 };
        last = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      }
      motion.jump({ [axis]: swipeOffset(base[axis] + by[axis], axis, sides) });
    };

    const away = (side: SwipeSide, velocity: Swipe) => {
      const lane = AXIS[side];
      const rect = mover().getBoundingClientRect();
      const room = {
        left: rect.right,
        right: innerWidth - rect.left,
        up: rect.bottom,
        down: innerHeight - rect.top
      }[side];
      thrown.add(el);
      flown = true;
      el.dataset.thrown = side;
      if (motionLevel() === 'full') {
        const at = motion.values;
        motion.kick({ [lane.axis]: velocity[lane.axis] });
        motion.to(
          { [lane.axis]: at[lane.axis] + lane.sign * (Math.max(0, room) + SWIPE.clear) },
          'glide'
        );
      }
      options.ondismiss(side);
      kept = setTimeout(() => {
        if (!el.isConnected || el.closest('[data-leaving], [data-exiting]')) return;
        thrown.delete(el);
        flown = false;
        delete el.dataset.thrown;
        back({ x: 0, y: 0 });
      }, SWIPE.wait * tempo());
    };

    const up = (event: PointerEvent) => {
      if (event.pointerId !== active) return;
      active = -1;
      if (!axis) return;
      const lane = axis;
      const fresh = event.timeStamp - last.at <= SWIPE.pause;
      const velocity = { x: 0, y: 0, [lane]: fresh ? speed[lane] : 0 };
      const size = { width: el.offsetWidth, height: el.offsetHeight };
      const side = swipeSide(motion.values, velocity, size, options.sides(), options.share);
      if (side && event.type === 'pointerup') away(side, velocity);
      else back(velocity);
    };

    const click = (event: MouseEvent) => {
      if (!swallow) return;
      swallow = false;
      event.preventDefault();
      event.stopPropagation();
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      clearTimeout(kept);
      motion.stop();
      unloft(el);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
    };
  };
}
