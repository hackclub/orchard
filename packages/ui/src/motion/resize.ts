import { motionLevel, springTiming, type MotionLevel } from '../motion';

export type ResizeAxis = 'height' | 'width' | 'both';

export type ResizeOptions = { axis?: ResizeAxis };

export type Size = { width: number; height: number };

export function resizeFrames(from: Size, to: Size, axis: ResizeAxis, level: MotionLevel) {
  if (level !== 'full') return null;
  const wide = axis !== 'height' && Math.abs(from.width - to.width) >= 0.5;
  const tall = axis !== 'width' && Math.abs(from.height - to.height) >= 0.5;
  if (!wide && !tall) return null;
  const frame = (size: Size) => ({
    ...(wide ? { width: `${size.width}px` } : {}),
    ...(tall ? { height: `${size.height}px` } : {})
  });
  return {
    keyframes: [frame(from), frame(to)],
    distance: Math.max(
      wide ? Math.abs(from.width - to.width) : 0,
      tall ? Math.abs(from.height - to.height) : 0
    )
  };
}

export function resize(options: ResizeOptions = {}) {
  return (el: HTMLElement) => {
    const axis = options.axis ?? 'height';
    let running: Animation | undefined;
    let windowChanged = false;
    let clear = 0;

    const read = (): Size | null => {
      const style = getComputedStyle(el);
      const width = parseFloat(style.width);
      const height = parseFloat(style.height);
      return Number.isFinite(width) && Number.isFinite(height) ? { width, height } : null;
    };
    const natural = () => {
      const effect = running?.effect;
      if (!(effect instanceof KeyframeEffect)) return read();
      effect.target = null;
      const size = read();
      effect.target = el;
      return size;
    };

    let last = read();

    const check = () => {
      const shown = read();
      const next = natural();
      if (!next || !shown) return;
      if (
        last &&
        Math.abs(next.width - last.width) < 0.5 &&
        Math.abs(next.height - last.height) < 0.5
      )
        return;
      const from = running ? shown : (last ?? next);
      last = next;
      running?.cancel();
      running = undefined;
      delete el.dataset.resizing;
      if (windowChanged) return;
      const level = motionLevel();
      const frames = resizeFrames(from, next, axis, level);
      if (!frames) return;
      el.dataset.resizing = '';
      const mine = el.animate(
        frames.keyframes,
        springTiming('glide', { distance: frames.distance, level })
      );
      running = mine;
      mine.finished
        .then(() => {
          if (running !== mine) return;
          running = undefined;
          delete el.dataset.resizing;
        })
        .catch(() => {});
    };

    const sized = new ResizeObserver(check);
    const watch = () => {
      sized.disconnect();
      for (const child of el.children) sized.observe(child);
    };
    const changed = new MutationObserver((records) => {
      if (records.some((record) => record.type === 'childList' && record.target === el)) watch();
      check();
    });
    changed.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-leaving']
    });
    watch();

    const onresize = () => {
      windowChanged = true;
      cancelAnimationFrame(clear);
      clear = requestAnimationFrame(() => {
        clear = requestAnimationFrame(() => {
          windowChanged = false;
        });
      });
    };
    window.addEventListener('resize', onresize);

    return () => {
      sized.disconnect();
      changed.disconnect();
      window.removeEventListener('resize', onresize);
      cancelAnimationFrame(clear);
      running?.cancel();
      delete el.dataset.resizing;
    };
  };
}
