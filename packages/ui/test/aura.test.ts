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
