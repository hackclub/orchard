export type Rect = { left: number; top: number; right: number; bottom: number };
export type Line = Rect & { cap: number; ex: number; base: number };
export type Nesting = { radius: number; outer: number; inset: number; limit: number; ok: boolean };
export type Issue = { rule: string; at: string; detail: string };

export const STEP = 4;
export const FLOOR = 6;
const MARK = 8;
export const NESTED = 10;
export const FAR = 0.85;
export const TILE_RATIO = 0.225;
export const SURFACES = [10, 12, 14, 20];
export const CAPSULE = 56;
export const SMALL = 44;
const LARGE = 96;
const PADS = [2, 5, 6, 10, 13, 14, 18];
export const INSET_RATIO = 0.6;
export const CLEARANCE = 4;
export const CURVED = 12;
const EASE = 0.75;

const SHAPES = {
  TopLeft: 'corner-top-left-shape',
  TopRight: 'corner-top-right-shape',
  BottomRight: 'corner-bottom-right-shape',
  BottomLeft: 'corner-bottom-left-shape'
};
const SHAPED =
  '[data-tile], .ui-avatar, .ui-tone-tile, [type="checkbox"]:not([role="switch"]), textarea, img, video, canvas, pre, code';

const px = (value: string) => parseFloat(value) || 0;

export function rectOf(el: Element): Rect & { width: number; height: number } {
  const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
  return { left, top, right, bottom, width, height };
}

function shut(el: Element) {
  for (let up = el.parentElement; up; up = up.parentElement)
    if (
      up.clientHeight === 0 &&
      up.scrollHeight > 0 &&
      getComputedStyle(up).overflowY !== 'visible'
    )
      return true;
  return false;
}

export function visible(el: Element) {
  const box = el.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return false;
  if (el.closest('[inert], [hidden]')) return false;
  return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

const clear = (color: string) =>
  color === 'transparent' || /(?:,|\/)\s*0(?:\.0+)?%?\)$/.test(color.trim());

export function painted(el: Element) {
  const style = getComputedStyle(el);
  if (/^(IMG|VIDEO|CANVAS)$/.test(el.tagName)) return true;
  if (!clear(style.backgroundColor) || style.backgroundImage !== 'none') return true;
  if (px(style.borderTopWidth) > 0 && !clear(style.borderTopColor)) return true;
  return (
    style.boxShadow !== 'none' && !/^rgba\(0, 0, 0, 0\) 0px 0px 0px 0px$/.test(style.boxShadow)
  );
}

const firstLineBox = (el: Element) =>
  (getComputedStyle(el).display === 'inline' && el.getClientRects()[0]) ||
  el.getBoundingClientRect();

export function cornersOf(el: Element) {
  const style = getComputedStyle(el);
  const { width, height } = firstLineBox(el);
  const round = Math.min(width, height) / 2;
  const own =
    el instanceof HTMLElement && el.offsetWidth
      ? el.getBoundingClientRect().width / el.offsetWidth
      : 1;
  const zoom = Math.abs(own - 1) > 0.03 ? own : 1;
  const scale = px(style.getPropertyValue('--corner-scale')) || 1;
  return (['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'] as const).map((corner) => {
    const value = style[`border${corner}Radius`].split(' ')[0];
    const drawn = value.endsWith('%') ? (px(value) / 100) * width : px(value) * zoom;
    if (!drawn) return 0;
    if (value === '50%' || drawn > 400) return round;
    const shape = style.getPropertyValue(SHAPES[corner]).trim();
    return Math.min(/^(round|superellipse\(1\))?$/.test(shape) ? drawn : drawn / scale, round);
  });
}

export function radiusOf(el: Element) {
  return Math.max(...cornersOf(el));
}

export function fullyRound(el: Element) {
  const { width, height } = firstLineBox(el);
  return Math.min(...cornersOf(el)) >= Math.min(width, height) / 2 - 0.5;
}

export const capsule = (el: Element) => {
  const { width, height } = el.getBoundingClientRect();
  return Math.min(width, height) <= CAPSULE && fullyRound(el);
};

