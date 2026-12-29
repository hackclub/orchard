export const CORNER = {
  ratio: 0.3,
  switcher: 0.45,
  card: 24,
  panel: 18,
  sheet: 28,
  inset: 12,
  floor: 4,
  shape: 'superellipse(2)',
  scale: 1.6
} as const;

export const TILE = { sm: 20, md: 28, lg: 44 } as const;

export function cornerRadius(size: number, max: number = CORNER.card) {
  return Math.min(max, Math.round(size * CORNER.ratio));
}

export function switcherRadius(height: number) {
  return Math.round(height * CORNER.switcher);
}

export function innerRadius(outer: number, inset: number, size: number) {
  const own = cornerRadius(size);
  if (inset >= outer) return Math.min(own, outer);
  return Math.max(inset <= 8 ? CORNER.floor : Math.min(own, 10), Math.min(own, outer - inset));
}

export function tileSize(px: number): keyof typeof TILE {
  if (px <= 24) return 'sm';
  return px <= 36 ? 'md' : 'lg';
}
