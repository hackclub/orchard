const drawn = (box: string, d: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${box}' preserveAspectRatio='none'><path d='${d}'/></svg>`)}") 0 0 / 100% 100% no-repeat`;

const BARS = [18, 26, 14, 30, 22, 34, 20, 28, 24, 36, 26, 32];
const CELLS = Array.from({ length: 96 }, (_, i) => ({
  x: (i % 24) * 6,
  y: Math.floor(i / 24) * 10
}));

export const CHART_MASKS = {
  area: drawn('100 40', 'M0 28C10 28 12 18 22 18S34 27 44 25 58 10 68 12 82 24 100 16V40H0Z'),
  bars: drawn('120 40', BARS.map((tall, i) => `M${i * 10 + 1} 40V${40 - tall}h8V40Z`).join('')),
  grid: drawn('144 40', CELLS.map(({ x, y }) => `M${x + 0.4} ${y + 0.6}h5.2v8.8h-5.2Z`).join(''))
};

export type ChartMask = keyof typeof CHART_MASKS;
