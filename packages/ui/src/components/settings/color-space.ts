import {
  clamp,
  gamutMap,
  hexToRgb,
  oklchToRgb,
  rgbToHex,
  rgbToOklch,
  type Rgb
} from '../../tokens/color';
import type { ColorFormat } from './types';

export type Hsva = { h: number; s: number; v: number; a: number };
export type Held = { format: ColorFormat; values: Record<string, number> };

export type Channel = {
  id: string;
  label: string;
  name: string;
  value: number;
  max: number;
  step: number;
  digits: number;
};

const clamp01 = (n: number) => clamp(n, 0, 1);
const turn = (h: number) => ((h % 360) + 360) % 360;

export function hsvToRgb({ h, s, v }: Pick<Hsva, 'h' | 's' | 'v'>): Rgb {
  const at = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: at(5), g: at(3), b: at(1) };
}

export function rgbToHsv({ r, g, b }: Rgb): Pick<Hsva, 'h' | 's' | 'v'> {
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  let h = 0;
  if (d > 0) {
    if (v === r) h = (g - b) / d;
    else if (v === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: turn(h * 60), s: v === 0 ? 0 : d / v, v };
}

function keepHue(rgb: Rgb, a: number, from?: Hsva): Hsva {
  const next = { ...rgbToHsv(rgb), a };
  if (!from) return next;
  if (next.v === 0) return { ...next, h: from.h, s: from.s };
  if (next.s === 0) return { ...next, h: from.h };
  return next;
}

export function normalizeHex(raw: string, alpha = false): string | null {
  const hex = raw.trim().replace(/^#/, '').toLowerCase();
  if (!/^[0-9a-f]+$/.test(hex)) return null;
  const long = hex.length === 3 || hex.length === 4 ? hex.replace(/./g, '$&$&') : hex;
  if (long.length === 6) return `#${long}`;
  if (long.length !== 8 || !alpha) return null;
  return long.endsWith('ff') ? `#${long.slice(0, 6)}` : `#${long}`;
}

export function parseColor(raw: string, from?: Hsva): Hsva {
  const hex = normalizeHex(raw, true) ?? '#000000';
  const a = hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1;
  return keepHue(hexToRgb(hex), a, from);
}

export function formatColor(color: Hsva, alpha = false): string {
  const hex = rgbToHex(hsvToRgb(color));
  const a = Math.round(clamp01(color.a) * 255);
  return alpha && a < 255 ? `${hex}${a.toString(16).padStart(2, '0')}` : hex;
}

function hsl({ h, s, v }: Hsva) {
  const l = v * (1 - s / 2);
  const edge = Math.min(l, 1 - l);
  return { h, s: edge === 0 ? 0 : (v - l) / edge, l };
}

export function channelsOf(color: Hsva, format: ColorFormat, held?: Held | null): Channel[] {
  const found = measure(color, format);
  if (held?.format !== format) return found;
  return found.map((one) => ({ ...one, value: held.values[one.id] ?? one.value }));
}

function measure(color: Hsva, format: ColorFormat): Channel[] {
  const channel = (
    id: string,
    label: string,
    name: string,
    value: number,
    max: number,
    step = 1,
    digits = 0
  ): Channel => ({ id, label, name, value, max, step, digits });
  if (format === 'rgb') {
    const { r, g, b } = hsvToRgb(color);
    return [
      channel('r', 'R', 'Red', r * 255, 255),
      channel('g', 'G', 'Green', g * 255, 255),
      channel('b', 'B', 'Blue', b * 255, 255)
    ];
  }
  if (format === 'hsl') {
    const { h, s, l } = hsl(color);
    return [
      channel('h', 'H', 'Hue', h, 360),
      channel('s', 'S', 'Saturation', s * 100, 100),
      channel('l', 'L', 'Lightness', l * 100, 100)
    ];
  }
  const { l, c, h } = rgbToOklch(hsvToRgb(color));
  const grey = c < 0.0005;
  return [
    channel('l', 'L', 'Lightness', l * 100, 100),
    channel('c', 'C', 'Chroma', grey ? 0 : c, 0.4, 0.01, 3),
    channel('h', 'H', 'Hue', grey ? 0 : h, 360)
  ];
}

export function withChannel(
  color: Hsva,
  format: ColorFormat,
  id: string,
  value: number,
  held?: Held | null
): { color: Hsva; held: Held } {
  const values = Object.fromEntries(
    channelsOf(color, format, held).map((part) => [
      part.id,
      part.id === id ? clamp(value, 0, part.max) : part.value
    ])
  );
  return { color: mix(color, format, values), held: { format, values } };
}

function mix(color: Hsva, format: ColorFormat, parts: Record<string, number>): Hsva {
  if (format === 'rgb') {
    return keepHue({ r: parts.r / 255, g: parts.g / 255, b: parts.b / 255 }, color.a, color);
  }
  if (format === 'hsl') {
    const s = parts.s / 100;
    const l = parts.l / 100;
    const v = l + s * Math.min(l, 1 - l);
    return {
      h: turn(parts.h),
      s: v === 0 ? color.s : 2 * (1 - l / v),
      v,
      a: color.a
    };
  }
  const mapped = gamutMap({ l: parts.l / 100, c: parts.c, h: parts.h });
  return keepHue(oklchToRgb(mapped), color.a, color);
}

export function flatten(color: Hsva, ground: string): string {
  const over = hsvToRgb(color);
  const under = hexToRgb(ground);
  const a = clamp01(color.a);
  const at = (key: keyof Rgb) => over[key] * a + under[key] * (1 - a);
  return rgbToHex({ r: at('r'), g: at('g'), b: at('b') });
}

let probe: CanvasRenderingContext2D | null | undefined;

export function resolveColor(css: string, near: Element): string | null {
  const plain = normalizeHex(css);
  if (plain) return plain;
  const name = css.match(/^var\((--[\w-]+)\)$/)?.[1];
  const value = name ? getComputedStyle(near).getPropertyValue(name).trim() : css;
  if (!value || !CSS.supports('color', value)) return null;
  probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext(
    '2d',
    { willReadFrequently: true }
  );
  if (!probe) return null;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return rgbToHex({ r: r / 255, g: g / 255, b: b / 255 });
}
