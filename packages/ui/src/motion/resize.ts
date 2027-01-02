import { motionLevel, type MotionLevel } from '../motion';
import { tempo } from '../tokens/springs';
import { flight, type Leg } from './flight';
import { momentum } from './momentum';
import { reflowPlan, rippleDelay, type Change, type ReflowCause } from './list';

export type ResizeAxis = 'height' | 'width' | 'both';

export type ResizeOptions = { axis?: ResizeAxis; change?: Change };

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

type Nodes = Iterable<object>;

const counted = (nodes: Nodes) =>
  [...nodes].some((node) => !('dataset' in node && 'morphOld' in Object(node.dataset)));

export function childCause(record: { addedNodes: Nodes; removedNodes: Nodes }) {
  return { added: counted(record.addedNodes), removed: counted(record.removedNodes) };
}

export function resizePlan(cause: ReflowCause, change?: Change): ReturnType<typeof reflowPlan> {
  const swapped = change === 'content' || (cause.added && cause.leaving);
  const layout = cause.added || cause.removed || cause.leaving;
  if (change !== 'layout' && (swapped || !layout)) return { spring: 'morph', delay: 0 };
  return reflowPlan(cause);
}

type Face = { status: string; loaded: Promise<unknown> };

const followed = new WeakSet<Face>();
const landings = new Set<() => void>();

export function facesLoaded(faces: Iterable<{ status: string }>) {
  let count = 0;
  for (const face of faces) if (face.status === 'loaded') count++;
  return count;
}

export function fontLanded(inked: number, faces: number, moving: boolean) {
  return faces !== inked && !moving;
}

export function followFaces(faces: Iterable<Face>) {
  for (const face of faces) {
    if (followed.has(face) || face.status === 'loaded' || face.status === 'error') continue;
    followed.add(face);
    face.loaded.then(
      () => {
        for (const tell of [...landings]) tell();
      },
      () => {}
    );
  }
}

export function onFaceLanded(tell: () => void) {
  landings.add(tell);
  return () => {
    landings.delete(tell);
  };
}

export function resize(options: ResizeOptions = {}) {
  return (el: HTMLElement) => {
    const axis = options.axis ?? 'height';
    let running: Animation | undefined;
    let windowChanged = false;
    let clear = 0;
    const cause = { added: false, removed: false, leaving: false };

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

    const fonts = document.fonts;
    const follow = () => {
      if (fonts) followFaces(fonts);
    };
    const loaded = () => (fonts ? facesLoaded(fonts) : 0);
    let inked = loaded();
    const landed = () => {
      inked = loaded();
      if (!running) last = natural() ?? last;
    };
    follow();
    const forget = onFaceLanded(landed);
    fonts?.addEventListener('loading', follow);
    fonts?.addEventListener('loadingdone', landed);

    const check = () => {
      follow();
      const faces = loaded();
      const swapped = fontLanded(inked, faces, !!running);
      inked = faces;
      const shown = read();
      const next = natural();
      const plan = resizePlan(cause, options.change);
      const leaves = cause.leaving;
      cause.added = cause.removed = cause.leaving = false;
      if (!next || !shown) return;
      if (
        last &&
        Math.abs(next.width - last.width) < 0.5 &&
        Math.abs(next.height - last.height) < 0.5
      )
        return;
      if (swapped) {
        last = next;
        return;
      }
      const from = running ? shown : (last ?? next);
      last = next;
      const speed = (side: 'width' | 'height') =>
        running ? (momentum(el, side)?.velocity[0] ?? 0) : 0;
      const speeds = { width: speed('width'), height: speed('height') };
      running?.cancel();
      running = undefined;
      delete el.dataset.resizing;
      delete el.dataset.spills;
      if (windowChanged) return;
      const level = motionLevel();
      const frames = resizeFrames(from, next, axis, level);
      if (!frames) return;
      el.dataset.resizing = getComputedStyle(el).display.includes('grid') ? 'grid' : '';
      if (leaves) el.dataset.spills = '';
      const legs: Record<string, Leg> = {};
      for (const side of ['width', 'height'] as const)
        if (side in frames.keyframes[0])
          legs[side] = { from: from[side], to: next[side], velocity: speeds[side] };
      const trip = flight(legs, plan.spring, { distance: frames.distance });
      const mine = el.animate(
        Object.fromEntries(
          Object.entries(trip.frames).map(([side, sizes]) => [
            side,
            sizes.map((size) => `${Math.max(0, size).toFixed(2)}px`)
          ])
        ),
        {
          duration: trip.duration,
          delay:
            speeds.width || speeds.height
              ? 0
              : (plan.delay + (leaves ? rippleDelay(el.children.length) : 0)) * tempo(),
          fill: 'backwards'
        }
      );
      running = mine;
      mine.finished
        .then(() => {
          if (running !== mine) return;
          running = undefined;
          delete el.dataset.resizing;
          delete el.dataset.spills;
        })
        .catch(() => {});
    };

    const sized = new ResizeObserver(check);
    const watch = () => {
      sized.disconnect();
      sized.observe(el);
      for (const child of el.children) sized.observe(child);
    };
    const changed = new MutationObserver((records) => {
      if (records.some((record) => record.type === 'childList' && record.target === el)) watch();
      for (const record of records) {
        if (record.type === 'childList') {
          const { added, removed } = childCause(record);
          cause.added ||= added;
          cause.removed ||= removed;
        }
        if (record.type !== 'attributes' || !(record.target instanceof HTMLElement)) continue;
        if ('leaving' in record.target.dataset) cause.leaving = true;
        else cause.added = true;
      }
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
      forget();
      fonts?.removeEventListener('loading', follow);
      fonts?.removeEventListener('loadingdone', landed);
      window.removeEventListener('resize', onresize);
      cancelAnimationFrame(clear);
      running?.cancel();
      delete el.dataset.resizing;
      delete el.dataset.spills;
    };
  };
}
