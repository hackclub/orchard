export const CORNER = {
  control: 28,
  panel: 14,
  sheet: 20,
  card: 12,
  data: 10,
  field: 10,
  row: 6,
  inset: 12,
  floor: 6,
  check: 5,
  shape: 'superellipse(1.8)',
  scale: 1.58
} as const;

export const TILE = { sm: 20, md: 28, lg: 44 } as const;
export const TILE_RATIO = 0.225;

export function cornerRadius(size: number, max: number = CORNER.control) {
  return Math.min(max, size / 2);
}

export function tileRadius(size: number) {
  return Math.round(size * TILE_RATIO);
}

export function switcherRadius(height: number) {
  return cornerRadius(height);
}

export function innerRadius(outer: number, inset: number, size: number) {
  const own = cornerRadius(size);
  if (size <= TILE.lg) return Math.min(own, Math.max(CORNER.floor, outer - inset));
  if (inset >= outer) return Math.min(own, outer);
  return Math.max(CORNER.floor, Math.min(own, outer - inset));
}

export function tileSize(px: number): keyof typeof TILE {
  if (px <= 24) return 'sm';
  return px <= 36 ? 'md' : 'lg';
}
