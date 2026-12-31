import { tick } from 'svelte';

export type Trace = {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: string;
  shape: string;
  clip?: string;
};

const ATOM =
  'img, svg, canvas, video, input, select, textarea, [role="switch"], [role="checkbox"], [role="radio"], [role="img"], [role="progressbar"], [role="meter"], [role="combobox"]';
const SMALL = 48;
const NARROW = 208;
const STRIP = 32;

type Box = { left: number; top: number; right: number; bottom: number };

const meet = (a: Box, b: Box): Box => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom)
});

const painted = (style: CSSStyleDeclaration) =>
  !/^(transparent|rgba\(.*, 0\)|.* \/ 0\))$/.test(style.backgroundColor) ||
  style.backgroundImage !== 'none' ||
  parseFloat(style.borderTopWidth) > 0;

const invisible = (el: Element, style: CSSStyleDeclaration) =>
  style.display === 'none' ||
  (style.visibility === 'hidden' &&
    !!el.parentElement?.checkVisibility({ visibilityProperty: true })) ||
  (style.position === 'absolute' && /inset\(50%/.test(style.clipPath)) ||
  (style.opacity === '0' && !el.hasAttribute('data-traced') && !el.getAnimations().length);

function linesOf(node: Text, clip: Box, size: number): Box[] {
  const range = document.createRange();
  range.selectNodeContents(node);
  const lines: Box[] = [];
  for (const rect of range.getClientRects()) {
    const { left, top, right, bottom } = meet(rect, clip);
    if (right - left < 2 || bottom <= top) continue;
    const middle = (rect.top + rect.bottom) / 2;
    const half = Math.max(3, size * 0.35);
    const last = lines.at(-1);
    if (last && Math.abs((last.top + last.bottom) / 2 - middle) < half) {
      last.left = Math.min(last.left, left);
      last.right = Math.max(last.right, right);
    } else lines.push({ left, right, top: middle - half, bottom: middle + half });
  }
  return lines;
}

function joined(lines: Box[]) {
  const out: Box[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    if (last && Math.abs(last.top - line.top) < 3 && Math.abs(line.left - last.right) < 6)
      last.right = Math.max(last.right, line.right);
    else out.push(line);
  }
  return out;
}

export function trace(root: HTMLElement, over: HTMLElement = root): Trace[] {
  const frame = over.getBoundingClientRect();
  const scale = over.offsetWidth ? frame.width / over.offsetWidth : 1;
  const found: Trace[] = [];
  const add = (box: Box, radius: string, shape: string, cut = 'none') =>
    found.push({
      x: (box.left - frame.left) / scale,
      y: (box.top - frame.top) / scale,
      w: (box.right - box.left) / scale,
      h: (box.bottom - box.top) / scale,
      radius,
      shape,
      clip: cut === 'none' ? undefined : cut
    });
  let text: Trace | undefined;
  const write = (line: Box) => {
    add(line, 'var(--radius-pill)', 'round');
    const now = found.at(-1)!;
    const before = found.at(-2);
    const touches =
      !!before &&
      before === text &&
      Math.abs(before.x + before.w - now.x) < 2 &&
      Math.abs(before.y - now.y) < 2 &&
      Math.abs(before.h - now.h) < 2;
    if (touches) {
      before.w = now.x + now.w - before.x;
      found.pop();
    } else text = now;
  };
  const hide = (el: Element) => el.setAttribute('data-traced', '');

  const walk = (el: Element, clip: Box) => {
    if (el.matches('[data-bone], [data-bones]')) return;
    const style = getComputedStyle(el);
    if (invisible(el, style)) return;
    const rect = el.getBoundingClientRect();
    const flat = style.display === 'contents';
    const width = rect.width / scale;
    const height = rect.height / scale;
    const small = height <= SMALL && width <= NARROW;
    if (el.matches(ATOM)) {
      hide(el);
      if (width < 2 || height < 2) return;
      if (el.matches('input, textarea') && !painted(style)) {
        const start = parseFloat(style.paddingInlineStart) * scale;
        const size = parseFloat(style.fontSize) * scale;
        const middle = rect.top + Math.min(rect.height, STRIP * 2 * scale) / 2;
        const left = rect.left + start;
        const right = left + (rect.width - start) * 0.4;
        const half = Math.max(3, size * 0.35);
        return add(
          meet({ left, right, top: middle - half, bottom: middle + half }, clip),
          'var(--radius-pill)',
          'round'
        );
      }
      const plain = el.matches('svg') || style.borderTopLeftRadius === '0px';
      const radius = plain ? 'var(--radius-mark)' : style.borderTopLeftRadius;
      const shape = plain ? 'round' : style.getPropertyValue('corner-top-left-shape') || 'round';
      return add(meet(rect, clip), radius, shape);
    }
    if (small && el.matches('button, [role="button"]')) return hide(el);
    if ((small || height <= STRIP) && !flat && width >= 2 && height >= 2 && painted(style)) {
      hide(el);
      if (el.matches('a')) return;
      return add(
        meet(rect, clip),
        style.borderTopLeftRadius,
        style.getPropertyValue('corner-top-left-shape') || 'round',
        style.clipPath
      );
    }
    const inner =
      !flat && /hidden|clip|auto|scroll/.test(style.overflowX) ? meet(clip, rect) : clip;
    const lines: Box[] = [];
    for (const child of el.childNodes) {
      if (child instanceof Text) {
        if (child.data.trim())
          lines.push(...linesOf(child, inner, parseFloat(style.fontSize) * scale));
      } else if (child instanceof Element) walk(child, inner);
    }
    for (const line of joined(lines)) write(line);
  };

  const everywhere = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
  for (const child of root.children) walk(child, everywhere);
  return found;
}

const same = (a: Trace[] | undefined, b: Trace[]) =>
  !!a && a.length === b.length && JSON.stringify(a) === JSON.stringify(b);

export function tracing(
  show: (traces: Trace[]) => void,
  over?: (root: HTMLElement) => HTMLElement | null
) {
  return (root: HTMLElement) => {
    let gone = false;
    let last: Trace[] | undefined;
    const read = () => {
      if (gone) return;
      const now = trace(root, over?.(root) ?? root);
      if (same(last, now)) return;
      last = now;
      show(now);
    };
    const arriving = root
      .getAnimations({ subtree: true })
      .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    const watch = new ResizeObserver(read);
    void tick().then(() => {
      read();
      if (gone) return;
      watch.observe(root);
      const box = over?.(root);
      if (box) watch.observe(box);
    });
    if (arriving.length)
      void Promise.allSettled(arriving.map(({ finished }) => finished)).then(read);
    return () => {
      gone = true;
      watch.disconnect();
    };
  };
}