const TILE = '[data-tile], .ui-tone-tile, .ui-avatar, .ui-remote-img';
const whole = (el: Element) => cornersOf(el).every((radius) => radius > 0);

const exempt = (el: Element) => {
  const { width, height } = el.getBoundingClientRect();
  if (Math.min(width, height) <= 12) return true;
  return fullyRound(el) && Math.abs(width - height) < 1;
};

export function roundedParent(el: Element) {
  const box = el.getBoundingClientRect();
  for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
    const outer = up.getBoundingClientRect();
    const around =
      outer.left <= box.left + 1 &&
      outer.top <= box.top + 1 &&
      outer.right >= box.right - 1 &&
      outer.bottom >= box.bottom - 1;
    if (around && radiusOf(up) > 0 && painted(up)) return up;
    if (/^(fixed)$/.test(getComputedStyle(up).position)) return null;
  }
  return null;
}

export function limitFor(outer: number, inset: number) {
  if (inset >= outer * FAR) return outer;
  return Math.max(inset <= 8 ? FLOOR : NESTED, outer - inset);
}

export function nesting(el: Element): Nesting | null {
  const radius = radiusOf(el);
  const parent = radius ? roundedParent(el) : null;
  if (!parent) return null;
  const a = el.getBoundingClientRect();
  const b = parent.getBoundingClientRect();
  const outer = radiusOf(parent);
  const own = cornersOf(el);
  const corners = [
    [a.left - b.left, a.top - b.top],
    [b.right - a.right, a.top - b.top],
    [b.right - a.right, b.bottom - a.bottom],
    [a.left - b.left, b.bottom - a.bottom]
  ].filter((_, i) => own[i] > 0);
  let limit = Infinity;
  let inset = 0;
  for (const [x, y] of corners) {
    const near = Math.max(0, Math.min(x, y));
    if (near >= outer) continue;
    const at = Math.max(x, y) >= outer * FAR ? Math.max(outer, NESTED) : limitFor(outer, near);
    if (at < limit) {
      limit = at;
      inset = near;
    }
  }
  return { radius, outer, inset, limit, ok: radius <= limit + EASE };
}

let pen: CanvasRenderingContext2D | null = null;
const metrics = new Map<string, { asc: number; desc: number; cap: number; ex: number }>();

function metricsOf(style: CSSStyleDeclaration) {
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const known = metrics.get(font);
  if (known) return known;
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = font;
  const flat = pen.measureText('H');
  const found = {
    asc: flat.fontBoundingBoxAscent,
    desc: flat.fontBoundingBoxDescent,
    cap: flat.actualBoundingBoxAscent,
    ex: pen.measureText('x').actualBoundingBoxAscent
  };
  metrics.set(font, found);
  return found;
}

export function textNodes(root: Element) {
  const nodes: Text[] = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode as Text;
    const box = node.parentElement;
    if (!box || !node.data.trim() || !visible(box)) continue;
    if (box.offsetWidth === 1 && box.offsetHeight === 1) continue;
    nodes.push(node);
  }
  return nodes;
}

export function linesOf(node: Text): Line[] {
  const parent = node.parentElement!;
  const { asc, desc, cap, ex } = metricsOf(getComputedStyle(parent));
  const range = document.createRange();
  range.selectNodeContents(node);
  return [...range.getClientRects()]
    .filter(({ width }) => width > 0.5)
    .map(({ left, top, right, bottom }) => {
      const scale = (bottom - top) / (asc + desc);
      const base = top + asc * scale;
      return { left, top, right, bottom, base, cap: base - cap * scale, ex: base - ex * scale };
    });
}

export function paddingOf(el: Element) {
  const style = getComputedStyle(el);
  return {
    top: px(style.paddingTop),
    right: px(style.paddingRight),
    bottom: px(style.paddingBottom),
    left: px(style.paddingLeft)
  };
}

