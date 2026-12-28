import { DEV } from 'esm-env';

let proxy: ((url: string) => string) | null = null;
let warned = false;

export function configureImages(next: { proxy: (url: string) => string }) {
  proxy = next.proxy;
}

function foreign(url: URL) {
  return url.origin !== window.location.origin && url.protocol !== 'data:';
}

function readable(raw: string): string {
  try {
    const url = new URL(raw, window.location.href);
    return proxy && foreign(url) ? proxy(url.href) : url.href;
  } catch {
    return raw;
  }
}

function warnUnread(raw: string) {
  if (!DEV || warned || proxy) return;
  try {
    const url = new URL(raw, window.location.href);
    if (!foreign(url)) return;
    warned = true;
    console.warn(
      `@orchardlabs/ui can't read ${url.href} for its colours. Call configureImages({ proxy }) with an address on your own site, or serve the image with an Access-Control-Allow-Origin header.`
    );
  } catch {
    return;
  }
}

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      warnUnread(src);
      resolve(null);
    };
    img.src = readable(src);
  });
}

export function colorsImage(colors: string[]): HTMLCanvasElement | null {
  if (colors.length === 0) return null;
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, size, size);
  const spots = [
    [0.22, 0.2, 0.55],
    [0.82, 0.28, 0.5],
    [0.5, 0.86, 0.6],
    [0.12, 0.78, 0.45],
    [0.88, 0.82, 0.45]
  ];
  spots.forEach(([x, y, r], i) => {
    const g = ctx.createRadialGradient(x * size, y * size, 0, x * size, y * size, r * size);
    g.addColorStop(0, colors[(i + 1) % colors.length]);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
  return canvas;
}

const baked = new Map<string, Promise<string | null>>();
const BAKE_KEY = 'orchard:baked-blur:v1';
const BAKE_KEEP = 200;
const BAKE_WIDTH = 96;

function readBaked(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(BAKE_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

function keepBaked(url: string, data: string) {
  try {
    const all = readBaked();
    delete all[url];
    all[url] = data;
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - BAKE_KEEP))) delete all[k];
    localStorage.setItem(BAKE_KEY, JSON.stringify(all));
  } catch {}
}

export function bakedBlur(url: string): string | null {
  return readBaked()[url] ?? null;
}

export function bakeBlur(url: string): Promise<string | null> {
  let p = baked.get(url);
  if (p) return p;
  const stored = bakedBlur(url);
  if (stored) {
    p = Promise.resolve(stored);
    baked.set(url, p);
    return p;
  }
  p = loadImage(url).then((img) => {
    if (!img) return null;
    try {
      const w = BAKE_WIDTH;
      const h = Math.max(1, Math.round((img.naturalHeight / Math.max(img.naturalWidth, 1)) * w));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.filter = `blur(${Math.round((80 * w) / 640)}px) saturate(1.6)`;
      ctx.drawImage(img, 0, 0, w, h);
      const data = canvas.toDataURL('image/jpeg', 0.85);
      keepBaked(url, data);
      return data;
    } catch {
      return null;
    }
  });
  baked.set(url, p);
  return p;
}
