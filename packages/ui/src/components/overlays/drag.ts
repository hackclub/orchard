import { drive } from '../../motion/spring';
import { motionLevel, springTiming } from './motion.svelte';

export const THROW_SPEED = 500;
export const THROW_SHARE = 0.4;
export const DRAG_START = 10;
export const DRAG_RESIST = 0.55;
export const DRAG_FADE = 110;
const PAUSE = 50;

export function dragCloses(travel: number, size: number, speed: number) {
  if (speed >= THROW_SPEED) return true;
  if (speed <= -THROW_SPEED) return false;
  return size > 0 && travel / size >= THROW_SHARE;
}

export function dragTravel(moved: number, start = DRAG_START) {
  if (Math.abs(moved) <= start) return 0;
  return moved - Math.sign(moved) * start;
}

export function dragOffset(from: number, travel: number, resist = DRAG_RESIST) {
  const at = from + travel;
  return at < 0 ? at * resist : at;
}

function stopSlide(panel: HTMLElement) {
  const before = panel.getBoundingClientRect().top;
  for (const each of panel.getAnimations()) {
    if (each instanceof CSSTransition && each.transitionProperty === 'translate') each.cancel();
  }
  return before - panel.getBoundingClientRect().top;
}

export function dragToClose(opts: {
  panel: () => HTMLElement | null;
  enabled: () => boolean;
  close: () => void;
  start?: number;
  resist?: number;
}) {
  const start = opts.start ?? DRAG_START;
  const resist = opts.resist ?? DRAG_RESIST;
  let held: HTMLElement | null = null;
  let thrown = false;

  const clear = (panel: HTMLElement) => {
    panel.style.removeProperty('transform');
    delete panel.dataset.dragged;
  };

  const spring = drive({ y: 0 }, (values, moving) => {
    if (!held) return;
    if (!moving && !thrown && values.y === 0) {
      clear(held);
      return;
    }
    held.style.transform = `translateY(${values.y}px)`;
  });

  const fadeBack = (panel: HTMLElement, from: number) => {
    const there = `translateY(${from}px)`;
    spring.stop();
    spring.jump({ y: 0 });
    clear(panel);
    panel.animate(
      [
        { opacity: 1, transform: there },
        { opacity: 0, transform: there, offset: 0.5 },
        { opacity: 0, transform: 'none', offset: 0.5 },
        { opacity: 1, transform: 'none' }
      ],
      { duration: DRAG_FADE, easing: 'linear' }
    );
  };

  const attach = (handle: HTMLElement) => {
    held = null;
    thrown = false;
    spring.stop();
    spring.jump({ y: 0 });
    let grab = 0;
    let from = 0;
    let last = 0;
    let lastAt = 0;
    let speed = 0;
    let active = -1;

    const down = (event: PointerEvent) => {
      const panel = opts.panel();
      if (!panel || !opts.enabled() || event.button !== 0 || active !== -1) return;
      if ((event.target as Element).closest('button, a, input, select, textarea')) return;
      active = event.pointerId;
      held = panel;
      thrown = false;
      spring.stop();
      const sliding = stopSlide(panel);
      from = spring.values.y + sliding;
      spring.jump({ y: from });
      if (from !== 0) panel.dataset.dragged = '';
      grab = last = event.clientY;
      lastAt = event.timeStamp;
      speed = 0;
      handle.setPointerCapture(active);
    };

    const move = (event: PointerEvent) => {
      const panel = opts.panel();
      if (event.pointerId !== active || !panel) return;
      const dt = event.timeStamp - lastAt;
      if (dt > 0) speed = ((event.clientY - last) / dt) * 1000;
      last = event.clientY;
      lastAt = event.timeStamp;
      const travel = dragTravel(last - grab, start);
      if (travel === 0 && from === 0 && !panel.dataset.dragged) return;
      if (panel.dataset.dragged === undefined) window.getSelection()?.removeAllRanges();
      panel.dataset.dragged = '';
      spring.jump({ y: dragOffset(from, travel, resist) });
    };

    const back = (panel: HTMLElement, velocity: number) => {
      const at = spring.values.y;
      if (at === 0) {
        clear(panel);
        return;
      }
      if (motionLevel() !== 'full') {
        fadeBack(panel, at);
        return;
      }
      spring.kick({ y: velocity });
      spring.to({ y: 0 }, 'sheet', Math.abs(at));
    };

    const up = (event: PointerEvent) => {
      const panel = opts.panel();
      if (event.pointerId !== active) return;
      active = -1;
      if (!panel) return;
      const at = spring.values.y;
      const velocity = event.timeStamp - lastAt > PAUSE ? 0 : speed;
      const size = panel.offsetHeight;
      if (!dragCloses(Math.max(0, at), size, velocity)) {
        back(panel, velocity);
        return;
      }
      thrown = true;
      panel.dataset.dragged = '';
      if (motionLevel() !== 'full') {
        opts.close();
        return;
      }
      panel.animate([{}, {}], springTiming('sheet', { exit: true, distance: size - at }));
      opts.close();
      spring.kick({ y: velocity });
      spring.to({ y: size }, 'sheet', Math.abs(size - at));
    };

    const cancel = (event: PointerEvent) => {
      const panel = opts.panel();
      if (event.pointerId !== active) return;
      active = -1;
      if (panel) back(panel, 0);
    };

    handle.addEventListener('pointerdown', down);
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', cancel);
    return () => {
      spring.stop();
      handle.removeEventListener('pointerdown', down);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', cancel);
    };
  };

  const reopen = () => {
    const panel = held;
    if (!panel || !thrown) return;
    thrown = false;
    const at = spring.values.y;
    if (motionLevel() !== 'full' || at === 0) {
      spring.stop();
      spring.jump({ y: 0 });
      clear(panel);
      return;
    }
    spring.to({ y: 0 }, 'sheet', Math.abs(at));
  };

  return { attach, reopen };
}