export function gapsOf(el: Element) {
  const box = el.getBoundingClientRect();
  const near = (step: 'previousElementSibling' | 'nextElementSibling') => {
    let at = el[step];
    while (at && !visible(at)) at = at[step];
    return at?.getBoundingClientRect();
  };
  const prev = near('previousElementSibling');
  const next = near('nextElementSibling');
  const gaps: { axis: 'x' | 'y'; from: number; to: number; at: number }[] = [];
  const add = (a: DOMRect, b: DOMRect) => {
    if (b.left >= a.right)
      gaps.push({ axis: 'x', from: a.right, to: b.left, at: (a.top + a.bottom) / 2 });
    else if (b.top >= a.bottom)
      gaps.push({ axis: 'y', from: a.bottom, to: b.top, at: (a.left + a.right) / 2 });
  };
  if (prev) add(prev, box);
  if (next) add(box, next);
  return gaps;
}

export function nameOf(el: Element) {
  const parts: string[] = [];
  for (let at: Element | null = el; at && parts.length < 3 && at !== document.body;) {
    const [kind] = [...at.classList].filter((name) => !/^s(velte)?-/.test(name));
    parts.unshift(
      at.id && at.id.length < 24 ? `#${at.id}` : at.localName + (kind ? `.${kind}` : '')
    );
    at = at.parentElement;
  }
  const words = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ');
  return `${parts.join(' > ')}${words ? ` "${words.slice(0, 28)}"` : ''}`;
}

export function drawnBox(svg: SVGSVGElement): Rect {
  const all = [...svg.querySelectorAll<SVGGraphicsElement>('path, circle, rect, line, polyline')]
    .map((shape) => shape.getBoundingClientRect())
    .filter(({ width, height }) => width || height);
  if (!all.length) return rectOf(svg);
  return {
    left: Math.min(...all.map((at) => at.left)),
    top: Math.min(...all.map((at) => at.top)),
    right: Math.max(...all.map((at) => at.right)),
    bottom: Math.max(...all.map((at) => at.bottom))
  };
}

export function trayRadius(el: Element) {
  const parent = roundedParent(el);
  if (!parent) return null;
  const box = el.getBoundingClientRect();
  const outer = parent.getBoundingClientRect();
  const inset = Math.min(
    box.left - outer.left,
    box.top - outer.top,
    outer.right - box.right,
    outer.bottom - box.bottom
  );
  return limitFor(radiusOf(parent), Math.max(0, inset));
}

const FIELD = '.ui-control, .ui-textbox, textarea, [data-field]';

function fitsRole(el: Element, radius: number) {
  const scale = el instanceof HTMLElement ? el.getBoundingClientRect().width / el.offsetWidth : 1;
  const near = (value: number) => Math.abs(radius - value) <= EASE;
  if ([FLOOR, ...SURFACES].some((value) => near(value * scale))) return true;
  const box = el.getBoundingClientRect();
  if (el.matches('.button--icon') && Math.abs(box.width - box.height) < 1 && near(MARK * scale))
    return true;
  if (el.matches('.ui-textbox, .wrap--block > .trigger') && near(MARK * scale)) return true;
  const parent = roundedParent(el);
  if (!parent) return false;
  const outer = parent.getBoundingClientRect();
  return near(radiusOf(parent) - Math.min(box.left - outer.left, outer.right - box.right));
}

function fitsSurface(el: Element, radius: number, nest: Nesting | null) {
  if (el.closest('[aria-hidden="true"], [data-decorative]') || el.matches(FIELD)) return true;
  const box = el.getBoundingClientRect();
  const scale = el instanceof HTMLElement ? box.width / el.offsetWidth : 1;
  const near = (value: number) => Math.abs(radius - value) <= EASE;
  if (SURFACES.some((value) => near(value * scale))) return true;
  if (nest && (near(nest.limit) || near(trayRadius(el)!))) return true;
  return [el, ...el.children].some((at) => {
    const { left } = paddingOf(at);
    return left > 0 && left <= STEP * 2 && SURFACES.some((value) => near(value + left));
  });
}

