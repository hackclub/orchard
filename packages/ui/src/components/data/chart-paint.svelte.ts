export type PaintedLayer = {
  id: string;
  color: string;
  line: string;
  area: string;
  bars: string;
  lone: readonly (readonly [number, number])[];
  dots: readonly number[];
  solid: boolean;
  shown: number;
};

export type Painting = {
  width: number;
  height: number;
  layers: readonly PaintedLayer[];
  weight: number;
};

const RATIO = 2;

export function inkOf(probe: HTMLElement): (value: string) => string {
  const known = new Map<string, string>();
  return (value) => {
    let ink = known.get(value);
    if (ink === undefined) {
      probe.style.color = value;
      ink = getComputedStyle(probe).color;
      known.set(value, ink);
    }
    return ink;
  };
}

export function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = Math.min(RATIO, window.devicePixelRatio || 1);
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const pen = canvas.getContext('2d')!;
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, width, height);
  return pen;
}

const paths = new WeakMap<PaintedLayer, { line: Path2D; area: Path2D; bars: Path2D }>();

function pathsOf(layer: PaintedLayer) {
  let known = paths.get(layer);
  if (!known) {
    known = {
      line: new Path2D(layer.line),
      area: new Path2D(layer.area),
      bars: new Path2D(layer.bars)
    };
    paths.set(layer, known);
  }
  return known;
}

export function paintLayers(
  pen: CanvasRenderingContext2D,
  { layers, weight, height }: Painting,
  ink: (value: string) => string
) {
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  for (const layer of layers) {
    const alpha = layer.shown;
    if (!alpha) continue;
    const { line, area, bars } = pathsOf(layer);
    const color = ink(layer.color);
    pen.fillStyle = color;
    if (layer.line)
      pen.strokeStyle = ink(
        `color-mix(in oklab, ${layer.color} var(--line-strength), var(--text-default))`
      );
    if (layer.area && layer.solid) {
      pen.globalAlpha = alpha * 0.3;
      pen.fill(area);
    } else if (layer.area) {
      const fade = pen.createLinearGradient(0, 0, 0, height);
      fade.addColorStop(0, ink(`color-mix(in srgb, ${layer.color} 24%, transparent)`));
      fade.addColorStop(1, ink(`color-mix(in srgb, ${layer.color} 2%, transparent)`));
      pen.globalAlpha = alpha;
      pen.fillStyle = fade;
      pen.fill(area);
      pen.fillStyle = color;
    }
    pen.globalAlpha = alpha * 0.85;
    if (layer.bars) pen.fill(bars);
    pen.globalAlpha = alpha;
    if (layer.line) {
      pen.lineWidth = weight;
      pen.setLineDash([...layer.dots]);
      pen.stroke(line);
      pen.setLineDash([]);
    }
    for (const [x, y] of layer.lone) {
      pen.beginPath();
      pen.arc(x, y, 2, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.globalAlpha = 1;
}

let watchers = 0;
let looks = $state(0);
let stop: (() => void) | undefined;

function watchLook() {
  const changed = () => (looks += 1);
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style', 'data-theme']
  });
  const queries = ['(prefers-color-scheme: dark)', '(prefers-contrast: more)'].map((query) =>
    window.matchMedia(query)
  );
  for (const query of queries) query.addEventListener('change', changed);
  return () => {
    observer.disconnect();
    for (const query of queries) query.removeEventListener('change', changed);
  };
}

export function watchLooks() {
  $effect(() => {
    if (watchers === 0) stop = watchLook();
    watchers += 1;
    return () => {
      watchers -= 1;
      if (watchers === 0) stop?.();
    };
  });
}

export const lookNow = () => looks;
