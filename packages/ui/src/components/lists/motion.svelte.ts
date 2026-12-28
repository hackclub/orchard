import { untrack } from 'svelte';
import { cubicInOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, reveal, springProgress } from '../../motion';
import { EASE, FADE, tempo, type SpringName } from '../../tokens/springs';
import { flowIn, flowOut, flowing } from '../content/flow';
import { typing } from '../content/typing';
import { springTiming } from '../overlays/motion.svelte';

const LAG = 50;
const RISE = 4;
const SHRINK = 0.96;
const PRESENT = { opacity: 1, scale: 1 };
const ABSENT = { opacity: 0, scale: SHRINK };

const mix = (from: number, to: number, at: number) => from + (to - from) * at;

function between(closed: string, open: string) {
  const NUMBER = /-?\d+(?:\.\d+)?(?:e-?\d+)?(?=px)/g;
  const to = [...open.matchAll(NUMBER)].map(([value]) => Number(value));
  return (at: number) => {
    let index = 0;
    return closed.replace(NUMBER, (value) => `${mix(Number(value), to[index++], at)}`);
  };
}

function moving(node: HTMLElement): KeyframeEffect[] {
  return node
    .getAnimations()
    .map(({ effect }) => effect)
    .filter(
      (effect): effect is KeyframeEffect =>
        effect instanceof KeyframeEffect && effect.target === node && !effect.pseudoElement
    )
    .filter((effect) =>
      effect.getKeyframes().some((frame) => 'height' in frame || 'opacity' in frame)
    );
}

export function midway(node: HTMLElement): boolean {
  return moving(node).length > 0;
}

function poseOf(node: HTMLElement) {
  const { height, opacity, transform } = getComputedStyle(node);
  return {
    height: parseFloat(height) || 0,
    opacity: Number(opacity),
    scale: transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a
  };
}

function atRest<T>(node: HTMLElement, read: () => T): T {
  const effects = moving(node);
  for (const effect of effects) effect.target = null;
  const result = read();
  for (const effect of effects) effect.target = node;
  return result;
}

export function presence(
  node: HTMLElement,
  { enabled = true }: { enabled?: boolean } = {},
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  const level = motionLevel();
  if (!enabled || level === 'off' || typing()) return { duration: 0 };
  const entering = options.direction !== 'out';
  const turned = midway(node);
  const now = poseOf(node);
  const from = turned ? now : entering ? { height: 0, opacity: 0, scale: SHRINK } : now;
  if (level === 'reduced')
    return {
      duration: (entering ? FADE.in : FADE.out) * tempo(),
      easing: cubicInOut,
      css: (t) => `opacity: ${entering ? from.opacity + (1 - from.opacity) * t : from.opacity * t}`
    };
  const { space, full } = atRest(node, () => ({
    space: reveal(node, undefined, options),
    full: poseOf(node).height
  }));
  const start = full ? Math.min(1, from.height / full) : entering ? 0 : 1;
  const spaceAt = between(space.css!(0, 1), space.css!(1, 0));
  const room = entering
    ? springProgress('glide', { distance: full * (1 - start) })
    : springProgress('settle', { exit: true, distance: full * start });
  const content = entering ? springProgress('pop') : springProgress('settle', { exit: true });
  const lag = turned ? 0 : LAG * tempo();
  const spaceLag = entering ? 0 : lag;
  const contentLag = entering ? lag : 0;
  const total = Math.max(room.duration + spaceLag, content.duration + contentLag);
  return {
    duration: total,
    css: (t) => {
      const ms = (entering ? t : 1 - t) * total;
      const along = room.at(ms - spaceLag);
      const spaceT = Math.max(0, mix(start, entering ? 1 : 0, along));
      const arrived = content.at(ms - contentLag);
      const goal = entering ? PRESENT : ABSENT;
      const shown = Math.min(1, Math.max(0, mix(from.opacity, goal.opacity, arrived)));
      const rise = entering && !turned ? (arrived - 1) * RISE : 0;
      const scale = mix(from.scale, goal.scale, arrived);
      return `${spaceAt(spaceT)}; opacity: ${shown}; transform: translateY(${rise}px) scale(${scale})`;
    }
  };
}

export function rowIn(
  node: HTMLElement,
  { fold: folds = false }: { fold?: boolean } = {}
): TransitionConfig {
  if (flowing(node) || !folds) return flowIn(node);
  return presence(node, {}, { direction: 'in' });
}

export function rowOut(
  node: HTMLElement,
  { fold: folds = false }: { fold?: boolean } = {}
): TransitionConfig | (() => TransitionConfig) {
  if (flowing(node) || !folds) return flowOut(node);
  return presence(node, {}, { direction: 'out' });
}

const CURRENT = '[aria-current="true"] > [data-row-face]';

export function marker() {
  return (list: HTMLElement) => {
    let mark: HTMLElement | undefined;
    let face: HTMLElement | null = null;

    const place = () => {
      if (!face || !mark) return;
      let left = 0;
      let top = 0;
      for (
        let el: Element | null = face;
        el instanceof HTMLElement && el !== list;
        el = el.offsetParent
      ) {
        left += el.offsetLeft;
        top += el.offsetTop;
      }
      mark.style.width = `${face.offsetWidth}px`;
      mark.style.height = `${face.offsetHeight}px`;
      mark.style.transform = `translate(${left}px, ${top}px)`;
    };
    const follow = () => {
      const all = list.querySelectorAll<HTMLElement>(CURRENT);
      const found = all.length === 1 && all[0].closest('[data-marker]') === list ? all[0] : null;
      if (!found) {
        face = null;
        if (mark) delete mark.dataset.on;
        delete list.dataset.marked;
        return;
      }
      if (!mark) {
        mark = document.createElement('span');
        mark.dataset.selection = '';
        mark.setAttribute('aria-hidden', 'true');
        list.prepend(mark);
      }
      const travels = 'on' in mark.dataset;
      const { borderRadius } = getComputedStyle(found);
      face = found;
      mark.style.borderRadius = borderRadius;
      if (!travels) mark.dataset.still = '';
      place();
      mark.dataset.on = '';
      list.dataset.marked = '';
      if (travels) return;
      void mark.offsetWidth;
      delete mark.dataset.still;
    };

    list.dataset.marker = '';
    follow();
    const changed = new MutationObserver((records) => {
      if (records.some(({ target }) => target !== mark)) follow();
    });
    changed.observe(list, { childList: true, subtree: true, attributeFilter: ['aria-current'] });
    const sizes = new ResizeObserver(place);
    sizes.observe(list);
    return () => {
      changed.disconnect();
      sizes.disconnect();
      mark?.remove();
      delete list.dataset.marked;
      delete list.dataset.marker;
    };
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
      if (motionLevel() === 'reduced') {
        for (const tile of tiles) tile.cancel();
        tiles = [];
        height = undefined;
        rest();
        if (next)
          body.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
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
