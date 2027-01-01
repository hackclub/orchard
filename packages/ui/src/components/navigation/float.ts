import type { Side } from '../../contracts';
import { growOrigin } from '../../motion/index';
import { nextIndex } from './keys';

export type Align = 'start' | 'center' | 'end';
export type FloatOptions = { side?: Side; align?: Align; gap?: number };

const EDGE = 8;
const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]';

const clamp = (value: number, max: number) => Math.max(EDGE, Math.min(value, max - EDGE));

const frameOf = (el: HTMLElement) => ({
  left: el.offsetLeft,
  top: el.offsetTop,
  width: el.offsetWidth,
  height: el.offsetHeight
});

export function place(
  el: HTMLElement,
  anchor: Element,
  { side = 'bottom', align = 'center', gap = 8 }: FloatOptions = {}
) {
  const box = anchor.getBoundingClientRect();
  const width = el.offsetWidth;
  const height = el.offsetHeight;
  const viewW = document.documentElement.clientWidth;
  const viewH = window.innerHeight;
  const room: Record<Side, number> = {
    top: box.top,
    bottom: viewH - box.bottom,
    left: box.left,
    right: viewW - box.right
  };
  const vertical = side === 'top' || side === 'bottom';
  const need = (vertical ? height : width) + gap + EDGE;
  const other = OPPOSITE[side];
  const on = room[side] >= need || room[side] >= room[other] ? side : other;
  const along = (start: number, size: number, own: number) =>
    align === 'start' ? start : align === 'end' ? start + size - own : start + size / 2 - own / 2;

  let left: number;
  let top: number;
  if (vertical) {
    left = along(box.left, box.width, width);
    top = on === 'bottom' ? box.bottom + gap : box.top - gap - height;
  } else {
    left = on === 'right' ? box.right + gap : box.left - gap - width;
    top = along(box.top, box.height, height);
  }
  el.style.left = `${Math.round(clamp(left, viewW - width))}px`;
  el.style.top = `${Math.round(clamp(top, viewH - height))}px`;
  el.dataset.side = on;
}

export function flyout(getAnchor: () => HTMLElement | null | undefined, options: FloatOptions) {
  return (el: HTMLElement) => {
    let stop: (() => void) | undefined;
    const controls = () =>
      [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((c) => c.getClientRects().length > 0);

    const follow = () => {
      const anchor = getAnchor();
      if (!anchor || anchor.getClientRects().length === 0) el.hidePopover();
      else {
        place(el, anchor, options);
        const { x, y } = growOrigin(frameOf(el), anchor.getBoundingClientRect(), 'menu');
        el.style.transformOrigin = `${x}px ${y}px`;
      }
    };

    const onToggle = (event: ToggleEvent) => {
      if (event.target !== el) return;
      stop?.();
      stop = undefined;
      if (event.newState !== 'open') return;
      follow();
      controls()[0]?.focus({ preventScroll: true });
      window.addEventListener('resize', follow);
      window.addEventListener('scroll', follow, true);
      stop = () => {
        window.removeEventListener('resize', follow);
        window.removeEventListener('scroll', follow, true);
      };
    };

    const onKeydown = (event: KeyboardEvent) => {
      if (!el.matches(':popover-open')) return;
      const list = controls();
      const current = list.indexOf(document.activeElement as HTMLElement);
      if (current < 0) return;
      const next = nextIndex(event.key, current, list.length, 'vertical');
      if (next === null) return;
      event.preventDefault();
      list[next].focus();
    };

    const onClick = (event: MouseEvent) => {
      if (!el.matches(':popover-open')) return;
      const control = (event.target as Element).closest('a[href], button');
      if (!control || control.hasAttribute('aria-haspopup')) return;
      if (control.hasAttribute('popovertarget') || control.hasAttribute('aria-expanded')) return;
      el.hidePopover();
    };

    const onFocusout = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (!next || el.contains(next) || getAnchor()?.contains(next)) return;
      if (el.querySelector('[aria-expanded="true"]')) return;
      if (el.matches(':popover-open')) el.hidePopover();
    };

    const onPress = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      el.togglePopover();
      if (el.matches(':popover-open')) follow();
    };
    const opener = getAnchor();

    opener?.addEventListener('click', onPress as EventListener);
    el.addEventListener('toggle', onToggle);
    el.addEventListener('keydown', onKeydown);
    el.addEventListener('click', onClick);
    el.addEventListener('focusout', onFocusout);
    return () => {
      stop?.();
      opener?.removeEventListener('click', onPress as EventListener);
      el.removeEventListener('toggle', onToggle);
      el.removeEventListener('keydown', onKeydown);
      el.removeEventListener('click', onClick);
      el.removeEventListener('focusout', onFocusout);
    };
  };
}
