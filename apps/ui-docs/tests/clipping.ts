import type { Page } from '@playwright/test';

export type Intended = { clip: string; drawn?: string; why: string };

export async function clipped(page: Page, intended: readonly Intended[], root = 'body') {
  return page.evaluate(
    ({ intended, root }) => {
      type Box = { left: number; top: number; right: number; bottom: number };
      type Clip = { el: Element; box: Box; x: boolean; y: boolean };
      const SLACK = 0.5;
      const SHAPES = 'path, line, rect, circle, ellipse, polyline, polygon, text';
      const UNDRAWN = 'defs, clipPath, mask, pattern, symbol, marker';
      const found = new Set<string>();

      const nameOf = (el: Element) => {
        const parts: string[] = [];
        for (let up: Element | null = el; up && parts.length < 3; up = up.parentElement) {
          const own = [...up.classList].find((name) => !name.startsWith('s-'));
          parts.unshift(up.localName + (own ? `.${own}` : ''));
        }
        return parts.join('>');
      };
      const shown = (el: Element) =>
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        !el.closest('[inert], [popover]:not(:popover-open)');
      const around = (points: DOMPoint[]): Box => ({
        left: Math.min(...points.map(({ x }) => x)),
        top: Math.min(...points.map(({ y }) => y)),
        right: Math.max(...points.map(({ x }) => x)),
        bottom: Math.max(...points.map(({ y }) => y))
      });
      const onScreen = (x: number, y: number, w: number, h: number, by: DOMMatrix) =>
        around(
          [
            [x, y],
            [x + w, y],
            [x, y + h],
            [x + w, y + h]
          ].map(([left, top]) => new DOMPoint(left, top).matrixTransform(by))
        );
      const matrixOf = (el: SVGGraphicsElement) => DOMMatrix.fromMatrix(el.getScreenCTM()!);

      const markBox = (el: SVGGraphicsElement): Box | null => {
        const { x, y, width, height } = el.getBBox();
        const style = getComputedStyle(el);
        const written = el.localName === 'text';
        const stroked = !written && style.stroke !== 'none' && parseFloat(style.strokeOpacity) > 0;
        const filled = style.fill !== 'none' && parseFloat(style.fillOpacity) > 0;
        if (!stroked && (!filled || !width || !height)) return null;
        if (!width && !height && !(stroked && style.strokeLinecap === 'round')) return null;
        const half = stroked ? parseFloat(style.strokeWidth) / 2 : 0;
        const straight = el.localName === 'line' && style.strokeLinecap === 'butt';
        const wide = straight && !height ? 0 : half;
        const tall = straight && !width ? 0 : half;
        const by = matrixOf(el);
        if (style.vectorEffect !== 'non-scaling-stroke')
          return onScreen(x - wide, y - tall, width + wide * 2, height + tall * 2, by);
        const box = onScreen(x, y, width, height, by);
        return {
          left: box.left - wide,
          top: box.top - tall,
          right: box.right + wide,
          bottom: box.bottom + tall
        };
      };

      const viewportOf = (svg: SVGSVGElement): Box => {
        const parent = svg.parentElement;
        if (!(parent instanceof SVGGraphicsElement)) return svg.getBoundingClientRect();
        const { x, y, width, height } = svg;
        return onScreen(
          x.baseVal.value,
          y.baseVal.value,
          width.baseVal.value,
          height.baseVal.value,
          matrixOf(parent)
        );
      };

      const known = new Map<Element, Clip[]>();
      const clipsOf = (from: Element, own: boolean): Clip[] => {
        const start = own ? from : from.parentElement;
        if (!start) return [];
        const seen = known.get(start);
        if (seen) return seen;
        const clips: Clip[] = [];
        known.set(start, clips);
        for (let up: Element | null = start; up; up = up.parentElement) {
          if (up === document.body || up === document.documentElement) break;
          const style = getComputedStyle(up);
          const reference = /^url\("#(.+)"\)$/.exec(style.clipPath)?.[1];
          if (reference && up instanceof SVGGraphicsElement) {
            const shape = document
              .getElementById(reference)
              ?.querySelector<SVGGraphicsElement>(SHAPES);
            if (shape) {
              const { x, y, width, height } = shape.getBBox();
              const box = onScreen(x, y, width, height, matrixOf(up));
              clips.push({ el: up, box, x: true, y: true });
            }
          }
          const x = style.overflowX !== 'visible';
          const y = style.overflowY !== 'visible';
          const framed = up.matches('[data-plot]') && !start.closest('.tip');
          if (up instanceof SVGSVGElement) {
            if (x || y) clips.push({ el: up, box: viewportOf(up), x, y });
          } else if ((x || y || framed) && !(up instanceof SVGElement)) {
            const outer = up.getBoundingClientRect();
            const margin = parseFloat(style.overflowClipMargin) || 0;
            const room = {
              x: style.overflowX === 'clip' ? margin : 0,
              y: style.overflowY === 'clip' ? margin : 0
            };
            clips.push({
              el: up,
              x: x || framed,
              y: y || framed,
              box: {
                left: outer.left - room.x,
                right: outer.right + room.x,
                top: outer.top - room.y,
                bottom: outer.bottom + room.y
              }
            });
          }
          if (style.position === 'fixed') break;
        }
        return clips;
      };

      const scrolls = (el: Element) => {
        const { overflowX, overflowY } = getComputedStyle(el);
        return {
          x: /auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth,
          y: /auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight
        };
      };
      const shortens = (el: Element) => {
        const { textOverflow, webkitLineClamp } = getComputedStyle(el);
        return { x: textOverflow === 'ellipsis', y: webkitLineClamp !== 'none' };
      };

      const check = (el: Element, given: Box, clips: Clip[], what: string, text: boolean) => {
        const box = { ...given };
        for (const clip of clips) {
          const at = clip.box;
          if (at.right - at.left <= 1 && at.bottom - at.top <= 1) return;
          if (getComputedStyle(clip.el).maskImage !== 'none') return;
          const meant = intended.some(
            (one) => clip.el.matches(one.clip) && (!one.drawn || el.matches(one.drawn))
          );
          const moves = scrolls(clip.el);
          const short = text ? shortens(clip.el) : { x: false, y: false };
          if (meant || moves.x || short.x) {
            const least = Math.min(1, box.right - box.left);
            box.left = Math.max(box.left, at.left);
            box.right = Math.min(box.right, at.right);
            if (box.right - box.left < least) return;
          }
          if (meant || moves.y || short.y) {
            const least = Math.min(1, box.bottom - box.top);
            box.top = Math.max(box.top, at.top);
            box.bottom = Math.min(box.bottom, at.bottom);
            if (box.bottom - box.top < least) return;
          }
          const drawing = clip.el instanceof SVGElement;
          const apart =
            box.right <= at.left ||
            box.left >= at.right ||
            box.bottom <= at.top ||
            box.top >= at.bottom;
          if (apart && !drawing) return;
          const over = [
            clip.x && ['left', at.left - box.left],
            clip.x && ['right', box.right - at.right],
            clip.y && ['top', at.top - box.top],
            clip.y && ['bottom', box.bottom - at.bottom]
          ].filter((side): side is [string, number] => !!side && (side[1] as number) > SLACK);
          if (!over.length) continue;
          const by = over.map(([side, far]) => `${side} by ${far.toFixed(1)}`).join(', ');
          found.add(`${what} ${nameOf(el)} is cut by ${nameOf(clip.el)}: ${by}`);
          return;
        }
      };

      for (const area of document.querySelectorAll(root)) {
        for (const el of area.querySelectorAll<SVGGraphicsElement>(`svg :is(${SHAPES})`)) {
          if (
            el.getAttribute('d') === '' ||
            el.closest(UNDRAWN) ||
            !shown(el) ||
            !el.getScreenCTM()
          )
            continue;
          const box = markBox(el);
          if (box) check(el, box, clipsOf(el, true), 'mark', el.localName === 'text');
        }

        for (const canvas of area.querySelectorAll('canvas')) {
          if (!shown(canvas) || !canvas.width || !canvas.height) continue;
          check(canvas, canvas.getBoundingClientRect(), clipsOf(canvas, false), 'canvas', false);
          if (intended.some(({ clip }) => canvas.matches(clip))) continue;
          const pen = canvas.getContext('2d');
          if (!pen) continue;
          const { width, height } = canvas;
          const painted = (x: number, y: number, w: number, h: number) =>
            pen.getImageData(x, y, w, h).data.some((value, i) => i % 4 === 3 && value > 8);
          const sides = [
            painted(0, 0, 1, height) && 'left',
            painted(width - 1, 0, 1, height) && 'right',
            painted(0, 0, width, 1) && 'top',
            painted(0, height - 1, width, 1) && 'bottom'
          ].filter(Boolean);
          if (sides.length)
            found.add(`canvas ${nameOf(canvas)} is painted to its ${sides.join(', ')}`);
        }

        for (const el of area.querySelectorAll('[data-plot] *:not(svg *)')) {
          if (el.matches('svg, canvas') || !shown(el)) continue;
          const { backgroundColor, boxShadow } = getComputedStyle(el);
          if (/, 0\)$|\/ 0\)$/.test(backgroundColor) && boxShadow === 'none') continue;
          check(el, el.getBoundingClientRect(), clipsOf(el, false), 'part', false);
        }

        const words = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
        while (words.nextNode()) {
          const node = words.currentNode as Text;
          const el = node.parentElement!;
          if (!node.data.trim() || el.closest('svg, option, script, style') || !shown(el)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const size = parseFloat(getComputedStyle(el).fontSize);
          const clips = clipsOf(el, true);
          for (const line of range.getClientRects()) {
            if (line.width <= 1) continue;
            const middle = (line.top + line.bottom) / 2;
            const box = {
              left: line.left,
              right: line.right,
              top: middle - size * 0.36,
              bottom: middle + size * 0.36
            };
            check(el, box, clips, 'text', true);
          }
        }
      }
      return [...found];
    },
    { intended, root }
  );
}
