import { motionLevel, type MotionLevel } from '../motion';
import { LIFT, LIFT_GROWTH, TILT, type LiftKind, type PressKind } from '../tokens/springs';
import { drive } from './spring';

export type LiftOptions = { specular?: boolean; tilt?: boolean };

const FINE = '(hover: hover) and (pointer: fine)';

export function liftScale(kind: LiftKind, width: number, height: number) {
  const longest = Math.max(width, height);
  if (!(longest > 0)) return LIFT[kind].scale;
  return Math.min(LIFT[kind].scale, 1 + (2 * LIFT_GROWTH) / longest);
}

export type Tilt = { rotateX: number; rotateY: number; shiftX: number; shiftY: number };

export function tiltPose(x: number, y: number, level: MotionLevel): Tilt {
  if (level !== 'full') return { rotateX: 0, rotateY: 0, shiftX: 0, shiftY: 0 };
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  return {
    rotateX: -cy * TILT.degrees,
    rotateY: cx * TILT.degrees,
    shiftX: -cx * TILT.shift,
    shiftY: -cy * TILT.shift
  };
}

export function tiltTransform(pose: Tilt) {
  if (!pose.rotateX && !pose.rotateY) return '';
  return `perspective(${TILT.perspective}px) rotateX(${pose.rotateX.toFixed(3)}deg) rotateY(${pose.rotateY.toFixed(3)}deg)`;
}

function follow(el: HTMLElement, options: LiftOptions) {
  const media = el.querySelector<HTMLElement>('[data-lift-media]');
  const frame = media ?? el;
  const picture = media?.querySelector<HTMLElement>('[data-lift-picture]') ?? null;
  const shine = options.specular ? document.createElement('span') : null;
  if (shine) {
    shine.dataset.liftShine = media ? 'media' : 'text';
    shine.setAttribute('aria-hidden', 'true');
    frame.append(shine);
  }
  let rect: DOMRect | null = null;
  let tilting = false;

  const motion = drive(
    { sx: 0, sy: 0, tx: 0, ty: 0 },
    (v) => {
      if (shine && rect) {
        shine.style.setProperty('--shine-x', `${(((v.sx + 1) / 2) * rect.width).toFixed(2)}px`);
        shine.style.setProperty('--shine-y', `${(((v.sy + 1) / 2) * rect.height).toFixed(2)}px`);
      }
      if (!media) return;
      const pose = tiltPose(v.tx, v.ty, motionLevel());
      media.style.transform = tiltTransform(pose);
      if (picture) {
        picture.style.translate =
          pose.shiftX || pose.shiftY
            ? `${pose.shiftX.toFixed(2)}px ${pose.shiftY.toFixed(2)}px`
            : '';
      }
    },
    0.001
  );

  const at = (event: PointerEvent) => {
    const box = rect!;
    const within = (value: number) => Math.min(1, Math.max(-1, value));
    return {
      x: within(((event.clientX - box.left) / box.width) * 2 - 1),
      y: within(((event.clientY - box.top) / box.height) * 2 - 1)
    };
  };
  const allowed = (event: PointerEvent) =>
    event.pointerType !== 'touch' && matchMedia(FINE).matches && motionLevel() === 'full';

  const off = () => el.matches(':disabled, [aria-disabled="true"]');
  const rest = () => {
    if (shine) delete shine.dataset.on;
    tilting = false;
    motion.to({ tx: 0, ty: 0 }, 'lift');
  };

  const enter = (event: PointerEvent) => {
    if (off() || !allowed(event)) return;
    rect = frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    tilting = !!options.tilt && !!media && rect.width >= TILT.minWidth;
    const { x, y } = at(event);
    motion.jump({ sx: x, sy: y });
    if (shine) shine.dataset.on = '';
    if (tilting) motion.to({ tx: x, ty: y }, 'track');
  };
  const move = (event: PointerEvent) => {
    if (off() || !rect || !allowed(event)) return;
    const now = frame.getBoundingClientRect();
    if (now.width && now.height) rect = now;
    const { x, y } = at(event);
    motion.to(tilting ? { sx: x, sy: y, tx: x, ty: y } : { sx: x, sy: y }, 'track');
  };
  const leave = () => {
    if (!rect) return;
    if (shine && !el.matches(':focus-visible')) delete shine.dataset.on;
    tilting = false;
    motion.to({ tx: 0, ty: 0 }, 'lift');
  };
  const focus = () => {
    if (off() || !shine || !el.matches(':focus-visible') || motionLevel() !== 'full') return;
    rect = frame.getBoundingClientRect();
    motion.jump({ sx: 0, sy: -1 });
    shine.dataset.on = '';
  };
  const blur = () => {
    if (shine && !el.matches(':hover')) delete shine.dataset.on;
  };

  const able = new MutationObserver(() => {
    if (off()) rest();
  });
  able.observe(el, { attributes: true, attributeFilter: ['disabled', 'aria-disabled'] });

  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerleave', leave);
  el.addEventListener('focus', focus);
  el.addEventListener('blur', blur);
  return () => {
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    el.removeEventListener('focus', focus);
    el.removeEventListener('blur', blur);
    able.disconnect();
    motion.stop();
    shine?.remove();
    if (media) media.style.transform = '';
    if (picture) picture.style.translate = '';
  };
}

export function lift(kind: LiftKind, options: LiftOptions = {}) {
  return (el: HTMLElement) => {
    el.dataset.lift = kind;
    const sized = new ResizeObserver(() => {
      el.style.setProperty('--lift-cap', String(liftScale(kind, el.offsetWidth, el.offsetHeight)));
    });
    sized.observe(el);
    const pointer =
      (options.specular || options.tilt) && (kind === 'tile' || kind === 'card')
        ? follow(el, options)
        : undefined;
    return () => {
      sized.disconnect();
      pointer?.();
      delete el.dataset.lift;
      el.style.removeProperty('--lift-cap');
    };
  };
}

export function press(kind: PressKind) {
  return (el: HTMLElement) => {
    el.dataset.press = kind;
    return () => {
      delete el.dataset.press;
    };
  };
}
