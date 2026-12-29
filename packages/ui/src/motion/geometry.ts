export type Box = { left: number; top: number; width: number; height: number };

export type Point = { x: number; y: number };

export type Viewport = { width: number; height: number };

export function centre(box: Box): Point {
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export function onScreen(box: Box, viewport: Viewport) {
  return (
    box.width > 0 &&
    box.height > 0 &&
    box.left < viewport.width &&
    box.top < viewport.height &&
    box.left + box.width > 0 &&
    box.top + box.height > 0
  );
}

export function unscale(box: Box, scale: number, origin: Point): Box {
  if (!(scale > 0) || scale === 1) return box;
  return {
    left: box.left - origin.x * (1 - scale),
    top: box.top - origin.y * (1 - scale),
    width: box.width / scale,
    height: box.height / scale
  };
}

export function viewport(): Viewport {
  return { width: window.innerWidth, height: window.innerHeight };
}

export function layoutSize(el: HTMLElement): Viewport {
  const style = getComputedStyle(el);
  const width = parseFloat(style.width);
  const height = parseFloat(style.height);
  if (!Number.isFinite(width) || !Number.isFinite(height))
    return { width: el.offsetWidth, height: el.offsetHeight };
  if (style.boxSizing === 'border-box') return { width, height };
  const px = (value: string) => parseFloat(value) || 0;
  return {
    width:
      width +
      px(style.paddingLeft) +
      px(style.paddingRight) +
      px(style.borderLeftWidth) +
      px(style.borderRightWidth),
    height:
      height +
      px(style.paddingTop) +
      px(style.paddingBottom) +
      px(style.borderTopWidth) +
      px(style.borderBottomWidth)
  };
}

export function localBox(outer: Box, inner: Box, layout: Viewport, inset: Point): Box {
  const sx = layout.width > 0 && outer.width > 0 ? outer.width / layout.width : 1;
  const sy = layout.height > 0 && outer.height > 0 ? outer.height / layout.height : 1;
  return {
    left: (inner.left - outer.left) / sx - inset.x,
    top: (inner.top - outer.top) / sy - inset.y,
    width: inner.width / sx,
    height: inner.height / sy
  };
}

export function inset(edge: number, limit: number, clear: (at: number) => boolean, step = 4) {
  if (clear(edge)) return edge;
  const way = Math.sign(limit - edge);
  if (!way) return edge;
  let at = edge;
  while ((limit - at) * way > 0 && !clear(at)) at += way * step;
  if ((limit - at) * way <= 0) return limit;
  while ((at - edge) * way > 0 && clear(at - way)) at -= way;
  return at;
}

export function fitTransform(shown: Box, target: Box) {
  const sx = target.width ? shown.width / target.width : 1;
  const sy = target.height ? shown.height / target.height : 1;
  return `translate(${shown.left.toFixed(2)}px, ${shown.top.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
}
