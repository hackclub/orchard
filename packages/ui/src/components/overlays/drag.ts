export const THROW_SPEED = 500;
export const THROW_SHARE = 0.4;
const PAUSE = 50;

export function dragCloses(travel: number, size: number, speed: number) {
  if (speed >= THROW_SPEED) return true;
  if (speed <= -THROW_SPEED) return false;
  return size > 0 && travel / size >= THROW_SHARE;
}

export function dragToClose(opts: {
  panel: () => HTMLElement | null;
  enabled: () => boolean;
  close: () => void;
}) {
  return (handle: HTMLElement) => {
    let start = 0;
    let last = 0;
    let lastAt = 0;
    let speed = 0;
    let active = -1;

    const release = (panel: HTMLElement) => {
      panel.style.removeProperty('transition');
      panel.style.removeProperty('translate');
    };

    const down = (event: PointerEvent) => {
      const panel = opts.panel();
      if (!panel || !opts.enabled() || event.button !== 0 || active !== -1) return;
      if ((event.target as Element).closest('button, a, input, select, textarea')) return;
      active = event.pointerId;
      start = last = event.clientY;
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
      const travel = Math.max(0, last - start);
      panel.style.transition = 'none';
      panel.style.translate = `0 ${travel}px`;
    };

    const up = (event: PointerEvent) => {
      const panel = opts.panel();
      if (event.pointerId !== active) return;
      active = -1;
      if (!panel) return;
      const travel = Math.max(0, last - start);
      const paused = event.timeStamp - lastAt > PAUSE;
      const closes = dragCloses(travel, panel.offsetHeight, paused ? 0 : speed);
      void panel.offsetHeight;
      release(panel);
      if (closes) opts.close();
    };

    const cancel = (event: PointerEvent) => {
      const panel = opts.panel();
      if (event.pointerId !== active) return;
      active = -1;
      if (!panel) return;
      void panel.offsetHeight;
      release(panel);
    };

    handle.addEventListener('pointerdown', down);
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', cancel);
    return () => {
      handle.removeEventListener('pointerdown', down);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', cancel);
    };
  };
}