export function radiusIssues(root: Element): Issue[] {
  const issues: Issue[] = [];
  const add = (rule: string, el: Element, detail: string) =>
    issues.push({ rule, at: nameOf(el), detail });
  for (const el of root.querySelectorAll('*')) {
    if (el instanceof SVGElement || el.closest('[data-reticle], [data-reticle-skip]')) continue;
    const radius = radiusOf(el);
    if (!radius || !painted(el) || !visible(el) || exempt(el)) continue;
    const { width, height } = firstLineBox(el);
    const short = Math.min(width, height);
    const nest = nesting(el);
    if (nest && !nest.ok && !capsule(el) && !el.matches(TILE))
      add(
        'concentric',
        el,
        `${radius.toFixed(1)} inside ${nest.outer.toFixed(1)} at ${nest.inset.toFixed(1)}: at most ${nest.limit.toFixed(1)}`
      );
    if (short > LARGE && whole(el) && !fitsSurface(el, radius, nest) && !shut(el))
      add('surface', el, `${radius.toFixed(1)}: ${SURFACES.join(', ')} or concentric`);
    if (
      short <= SMALL &&
      whole(el) &&
      !fullyRound(el) &&
      !el.matches(SHAPED) &&
      !fitsRole(el, radius)
    )
      add('square', el, `${radius.toFixed(1)} on ${short.toFixed(0)}: ${(short / 2).toFixed(1)}`);
    if (el.matches('[data-tile]')) {
      const real = el instanceof HTMLElement ? el.offsetWidth : width;
      const drawn = (radius * real) / width;
      if (Math.abs(width - height) > 0.5 || Math.abs(drawn - real * TILE_RATIO) > 1)
        add('tile', el, `${width.toFixed(1)}x${height.toFixed(1)} with ${radius.toFixed(1)}`);
    }
  }
  return issues;
}

export function centreIssues(root: Element): Issue[] {
  const issues: Issue[] = [];
  const controls = root.querySelectorAll<HTMLElement>(
    'button, a[href], [role="button"], [role="tab"], [role="menuitem"], .ui-badge, .sb'
  );
  for (const el of controls) {
    if (!visible(el) || el.closest('[data-reticle], [data-reticle-skip]')) continue;
    const box = el.getBoundingClientRect();
    if (box.height > 56) continue;
    const icons = [...el.querySelectorAll('svg')].filter((svg) => {
      const at = svg.getBoundingClientRect();
      return visible(svg) && at.width >= 12 && at.width <= 24;
    });
    const lines = textNodes(el).flatMap(linesOf);
    if (icons.length === 1 && !lines.length && Math.abs(box.width - box.height) < 1) {
      const icon = icons[0].getBoundingClientRect();
      const x = (icon.left + icon.right - box.left - box.right) / 2;
      const y = (icon.top + icon.bottom - box.top - box.bottom) / 2;
      if (Math.abs(x) > 0.5 || Math.abs(y) > 0.5)
        issues.push({
          rule: 'centre',
          at: nameOf(el),
          detail: `icon off by ${x.toFixed(2)}, ${y.toFixed(2)}`
        });
    }
    if (
      icons.length &&
      lines.length &&
      new Set(lines.map(({ base }) => Math.round(base))).size === 1
    ) {
      const middle = (lines[0].cap + lines[0].base) / 2;
      for (const svg of icons) {
        const icon = svg.getBoundingClientRect();
        const off = (icon.top + icon.bottom) / 2 - middle;
        if (Math.abs(off) > 1)
          issues.push({
            rule: 'icon-text',
            at: nameOf(el),
            detail: `icon ${off.toFixed(2)} from the capitals' centre`
          });
      }
    }
  }
  return issues;
}

export function paddingIssues(root: Element): Issue[] {
  const issues: Issue[] = [];
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    if (el instanceof SVGElement || el.closest('[data-reticle], [data-reticle-skip]')) continue;
    const radius = radiusOf(el);
    if (!radius || !painted(el) || !visible(el) || exempt(el)) continue;
    if (el.matches('input, select, textarea, code') || getComputedStyle(el).display === 'inline')
      continue;
    const { left, right, top, bottom } = paddingOf(el);
    const odd = [left, right, top, bottom].find(
      (pad) => Math.abs(pad / STEP - Math.round(pad / STEP)) > 0.02 && !PADS.includes(pad)
    );
    if (odd !== undefined)
      issues.push({ rule: 'grid', at: nameOf(el), detail: `padding ${odd.toFixed(2)}` });
    if (
      radius >= SURFACES[0] &&
      !el.matches(FIELD) &&
      el.getBoundingClientRect().height > 64 &&
      Math.abs(left - right) > 0.5
    )
      issues.push({ rule: 'sides', at: nameOf(el), detail: `${left} left, ${right} right` });
  }
  return issues;
}

