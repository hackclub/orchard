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
