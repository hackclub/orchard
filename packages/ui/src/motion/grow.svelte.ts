import { untrack } from 'svelte';
import type { SpringName } from '../tokens/springs';
import { centre, onScreen, viewport, type Box, type Point, type Viewport } from './geometry';
import { watchKeys } from './keys';
import { carryOn, peek } from './momentum';

export type GrowKind = 'menu' | 'popover' | 'palette' | 'tooltip' | 'dialog' | 'sheet';

export type GrowEdge = 'top' | 'right' | 'bottom' | 'left';

export type GrowOptions = {
  open: () => boolean;
  trigger?: () => Element | null | undefined;
  kind?: GrowKind;
  edge?: () => GrowEdge | undefined;
  onclosed?: () => void;
};

export const GROW_SPRING: Record<GrowKind, SpringName> = {
  menu: 'snap',
  popover: 'bounce',
  palette: 'snap',
  tooltip: 'snap',
  dialog: 'expand',
  sheet: 'expand'
};

export function growSpring(kind: GrowKind, edge?: GrowEdge): SpringName {
  return edge ? 'sheet' : GROW_SPRING[kind];
}

const NEAREST: Record<GrowKind, boolean> = {
  menu: true,
  popover: false,
  palette: false,
  tooltip: true,
  dialog: false,
  sheet: false
};

export function growOrigin(
  panel: Box,
  trigger: Box | null | undefined,
  kind: GrowKind,
  screen?: Viewport
): Point {
  const own = { x: panel.width / 2, y: panel.height / 2 };
  if (!trigger || !(trigger.width > 0) || !(trigger.height > 0)) return own;
  if (screen && !NEAREST[kind] && !onScreen(trigger, screen)) return own;
  const from = centre(trigger);
  let x = from.x - panel.left;
  let y = from.y - panel.top;
  if (NEAREST[kind]) {
    x = Math.min(panel.width, Math.max(0, x));
    y = Math.min(panel.height, Math.max(0, y));
  }
  return { x, y };
}

function px(value: string): Point {
  const [x = 0, y = x] = value.split(' ').map((part) => parseFloat(part) || 0);
  return { x, y };
}

export function grownBox(el: HTMLElement): Box {
  const style = getComputedStyle(el);
  const [wide = 1, tall = wide] =
    style.scale === 'none' ? [] : style.scale.split(' ').map((part) => parseFloat(part) || 1);
  const moved = style.translate === 'none' ? { x: 0, y: 0 } : px(style.translate);
  const origin = px(style.transformOrigin);
  const box = el.getBoundingClientRect();
  return {
    left: box.left - moved.x - origin.x * (1 - wide),
    top: box.top - moved.y - origin.y * (1 - tall),
    width: box.width / wide,
    height: box.height / tall
  };
}

export function grow(options: GrowOptions) {
  return (el: HTMLElement) => {
    watchKeys();
    const kind = options.kind ?? 'popover';
    el.dataset.grow = kind;
    const side = untrack(() => options.edge?.());
    if (side) el.dataset.growEdge = side;
    let shown = false;
    let unseen = false;
    let run = 0;

    const OWN = /(?:^|;)\s*(?:--grow-side|--melt-[\w-]+|transform-origin):[^;]*/g;
    const given = () => `${el.className}|${el.style.cssText.replace(OWN, '')}`;
    let measured: { given: string; above: string; next: string } | undefined;
    let facing: string | undefined;

    const place = (again = false) => {
      if (el.dataset.growEdge) return;
      const now = given();
      if (!again || measured?.given !== now) {
        const panel = grownBox(el);
        if (!panel.width || !panel.height) return;
        const from = options.trigger?.();
        const origin = growOrigin(
          panel,
          from?.isConnected ? from.getBoundingClientRect() : null,
          kind,
          viewport()
        );
        measured = {
          given: now,
          above: origin.y > panel.height / 2 ? '1' : '-1',
          next: `${origin.x.toFixed(1)}px ${origin.y.toFixed(1)}px`
        };
      }
      const { above, next } = measured;
      const turned = facing !== above;
      facing = above;
      if (el.style.getPropertyValue('--grow-side') !== above)
        el.style.setProperty('--grow-side', above);
      if (el.style.transformOrigin !== next) el.style.transformOrigin = next;
      return turned;
    };

    const turn = () => {
      for (const animation of el.getAnimations()) {
        if ((animation as CSSTransition).transitionProperty !== 'translate') continue;
        const effect = animation.effect as KeyframeEffect;
        const [first, ...rest] = effect.getKeyframes();
        const { x, y } = px(String(first.translate));
        const side = Number(el.style.getPropertyValue('--grow-side'));
        if (Math.sign(y) === side) continue;
        effect.setKeyframes([
          { translate: `${x}px ${-y}px` },
          { translate: rest.at(-1)!.translate }
        ]);
      }
    };

    const moved = new MutationObserver(() => {
      if (!shown) return;
      if (place(true) && unseen) turn();
      moved.takeRecords();
    });
    moved.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });

    const settled = (mine: number) => {
      const animations = el.getAnimations();
      Promise.all(animations.map((animation) => animation.finished))
        .then(() => {
          if (mine === run && !shown) options.onclosed?.();
        })
        .catch(() => {
          if (mine === run && !shown) settled(mine);
        });
    };

    $effect(() => {
      const open = options.open();
      const edge = options.edge?.();
      untrack(() => {
        if (edge) el.dataset.growEdge = edge;
        else delete el.dataset.growEdge;
        if (open === shown) return;
        shown = open;
        run += 1;
        const speeds = peek(el);
        const spring = growSpring(kind, edge);
        if (open) {
          el.dataset.open = '';
          place();
          carryOn(el, speeds, spring);
          unseen = !speeds.size;
          requestAnimationFrame(() => requestAnimationFrame(() => (unseen = false)));
          return;
        }
        place();
        delete el.dataset.open;
        void el.offsetWidth;
        carryOn(el, speeds, spring, { exit: true });
        settled(run);
      });
    });

    return () => {
      moved.disconnect();
      delete el.dataset.grow;
      delete el.dataset.growEdge;
      delete el.dataset.open;
    };
  };
}
