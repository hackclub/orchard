import { untrack } from 'svelte';
import { cubicInOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, reveal, springProgress } from '../../motion';
import { EASE, FADE, tempo, type SpringName } from '../../tokens/springs';
import { springTiming } from '../overlays/motion.svelte';

const LAG = 50;
const RISE = 4;
const SHRINK = 0.98;

export function presence(
  node: HTMLElement,
  { enabled = true }: { enabled?: boolean } = {},
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (!enabled || level === 'off') return { duration: 0 };
  const space = reveal(node, undefined, options);
  const spaceAt = space.css!;
  if (level === 'reduced')
    return {
      duration: space.duration,
      easing: cubicInOut,
      css: (t, u) => `${spaceAt(t, u)}; opacity: ${t}`
    };
  const entering = options.direction !== 'out';
  const content = entering ? springProgress('pop') : springProgress('settle', { exit: true });
  const lag = LAG * tempo();
  const spaceLag = entering ? 0 : lag;
  const contentLag = entering ? lag : 0;
  const spaceTime = Number(space.duration);
  const total = Math.max(spaceTime + spaceLag, content.duration + contentLag);
  return {
    duration: total,
    css: (t) => {
      const ms = (entering ? t : 1 - t) * total;
      const along = Math.min(1, Math.max(0, (ms - spaceLag) / spaceTime));
      const spaceT = entering ? along : 1 - along;
      const arrived = content.at(ms - contentLag);
      const shown = Math.min(1, Math.max(0, entering ? arrived : 1 - arrived));
      const rise = entering ? (arrived - 1) * RISE : 0;
      const scale = SHRINK + (1 - SHRINK) * (entering ? arrived : 1 - arrived);
      return `${spaceAt(spaceT, 1 - spaceT)}; opacity: ${shown}; transform: translateY(${rise}px) scale(${scale})`;
    }
  };
}

export function echo(key: () => unknown) {
  return (el: HTMLElement) => {
    let last = untrack(key);
    let running: Animation | undefined;
    $effect(() => {
      const next = key();
      if (next === last) return;
      last = next;
      const level = motionLevel();
      if (level === 'off') return;
      running?.cancel();
      running = el.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: level === 'full' ? springProgress('cinematic').duration : FADE.long,
        easing: EASE.out
      });
    });
    return () => running?.cancel();
  };
}

const TILE_START = 0.2;
const TILE_LEAVE = 0.85;
const DRIFT = 0.35;
const WINDOW = 30;
const STRIDE = 25;

interface FoldOptions {
  open: SpringName;
  close: SpringName;
  origin?: () => Element | undefined;
}

export function fold(isOpen: () => boolean, options: FoldOptions) {
  return (body: HTMLElement) => {
    let shown = untrack(isOpen);
    let height: Animation | undefined;
    let tiles: Animation[] = [];

    const rest = () => {
      body.style.height = shown ? 'auto' : '0px';
      body.style.overflow = shown ? 'visible' : 'clip';
      body.inert = !shown;
    };
    rest();

    const away = (item: DOMRect, box: DOMRect, from: DOMRect) => {
      const x = Math.min(Math.max(from.left + from.width / 2, box.left), box.right);
      const y = Math.max(from.top + from.height / 2, box.top);
      return { x: x - item.left - item.width / 2, y: y - item.top - item.height / 2 };
    };

    const moveTiles = (opening: boolean, distance: number) => {
      const from = options.origin?.()?.getBoundingClientRect();
      const items = from ? [...body.querySelectorAll<HTMLElement>(':scope > * > *')] : [];
      const live = items.map((item) => {
        const { opacity, transform } = getComputedStyle(item);
        return { opacity, transform };
      });
      const interrupted = tiles.length > 0;
      for (const tile of tiles) tile.cancel();
      tiles = [];
      if (!from) return;
      const box = body.getBoundingClientRect();
      const rects = items.map((item) => item.getBoundingClientRect());
      const stride = Math.min(STRIDE, WINDOW / Math.max(1, items.length - 1)) * tempo();
      const moves = motionLevel() === 'full';
      items.forEach((item, i) => {
        const { x, y } = away(rects[i], box, from);
        const pose = (reach: number, scale: number) =>
          moves ? `translate(${x * reach}px, ${y * reach}px) scale(${scale})` : 'none';
        const start =
          interrupted || !opening ? live[i] : { opacity: '0', transform: pose(1, TILE_START) };
        const end = opening
          ? { opacity: '1', transform: 'none' }
          : { opacity: '0', transform: pose(DRIFT, TILE_LEAVE) };
        const timing = {
          ...springTiming(opening ? 'pop' : 'settle', { exit: !opening, distance }),
          delay: opening && moves && !interrupted ? i * stride : 0,
          fill: 'both' as const
        };
        tiles.push(item.animate([start, end], timing));
      });
      const batch = tiles;
      Promise.all(batch.map((tile) => tile.finished))
        .then(() => {
          if (batch !== tiles) return;
          for (const tile of batch) tile.cancel();
          tiles = [];
        })
        .catch(() => {});
    };

    $effect(() => {
      const next = isOpen();
      if (next === shown) return;
      shown = next;
      const before = body.getBoundingClientRect().height;
      height?.cancel();
      body.style.height = 'auto';
      const full = body.getBoundingClientRect().height;
      const after = next ? full : 0;
      const distance = Math.abs(after - before);
      if (motionLevel() === 'off') {
        rest();
        return;
      }
      moveTiles(next, distance);
      rest();
      body.style.overflow = 'clip';
      const current = body.animate(
        [
          { height: `${before}px`, opacity: before / full || 0 },
          { height: `${after}px`, opacity: next ? 1 : 0 }
        ],
        springTiming(next ? options.open : options.close, { exit: !next, distance })
      );
      height = current;
      current.onfinish = () => {
        if (height !== current) return;
        height = undefined;
        rest();
      };
    });

    return () => {
      height?.cancel();
      for (const tile of tiles) tile.cancel();
    };
  };
}
