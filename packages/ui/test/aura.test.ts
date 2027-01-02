import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const requested: { src: string; crossOrigin: string }[] = [];

class FailingImage {
  crossOrigin = '';
  onerror = () => {};
  set src(value: string) {
    requested.push({ src: value, crossOrigin: this.crossOrigin });
    queueMicrotask(() => this.onerror());
  }
}

beforeEach(() => {
  vi.resetModules();
  requested.length = 0;
  vi.stubGlobal('window', { location: new URL('https://app.example.com/projects') });
  vi.stubGlobal('Image', FailingImage);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('pictures an aura reads', () => {
  it('warns once that a picture from another site needs configureImages', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { loadImage } = await import('../src/components/shell/aura');
    expect(await loadImage('https://cdn.example.net/a.png')).toBe(null);
    expect(await loadImage('https://cdn.example.net/b.png')).toBe(null);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).toContain('configureImages');
    expect(requested[0]).toEqual({
      src: 'https://cdn.example.net/a.png',
      crossOrigin: 'anonymous'
    });
  });

  it('stays quiet for a missing picture on its own site', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { loadImage } = await import('../src/components/shell/aura');
    expect(await loadImage('/missing.png')).toBe(null);
    expect(warn).not.toHaveBeenCalled();
  });

  it('sends only pictures from other sites through the proxy', async () => {
    const { configureImages, loadImage } = await import('../src/components/shell/aura');
    configureImages({ proxy: (url) => `/asset-proxy?u=${encodeURIComponent(url)}` });
    await loadImage('https://cdn.example.net/a.png');
    await loadImage('/own.png');
    expect(requested.map(({ src }) => src)).toEqual([
      '/asset-proxy?u=https%3A%2F%2Fcdn.example.net%2Fa.png',
      'https://app.example.com/own.png'
    ]);
  });
});

describe('the still an aura draws without WebGL2', () => {
  it('blurs a hard edge into small steps and leaves flat colour alone', async () => {
    const { soften } = await import('../src/components/shell/soften');
    const size = 32;
    const data = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let i = 0; i < size * size; i++) if (i % size < size / 2) data.fill(0, i * 4, i * 4 + 3);
    soften(data, size, 4, 1);
    const row = Array.from({ length: size }, (_, x) => data[(size * 16 + x) * 4]);
    const steps = row.slice(1).map((value, x) => value - row[x]);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps)).toBeLessThan(40);
    expect(row.at(-1)! - row[0]).toBeGreaterThan(200);

    const flat = new Uint8ClampedArray(size * size * 4).fill(120);
    soften(flat, size, 4, 1.27);
    expect(flat[0]).toBeGreaterThanOrEqual(119);
    expect(flat[0]).toBeLessThanOrEqual(121);
  });
});

describe('the colours an aura takes from a name', () => {
  it('picks the same five steps of the same three hues as the app', async () => {
    const { auraColors } = await import('../src/components/shell/Aura.svelte');
    expect(auraColors('orchard')).toEqual([
      'var(--red-6)',
      'var(--amber-5)',
      'var(--accent-7)',
      'var(--amber-6)',
      'var(--red-4)'
    ]);
    expect(auraColors('storefront')).toEqual([
      'var(--amber-6)',
      'var(--red-5)',
      'var(--amber-7)',
      'var(--red-6)',
      'var(--amber-4)'
    ]);
    expect(auraColors('North Pier')).toEqual([
      'var(--blue-6)',
      'var(--accent-5)',
      'var(--blue-7)',
      'var(--accent-6)',
      'var(--blue-4)'
    ]);
  });

  it('paints them as five soft spots on a 96px square', async () => {
    const stops: string[] = [];
    const spots: number[][] = [];
    const fills: string[] = [];
    const ctx = {
      set fillStyle(value: unknown) {
        if (typeof value === 'string') fills.push(value);
      },
      fillRect: () => {},
      createRadialGradient: (
        x: number,
        y: number,
        _: number,
        __: number,
        ___: number,
        r: number
      ) => {
        spots.push([x / 96, y / 96, r / 96]);
        return { addColorStop: (at: number, color: string) => stops.push(`${at} ${color}`) };
      }
    };
    const canvas = { width: 0, height: 0, getContext: () => ctx };
    vi.stubGlobal('document', { createElement: () => canvas });
    const { colorsImage } = await import('../src/components/shell/aura');
    expect(colorsImage(['a', 'b', 'c', 'd', 'e'])).toBe(canvas);
    expect([canvas.width, canvas.height]).toEqual([96, 96]);
    expect(fills).toEqual(['a']);
    expect(spots.map((spot) => spot.map((n) => Math.round(n * 100) / 100))).toEqual([
      [0.22, 0.2, 0.55],
      [0.82, 0.28, 0.5],
      [0.5, 0.86, 0.6],
      [0.12, 0.78, 0.45],
      [0.88, 0.82, 0.45]
    ]);
    expect(stops.filter((stop) => stop.startsWith('0 '))).toEqual([
      '0 b',
      '0 c',
      '0 d',
      '0 e',
      '0 a'
    ]);
    expect(colorsImage([])).toBe(null);
  });
});
