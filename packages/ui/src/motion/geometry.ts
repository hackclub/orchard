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