const PICTURE = '[data-tile], .ui-tone-tile, .ui-avatar, img, video, canvas, [data-decorative]';

export const insetFor = (radius: number) => Math.ceil((radius * INSET_RATIO) / STEP) * STEP;

function surfaceOf(el: Element) {
  let at: Element | null = el;
  while (at) {
    at = painted(at) && radiusOf(at) > 0 ? at : roundedParent(at);
    if (!at || at.closest(PICTURE) || capsule(at) || exempt(at)) return null;
    if (radiusOf(at) >= CURVED) return at;
    at = roundedParent(at);
  }
  return null;
}

function scrolls(el: Element, surface: Element) {
  for (let at: Element | null = el; at && at !== surface; at = at.parentElement)
    if (at.scrollWidth > at.clientWidth + 1 && getComputedStyle(at).overflowX !== 'visible')
      return true;
  return false;
}

const slides = (el: Element) =>
  el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX);

function rolls(el: Element, surface: Element) {
  for (let at: Element | null = el; at; at = at === surface ? null : at.parentElement)
    if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY))
      return true;
  return false;
}

const unseen = (el: Element) => {
  for (let at: Element | null = el; at; at = at.parentElement)
    if (at.clientWidth === 1 && at.clientHeight === 1) return true;
  return false;
};

function contents(root: Element) {
  const found: { el: Element; box: Rect }[] = [];
  for (const node of textNodes(root)) {
    const el = node.parentElement!;
    for (const { left, right, cap, base } of linesOf(node))
      found.push({ el, box: { left, right, top: cap, bottom: base } });
  }
  for (const svg of root.querySelectorAll<SVGSVGElement>('svg')) {
    const { width, height } = svg.getBoundingClientRect();
    if (visible(svg) && width >= 12 && width <= 28 && height <= 28)
      found.push({ el: svg, box: drawnBox(svg) });
  }
  return found;
}

export function cornerIssues(root: Element): Issue[] {
  const issues = new Map<string, Issue>();
  for (const { el, box } of contents(root)) {
    if (el.closest('[data-reticle], [data-reticle-skip], [aria-hidden="true"] [inert]')) continue;
    const surface = surfaceOf(el);
    if (!surface || unseen(el) || scrolls(el, surface)) continue;
    const outer = surface.getBoundingClientRect();
    if (surface instanceof HTMLElement && Math.abs(outer.width / surface.offsetWidth - 1) > 0.02)
      continue;
    const corners = cornersOf(surface);
    const cut = slides(surface);
    const moving = rolls(el, surface);
    const sides = [
      ['top left', box.left - outer.left, box.top - outer.top],
      ['top right', outer.right - box.right, box.top - outer.top],
      ['bottom right', outer.right - box.right, outer.bottom - box.bottom],
      ['bottom left', box.left - outer.left, outer.bottom - box.bottom]
    ] as const;
    for (const [i, [corner, x, y]] of sides.entries()) {
      const radius = corners[i];
      if (cut && corner.endsWith('right')) continue;
      if (radius < CURVED || x < 0 || y < 0 || x >= radius || y >= radius) continue;
      const room = radius - Math.hypot(radius - x, radius - y);
      const least = insetFor(radius);
      if ((moving || room >= CLEARANCE - 0.1) && x >= least - EASE) continue;
      const at = nameOf(surface);
      issues.set(`${at} ${corner}`, {
        rule: 'corner',
        at,
        detail: `${corner} of ${radius.toFixed(0)}: ${nameOf(el)} is ${x.toFixed(1)} in (at least ${least}) with ${room.toFixed(1)} to the curve (at least ${CLEARANCE})`
      });
    }
  }
  return [...issues.values()];
}

export function audit(root: Element = document.body): Issue[] {
  return [...radiusIssues(root), ...centreIssues(root), ...paddingIssues(root)];
}
