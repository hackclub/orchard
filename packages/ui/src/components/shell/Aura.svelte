<script lang="ts" module>
  const PALETTES = [
    ['red', 'amber', 'accent'],
    ['blue', 'green', 'blue'],
    ['green', 'blue', 'green'],
    ['amber', 'red', 'amber'],
    ['blue', 'accent', 'blue'],
    ['accent', 'amber', 'red']
  ] as const;

  export function auraColors(name: string): string[] {
    const h = [...name].reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 7);
    const [a, b, c] = PALETTES[h % PALETTES.length];
    return [`var(--${a}-6)`, `var(--${b}-5)`, `var(--${c}-7)`, `var(--${b}-6)`, `var(--${a}-4)`];
  }

  export function resolveColors(host: Element, list: string[]): string[] {
    const probe = document.createElement('span');
    host.appendChild(probe);
    const out = list.map((c) => {
      probe.style.color = c;
      return getComputedStyle(probe).color;
    });
    probe.remove();
    return out;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { FADE } from '../../tokens/springs';
  import { motionLevel } from '../overlays/motion.svelte';
  import { colorsImage, loadImage } from './aura';
  import { createAura, type AuraScene } from './aura-renderer';
  import type { AuraProps } from './types';

  let { src = undefined, name = 'orchard', class: className = '' }: AuraProps = $props();

  let host = $state<HTMLElement>();
  let canvas = $state<HTMLCanvasElement>();
  let scene = $state.raw<AuraScene | null>(null);
  let ready = $state(false);
  let seeded: string | null = null;
  const PATIENCE = 1500;

  function show(image: CanvasImageSource) {
    if (!scene) return;
    const level = motionLevel();
    const fade = level === 'off' ? 0 : level === 'reduced' ? FADE.in : FADE.long;
    scene.show(image, fade);
    ready = true;
  }

  function seed(seedName: string) {
    if (!host) return;
    const colors = resolveColors(host, auraColors(seedName));
    const key = colors.join();
    if (key === seeded) return;
    const image = colorsImage(colors);
    if (!image) return;
    seeded = key;
    show(image);
  }

  $effect(() => {
    if (!host || !canvas) return;
    const el = host;
    const made = createAura(canvas);
    if (!made) return;
    scene = made;

    let visible = false;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => made.play(visible && motionLevel() === 'full');
    let width = 0;
    let height = 0;
    const fit = () => {
      width = el.clientWidth;
      height = el.clientHeight;
      if (width && height) made.resize(width, height);
    };
    fit();

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width && el.clientHeight === height) return;
      clearTimeout(resizeTimer);
      if (width && height) resizeTimer = setTimeout(fit, 140);
      else fit();
    });
    ro.observe(el);
    const io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    io.observe(el);
    const page = new MutationObserver(() => {
      sync();
      if (seeded !== null) seed(untrack(() => name));
    });
    page.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style']
    });
    calm.addEventListener('change', sync);

    return () => {
      clearTimeout(resizeTimer);
      ro.disconnect();
      io.disconnect();
      page.disconnect();
      calm.removeEventListener('change', sync);
      made.destroy();
      scene = null;
    };
  });

  $effect(() => {
    if (!scene) return;
    const picture = src;
    const seedName = name;
    if (!picture) {
      untrack(() => seed(seedName));
      return;
    }
    let current = true;
    const late = setTimeout(() => {
      if (!untrack(() => ready)) seed(seedName);
    }, PATIENCE);
    loadImage(picture).then((image) => {
      clearTimeout(late);
      if (!current) return;
      if (!image) {
        seed(seedName);
        return;
      }
      seeded = null;
      show(image);
    });
    return () => {
      current = false;
      clearTimeout(late);
    };
  });
</script>

<div bind:this={host} class="aura {className}" class:aura--ready={ready} aria-hidden="true">
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .aura {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    background-color: var(--bg-active);
  }
  .aura::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: var(--aura-shade);
  }
  .aura::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: var(--bg-active);
    transition: opacity var(--fade-long) var(--curve-out);
  }
  .aura--ready::after {
    opacity: 0;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
</style>
