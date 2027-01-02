export const CHECKS = {
  'painted-overflow': 'Text runs past the painted shape it sits on',
  'curve-clearance': 'Content sits closer than 4px to a rounded outline',
  'concentric-corner': 'A corner does not follow the corner around it',
  'stub-truncation': 'Text is cut to a stub',
  'stray-outline': 'A thin outline has a colour outside the border token',
  overlap: 'Two texts or controls overlap',
  'dead-space': 'A card is left empty at the bottom',
  'offscreen-layer': 'A floating layer leaves the viewport',
  'pointer-ring': 'A focus ring stays after a click',
  'keyboard-ring': 'Keyboard focus shows no ring, or an accent one',
  'double-highlight': 'More than one item looks selected or hovered',
  'motion-speed': 'A layer pops, opens past 260ms or closes past 180ms',
  'motion-origin': 'A layer opens away from its trigger',
  'long-motion': 'A transition or animation runs over 400ms',
  'icon-circle': 'The hover fill of an icon button is off centre or spills past its button',
  'double-edge': 'Two drawn edges run within 6px of each other',
  'uneven-padding': 'The gaps on two sides of a card differ by more than 4px',
  'hover-shift': 'A neighbour changes when a row is hovered',
  'tooltip-anchor': 'A tooltip is not beside its trigger',
  'below-fold': 'The first heading beside a sub-nav starts below 600px',
  'edge-inset': 'Content touches the edge of the viewport'
} as const;

export type Check = keyof typeof CHECKS;
export type Finding = { check: Check; at: string; detail: string };
export type Edge = { kind: string; width: number; color: number[] };

type Box = { left: number; top: number; right: number; bottom: number };
type Reticle = typeof import('../../../../packages/ui/src/reticle/measure');

export type Kit = {
  names?: Set<string>;
  measure: (options: { whole: boolean; screen: boolean }) => Finding[];
  selector: (el: Element) => string;
  rgba: (color: string) => number[];
  near: (a: number[], b: number[]) => boolean;
  alike: (a: number[], b: number[], under: number[]) => boolean;
  rings: (style: CSSStyleDeclaration) => { width: number; color: string; kind: string }[];
  token: (el: Element, name: string) => number[];
  doubled: (
    els: Iterable<Element>,
    styleOf?: (el: Element) => CSSStyleDeclaration,
    counts?: (a: Edge, b: Edge, outer?: Element) => boolean
  ) => Finding[];
};

declare global {
  interface Window {
    reticle: Reticle;
    guard: Kit;
  }
}

export function installKit() {
  const colors = new Map<string, number[]>();
  let pen: CanvasRenderingContext2D | undefined;
  const rgba = (color: string) => {
    const known = colors.get(color);
    if (known) return known;
    pen ??= new OffscreenCanvas(1, 1).getContext('2d', {
      willReadFrequently: true
    }) as unknown as CanvasRenderingContext2D;
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = 'transparent';
    pen.fillStyle = color;
    pen.fillRect(0, 0, 1, 1);
    const found = [...pen.getImageData(0, 0, 1, 1).data];
    colors.set(color, found);
    return found;
  };
  const near = (a: number[], b: number[]) =>
    Math.abs(a[3] - b[3]) <= 4 && [0, 1, 2].every((i) => Math.abs(a[i] - b[i]) * (a[3] / 255) <= 4);
  const over = (top: number[], under: number[]) =>
    [0, 1, 2].map((i) => (top[i] * top[3] + under[i] * (255 - top[3])) / 255);
  const alike = (a: number[], b: number[], under: number[]) => {
    const [one, two] = [over(a, under), over(b, under)];
    return one.every((value, i) => Math.abs(value - two[i]) <= 10);
  };
  const selector = (el: Element) => {
    const parts: string[] = [];
    for (let up: Element | null = el; up && up !== document.body && parts.length < 3;) {
      const names = [...up.classList].filter(
        (name) => !/^s(velte)?-/.test(name) && /^[a-z][\w-]*$/i.test(name)
      );
      const role = up.getAttribute('role');
      parts.unshift(
        up.localName +
          names
            .slice(0, 2)
            .map((name) => `.${name}`)
            .join('') +
          (!names.length && role ? `[role=${role}]` : '')
      );
      up = up.parentElement;
    }
    return parts.join(' > ');
  };
  type Ring = { width: number; color: string; kind: string };
  const drawn = new WeakMap<CSSStyleDeclaration, Ring[]>();
  const rings = (style: CSSStyleDeclaration) => {
    const known = drawn.get(style);
    if (known) return known;
    const found: Ring[] = [];
    const add = (kind: string, width: number, color: string) => {
      if (width > 0 && rgba(color)[3] > 5) found.push({ width, color, kind });
    };
    if (style.borderWidth !== '0px')
      for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const)
        if (!/none|hidden/.test(style[`border${side}Style`]))
          add('border', parseFloat(style[`border${side}Width`]), style[`border${side}Color`]);
    if (style.outlineStyle !== 'none')
      add('outline', parseFloat(style.outlineWidth), style.outlineColor);
    const { boxShadow } = style;
    if (boxShadow !== 'none')
      for (const shadow of boxShadow.split(/,(?![^(]*\))(?=[^)]*(?:\(|$))/)) {
        const lengths = [...shadow.matchAll(/(-?[\d.]+)px/g)].slice(-4).map(([, n]) => Number(n));
        const color = shadow.replace(/(-?[\d.]+)px/g, '').replace(/\binset\b/, '');
        const [x, y, blur, spread] = lengths;
        if (!x && !y && !blur && spread > 0) add('ring', spread, color.trim());
      }
    drawn.set(style, found);
    return found;
  };
  const token = (el: Element, name: string) =>
    rgba(getComputedStyle(el).getPropertyValue(name).trim() || 'transparent');
  const NEAR = 6;
  const edgeOf = (style: CSSStyleDeclaration) => {
    const all = rings(style);
    const sides = all.filter(({ kind }) => kind === 'border');
    const drawn = [
      ...(sides.length === 4 ? [sides[0]] : []),
      ...all.filter(({ kind }) => kind !== 'border')
    ];
    return drawn.map(({ kind, width, color }) => ({ kind, width, color: rgba(color) }));
  };
  const say = (edge: { kind: string; width: number; color: number[] }) =>
    `${Math.round(edge.width * 10) / 10}px ${edge.kind} rgba(${edge.color.slice(0, 3).join(', ')}, ${(edge.color[3] / 255).toFixed(2)})`;
  const doubled = (
    els: Iterable<Element>,
    styleOf: (el: Element) => CSSStyleDeclaration = getComputedStyle,
    counts: (a: Edge, b: Edge, outer?: Element) => boolean = () => true
  ) => {
    const found: Finding[] = [];
    const known = new Map<Element, ReturnType<typeof edgeOf>>();
    const read = (el: Element) => {
      let at = known.get(el);
      if (!at) known.set(el, (at = edgeOf(styleOf(el))));
      return at;
    };
    for (const el of els) {
      const own = read(el);
      if (!own.length) continue;
      const kinds = new Set(own.map(({ kind }) => kind));
      if (kinds.size > 1) {
        const [a, b] = [...kinds].map((kind) => own.find((edge) => edge.kind === kind)!);
        const tones = [a, b].map(({ color }) =>
          color.slice(0, 3).reduce((sum, part) => sum + part)
        );
        const contrasting = Math.min(...tones) < 30 && Math.max(...tones) > 735;
        if (!near(a.color, b.color) && !contrasting && counts(a, b))
          found.push({
            check: 'double-edge',
            at: selector(el),
            detail: `draws a ${say(a)} and a ${say(b)}`
          });
      }
      const box = el.getBoundingClientRect();
      for (
        let up = el.parentElement, step = 0;
        up && up !== document.body && step < 6;
        up = up.parentElement, step++
      ) {
        const at = up.getBoundingClientRect();
        const gaps = [
          box.left - at.left,
          at.right - box.right,
          box.top - at.top,
          at.bottom - box.bottom
        ];
        if (gaps.every((gap) => gap > NEAR)) break;
        const outer = read(up);
        if (!outer.length || !gaps.some((gap) => Math.abs(gap) <= NEAR)) continue;
        if (!counts(own[0], outer[0], up)) break;
        found.push({
          check: 'double-edge',
          at: selector(el),
          detail: `${say(own[0])} runs ${Math.round(Math.min(...gaps.map(Math.abs)) * 10) / 10}px from the ${say(outer[0])} of ${selector(up)}`
        });
        break;
      }
    }
    return found;
  };
  window.guard = { selector, rgba, near, alike, rings, token, doubled } as Kit;
}

export function measure({ whole, screen }: { whole: boolean; screen: boolean }): Finding[] {
  const { linesOf, textNodes } = window.reticle;
  const once = <T>(read: (el: Element) => T) => {
    const known = new Map<Element, T>();
    return (el: Element) => {
      if (!known.has(el)) known.set(el, read(el));
      return known.get(el)!;
    };
  };
  const cornersOf = once(window.reticle.cornersOf);
  const fullyRound = once(window.reticle.fullyRound);
  const visible = once(window.reticle.visible);
  const radiusOf = (el: Element) => Math.max(...cornersOf(el));
  const { alike, near, rgba, rings, selector, token } = window.guard;
  const root = whole ? document.body : document.querySelector('[data-page]')!;
  const found: Finding[] = [];
  const add = (check: Check, el: Element, detail: string) =>
    found.push({ check, at: selector(el), detail });
  const px = (n: number) => `${Math.round(n * 10) / 10}px`;
  const words = (text: string) => JSON.stringify(text.trim().replace(/\s+/g, ' ').slice(0, 40));

  const styleOf = once((el) => getComputedStyle(el));
  const LAYER = '[popover], dialog, [role="dialog"], [role="tooltip"], [data-overlap-ok]';
  const paintedBox = (el: Element): Box => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    const inset = styleOf(el)
      .clipPath.match(/^inset\((.*)\)$/)?.[1]
      .split(' round ')[0];
    if (!inset) return { left, top, right, bottom };
    const parts = [''];
    let depth = 0;
    for (const letter of inset) {
      if (letter === '(') depth++;
      if (letter === ')') depth--;
      if (letter === ' ' && !depth) parts.push('');
      else parts[parts.length - 1] += letter;
    }
    const length = (value: string, side: number) =>
      Number(
        new Function(
          `return ${value
            .replace(/([\d.]+)%/g, (_, share) => String((Number(share) / 100) * side))
            .replace(/px/g, '')
            .replace(/calc\(/g, '(')
            .replace(/\b(max|min)\(/g, 'Math.$1(')}`
        )()
      );
    const [t, r = t, b = t, l = r] = parts;
    return {
      left: left + length(l, right - left),
      top: top + length(t, bottom - top),
      right: right - length(r, right - left),
      bottom: bottom - length(b, bottom - top)
    };
  };
  const filled = (el: Element) => {
    const style = styleOf(el);
    const hairline = style.backgroundSize
      .split(/,| /)
      .some((side) => side.endsWith('px') && parseFloat(side) <= 2);
    if (style.backgroundImage !== 'none' && !hairline) return true;
    const own = rgba(style.backgroundColor);
    if (own[3] > 5) {
      let up = el.parentElement;
      while (up && rgba(styleOf(up).backgroundColor)[3] <= 5) up = up.parentElement;
      if (!up || own[3] < 250 || !near(own, rgba(styleOf(up).backgroundColor))) return true;
    }
    return (
      style.borderTopWidth !== '0px' &&
      (['Top', 'Right', 'Bottom', 'Left'] as const).every(
        (side) =>
          parseFloat(style[`border${side}Width`]) > 0 && rgba(style[`border${side}Color`])[3] > 5
      )
    );
  };
  const paints = (el: Element) =>
    filled(el) ||
    rings(styleOf(el)).length > 1 ||
    (styleOf(el).boxShadow !== 'none' && radiusOf(el) > 0 && !el.matches('span'));
  type Clip = Box & { scrolls: boolean; rolls: boolean };
  const clipped = new Map<Element, Clip>();
  const clipOf = (el: Element | null): Clip => {
    if (!el || el === document.body)
      return {
        left: -Infinity,
        top: -Infinity,
        right: Infinity,
        bottom: Infinity,
        scrolls: false,
        rolls: false
      };
    const known = clipped.get(el);
    if (known) return known;
    const { overflowX, overflowY, position } = styleOf(el);
    const own = { ...clipOf(position === 'fixed' ? null : el.parentElement) };
    if (overflowX !== 'visible' || overflowY !== 'visible') {
      const at = el.getBoundingClientRect();
      if (overflowX !== 'visible') {
        if (/auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth + 1)
          own.scrolls = true;
        own.left = Math.max(own.left, at.left);
        own.right = Math.min(own.right, at.right);
      }
      if (overflowY !== 'visible') {
        if (/auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight + 1)
          own.rolls = true;
        own.top = Math.max(own.top, at.top);
        own.bottom = Math.min(own.bottom, at.bottom);
      }
    }
    clipped.set(el, own);
    return own;
  };
  const cut = (el: Element, own: Box, self: boolean) => {
    const { scrolls, rolls, ...edge } = clipOf(self ? el : el.parentElement);
    const left = Math.max(own.left, edge.left);
    const top = Math.max(own.top, edge.top);
    const right = Math.min(own.right, edge.right);
    const bottom = Math.min(own.bottom, edge.bottom);
    return right - left > 1 && bottom - top > 1
      ? { left, top, right, bottom, scrolls, rolls }
      : null;
  };
  const clips = (el: Element) => /hidden|clip/.test(styleOf(el).overflowX);

  for (const el of document.querySelectorAll('*')) if (el.scrollTop) el.scrollTop = 0;
  window.scrollTo(0, 0);
  const all = [...root.querySelectorAll('*')].filter(
    (el) => !el.closest('svg *, [inert]') && visible(el)
  );
  const painted = all.filter((el) => el instanceof HTMLElement && paints(el));
  const isPainted = new Set<Element>(painted);
  const ground = (el: Element | null) => {
    for (let up = el; up && up !== document.body; up = up.parentElement)
      if (isPainted.has(up)) return up;
    return null;
  };

  type Ink = {
    el: Element;
    box: Box;
    scrolls: boolean;
    rolls: boolean;
    kind: 'text' | 'control' | 'mark' | 'shape';
    text: string;
  };
  const inks: Ink[] = [];
  const CONTROL =
    'a[href], button, input:not([type=hidden]), select, textarea, [role="button"], [role="tab"], [role="switch"], [role="slider"]';
  for (const node of textNodes(root)) {
    const el = node.parentElement!;
    if (el.closest('svg, option, [inert], .sr-only')) continue;
    for (const line of linesOf(node)) {
      const box = cut(
        el,
        { left: line.left, right: line.right, top: line.cap, bottom: line.base },
        true
      );
      if (box)
        inks.push({
          el,
          box,
          scrolls: box.scrolls,
          rolls: box.rolls,
          kind: 'text',
          text: node.data
        });
    }
  }
  for (const el of all) {
    const mark = el.matches('svg, img, canvas, video');
    if (!mark && !el.matches(CONTROL) && !isPainted.has(el)) continue;
    const box = cut(el, el.getBoundingClientRect(), false);
    if (!box) continue;
    const kind = mark ? 'mark' : el.matches(CONTROL) ? 'control' : 'shape';
    inks.push({ el, box, scrolls: box.scrolls, rolls: box.rolls, kind, text: '' });
  }

  for (const { el, box, kind, text } of inks) {
    if (kind !== 'text') continue;
    const behind = (() => {
      for (let up: Element | null = el, step = 0; up && step < 3; up = up.parentElement, step++)
        for (const beside of up.parentElement?.children ?? []) {
          if (beside === up || !isPainted.has(beside) || beside.textContent?.trim()) continue;
          if (styleOf(beside).position !== 'absolute') continue;
          const at = paintedBox(beside);
          const middle = (box.top + box.bottom) / 2;
          if (
            at.left <= box.left + 1 &&
            at.right > box.left + 1 &&
            at.top < middle &&
            at.bottom > middle
          )
            return beside;
        }
      return null;
    })();
    const own = ground(el);
    for (const shape of new Set([behind, own])) {
      if (!shape || shape === root || shape.matches('[data-bar]')) continue;
      const at =
        styleOf(shape).display === 'inline'
          ? [...shape.getClientRects()].reduce((a, b) =>
              Math.abs(b.top - box.top) < Math.abs(a.top - box.top) ? b : a
            )
          : paintedBox(shape);
      const past = {
        left: at.left - box.left,
        right: box.right - at.right,
        top: at.top - box.top,
        bottom: box.bottom - at.bottom
      };
      const [side, by] = Object.entries(past).sort((a, b) => b[1] - a[1])[0];
      if (by > 1)
        add(
          'painted-overflow',
          el,
          `${words(text)} runs ${px(by)} past the ${side} of ${selector(shape)}, ${px(at.right - at.left)} wide`
        );
    }
  }

  const SHAPES = [
    'corner-top-left-shape',
    'corner-top-right-shape',
    'corner-bottom-right-shape',
    'corner-bottom-left-shape'
  ];
  const FLOOR = 6;
  const READABLE = 8;
  const SLOT = 64;
  const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'] as const;
  const outlines = new Map<Element, { r: number; n: number }[]>();
  const outlineOf = (el: Element) => {
    const known = outlines.get(el);
    if (known) return known;
    const style = styleOf(el);
    const { width, height } = el.getBoundingClientRect();
    const radii = CORNERS.map((corner) => {
      const [value] = style[`border${corner}Radius`].split(' ');
      return value.endsWith('%') ? (parseFloat(value) / 100) * width : parseFloat(value) || 0;
    });
    const fit = Math.min(
      1,
      width / Math.max(radii[0] + radii[1], radii[2] + radii[3], 1),
      height / Math.max(radii[0] + radii[3], radii[1] + radii[2], 1)
    );
    const drawn = radii.map((r, i) => {
      const shape = style.getPropertyValue(SHAPES[i]).trim();
      const k = shape.match(/superellipse\((-?[\d.]+)\)/)?.[1];
      return { r: r * fit, n: k ? 2 ** Number(k) : shape === 'squircle' ? 4 : 2 };
    });
    outlines.set(el, drawn);
    return drawn;
  };
  const curve = ({ r, n }: { r: number; n: number }, steps: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = (i / steps) * (Math.PI / 2);
      return [r - r * Math.cos(t) ** (2 / n), r - r * Math.sin(t) ** (2 / n)];
    });
  const inset = (outer: Box, point: number[], i: number) => [
    i === 0 || i === 3 ? point[0] - outer.left : outer.right - point[0],
    i < 2 ? point[1] - outer.top : outer.bottom - point[1]
  ];
  const clearance = (outer: Element, points: number[][]) => {
    const box = outer.getBoundingClientRect();
    let least = Infinity;
    outlineOf(outer).forEach((corner, i) => {
      if (corner.r < 4) return;
      const edge = curve(corner, 24);
      for (const point of points) {
        const [u, v] = inset(box, point, i);
        if (u >= corner.r || v >= corner.r) continue;
        const away = Math.min(...edge.map(([x, y]) => Math.hypot(x - u, y - v)));
        const inside =
          u >= 0 &&
          v >= 0 &&
          ((corner.r - u) / corner.r) ** corner.n + ((corner.r - v) / corner.r) ** corner.n <= 1;
        least = Math.min(least, inside ? away : -away);
      }
    });
    return least;
  };
  const cornersAt = (box: Box) => [
    [box.left, box.top],
    [box.right, box.top],
    [box.right, box.bottom],
    [box.left, box.bottom]
  ];
  const pointsOf = (el: Element, box: Box) => {
    const own = outlineOf(el);
    if (own.every(({ r }) => r < 1)) return cornersAt(box);
    return own.flatMap((corner, i) =>
      curve(corner, 8).map(([x, y]) => [
        i === 0 || i === 3 ? box.left + x : box.right - x,
        i < 2 ? box.top + y : box.bottom - y
      ])
    );
  };
  const drawnPoints = (svg: Element) =>
    [
      ...svg.querySelectorAll<SVGGeometryElement>(
        'path, circle, ellipse, rect, line, polyline, polygon'
      )
    ]
      .filter((mark) => !mark.closest('defs, clipPath, mask') && visible(mark))
      .flatMap((mark) => {
        const matrix = mark.getScreenCTM();
        const length = mark.getTotalLength();
        if (!matrix || !length) return [];
        const half =
          getComputedStyle(mark).stroke === 'none'
            ? 0
            : (parseFloat(getComputedStyle(mark).strokeWidth) * Math.abs(matrix.a)) / 2;
        return Array.from({ length: 17 }, (_, i) => {
          const at = mark.getPointAtLength((length * i) / 16).matrixTransform(matrix);
          return [
            [at.x - half, at.y],
            [at.x + half, at.y],
            [at.x, at.y - half],
            [at.x, at.y + half]
          ];
        }).flat();
      });

  const masked = (el: Element, box: Box, outer: Element) => {
    for (let up = el.parentElement; up && up !== outer; up = up.parentElement) {
      if (!clips(up) || radiusOf(up) < 4) continue;
      const at = up.getBoundingClientRect();
      if (box.left - at.left <= 1 && at.right - box.right <= 1) return true;
    }
    return false;
  };
  for (const { el, box: cutBox, kind, text, scrolls, rolls } of inks) {
    if (scrolls || rolls || el.matches('[data-handle], [data-reticle-skip]')) continue;
    const box = kind === 'shape' && styleOf(el).clipPath !== 'none' ? paintedBox(el) : cutBox;
    const outer = ground(kind === 'text' ? el : el.parentElement);
    if (!outer || radiusOf(outer) < 4) continue;
    if (el.closest(LAYER) !== outer.closest(LAYER) || masked(el, box, outer)) continue;
    const at = outer.getBoundingClientRect();
    const size = Math.min(at.right - at.left, at.bottom - at.top);
    const own = kind !== 'text' && (isPainted.has(el) || el.matches('img, canvas, video'));
    if (kind === 'control' && !own) continue;
    const loose =
      own &&
      styleOf(el).position === 'absolute' &&
      (box.left < at.left - 1 ||
        box.right > at.right + 1 ||
        box.top < at.top - 1 ||
        box.bottom > at.bottom + 1);
    if (loose) continue;
    let follows = false;
    if (own && Math.min(box.right - box.left, box.bottom - box.top) > 4) {
      const outerRadii = cornersOf(outer);
      const radii = cornersOf(el);
      const half = Math.min(box.right - box.left, box.bottom - box.top) / 2;
      const round =
        fullyRound(el) &&
        (Math.abs(box.right - box.left - (box.bottom - box.top)) <= 1 ||
          el.matches(`${CONTROL}, .ui-badge`));
      follows = true;
      cornersAt(box).forEach((point, i) => {
        if (!outerRadii[i]) return;
        const [u, v] = inset(at, point, i);
        if (u >= outerRadii[i] - 0.5 && v >= outerRadii[i] - 0.5) return;
        if (u > 12 || v > 12 || u < -0.5 || v < -0.5) {
          if (u < outerRadii[i] && v < outerRadii[i]) follows = false;
          return;
        }
        if (clips(outer) && u <= 1.5 && v <= 1.5) return;
        const most = Math.min(half, Math.max(0, outerRadii[i] - Math.min(u, v)));
        const least = Math.min(half, Math.max(0, outerRadii[i] - Math.max(u, v)));
        if (radii[i] <= Math.max(most, Math.min(half, FLOOR)) + 2 && radii[i] >= least - 2) return;
        follows = false;
        if (!round)
          add(
            'concentric-corner',
            el,
            `radius ${px(radii[i])} at ${px(u)} by ${px(v)} inside ${selector(outer)} with ${px(outerRadii[i])}, expected ${px(least)}${most - least > 0.5 ? ` to ${px(most)}` : ''}`
          );
      });
    }
    if (follows || size < 20) continue;
    if (
      clips(outer) &&
      kind !== 'text' &&
      cornersAt(box).some((point, i) => inset(at, point, i).every((side) => side <= 1.5))
    )
      continue;
    let gap = clearance(outer, own ? pointsOf(el, box) : cornersAt(box));
    if (gap < 3.5 && el.matches('svg')) gap = clearance(outer, drawnPoints(el));
    const badge =
      el.matches('svg') &&
      size <= 24 &&
      fullyRound(outer) &&
      Math.abs(box.left - at.left - (at.right - box.right)) <= 1;
    if (badge && gap >= 2) continue;
    if (gap < 3.5)
      add(
        'curve-clearance',
        el,
        `${text ? `${words(text)} is ` : ''}${gap < 0 ? `${px(-gap)} outside` : `${px(gap)} from`} the curve of ${selector(outer)}`
      );
  }

  const seen = (el: Element) => {
    const tail = el.nextElementSibling;
    const kept = el.parentElement?.matches('.mt') ? (tail?.textContent?.trim().length ?? 0) : 0;
    const style = styleOf(el);
    const text = el.textContent!.trim();
    const box = el.getBoundingClientRect();
    const clamp = style.webkitLineClamp !== 'none';
    const edge = box.right - (parseFloat(style.paddingRight) || 0);
    const pen = document.createElement('canvas').getContext('2d')!;
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const limit = clamp ? edge + 1 : edge - pen.measureText('…').width + 0.5;
    let total = 0;
    let shown = 0;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walk.nextNode()) {
      const node = walk.currentNode as Text;
      for (let i = 0; i < node.data.length; i++) {
        if (/\s/.test(node.data[i])) continue;
        total++;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const at = range.getBoundingClientRect();
        if (at.width && at.right <= limit && (!clamp || at.bottom <= box.bottom + 2)) shown++;
      }
    }
    return { text, total: total + kept, shown: shown + kept };
  };
  for (const el of all) {
    const style = styleOf(el);
    const clamp = style.webkitLineClamp !== 'none';
    if (clamp) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
    } else if (
      style.textOverflow !== 'ellipsis' ||
      style.overflowX === 'visible' ||
      el.scrollWidth <= el.clientWidth + 1
    )
      continue;
    if (!el.textContent?.trim() || el.matches('input, select, textarea')) continue;
    if (el.clientWidth <= 1 || !cut(el, el.getBoundingClientRect(), false)) continue;
    if (!!el.closest('nav ol > li:not(:last-child) a[href]') && el.clientWidth >= 20) continue;
    const { text, total, shown } = seen(el);
    if (shown < total && shown < Math.min(READABLE, Math.max(4, total * 0.4)))
      add(
        'stub-truncation',
        el,
        `${words(text)} shows ${shown} of ${total} characters (${Math.round((shown / total) * 100)}%) in ${px(el.clientWidth)}`
      );
  }

  const statusNames = [...(window.guard.names ??= rootNames(document))].filter((name) =>
    /^--(status-|danger-text|material-soft-(error|warning|success|info))/.test(name)
  );
  function rootNames(doc: Document) {
    const names = new Set<string>();
    const read = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule)
          for (const name of rule.style) if (name.startsWith('--')) names.add(name);
        if ('cssRules' in rule) read(rule.cssRules as CSSRuleList);
      }
    };
    for (const sheet of doc.styleSheets) read(sheet.cssRules);
    return names;
  }
  const TEXT_FIELD = 'input:not([type=checkbox], [type=radio], [type=range]), textarea, select';
  const isField = (el: Element) =>
    el.matches(`${TEXT_FIELD}, .ui-textbox`) ||
    !!el.querySelector(`:scope > :is(${TEXT_FIELD}), :scope > * > textarea`) ||
    !!el.parentElement?.parentElement?.querySelector(`:scope > input`);
  const isChoice = (el: Element) => {
    const { width, height } = el.getBoundingClientRect();
    return (
      Math.max(width, height) <= 24 &&
      (el.matches('[type=checkbox], [type=radio]') ||
        !!el.closest('label')?.querySelector('[type=checkbox], [type=radio]') ||
        fullyRound(el))
    );
  };
  const isHandle = (el: Element) => {
    const { width, height } = el.getBoundingClientRect();
    return (
      Math.abs(width - height) < 1 &&
      fullyRound(el) &&
      !!(
        el.closest('[role="slider"]') ||
        el.parentElement?.parentElement?.parentElement?.querySelector(
          '[role="slider"], [type="range"]'
        )
      )
    );
  };
  const spins = (style: CSSStyleDeclaration) =>
    style.animationIterationCount === 'infinite' &&
    new Set(
      (['Top', 'Right', 'Bottom', 'Left'] as const).map((side) => style[`border${side}Color`])
    ).size > 1;
  const solidUnder = (el: Element) => {
    for (let up = el.parentElement; up; up = up.parentElement) {
      const color = rgba(styleOf(up).backgroundColor);
      if (color[3] > 250 && up.contains(el)) return color;
    }
    return token(el, '--bg-app');
  };
  const scopes = new Map<
    Element,
    {
      border: number[];
      field: number[][];
      choice: number[][];
      focus: number[][];
      status: number[][];
    }
  >();
  const scopeOf = (el: Element) => {
    const at = el.closest('[data-scheme], [data-material]') ?? document.documentElement;
    let scope = scopes.get(at);
    if (!scope)
      scopes.set(
        at,
        (scope = {
          border: token(at, '--border-default'),
          field: ['--control-edge', '--control-edge-strong'].map((name) => token(at, name)),
          choice: ['--control-ring', '--control-ring-hover'].map((name) => token(at, name)),
          focus: ['--focus-ring', '--focus-ring-color'].map((name) => token(at, name)),
          status: statusNames.map((name) => token(at, name)).filter((color) => color[3] > 5)
        })
      );
    return scope;
  };
  const FOCUSED = ':focus-visible, [class*="focus-ring"], .show-focus, .show-focus-within';
  const isFocused = (el: Element) =>
    el.matches(FOCUSED) ||
    !!el.closest('.show-focus, .show-focus-within') ||
    !!el.parentElement?.parentElement?.querySelector(':scope > input:focus-visible');
  const isStatus = (el: Element) => {
    if (el.matches('[data-error]') || el.querySelector('[aria-invalid="true"]')) return true;
    for (let up: Element | null = el, step = 0; up && step < 3; up = up.parentElement, step++) {
      if (up.matches('[data-tone], [data-status], [role="status"], [role="alert"]')) return true;
      if (up.matches('[aria-invalid="true"]')) return true;
      if ([...up.classList].some((name) => /badge|status|alert|error|warn|danger|tone/.test(name)))
        return true;
    }
    return false;
  };
  for (const el of all) {
    if (!(el instanceof HTMLElement) || el.matches('[data-reticle-skip]')) continue;
    const beneath = ground(el.parentElement);
    const under = beneath ? rgba(styleOf(beneath).backgroundColor) : token(el, '--bg-app');
    const allowed = scopeOf(el);
    const parts: [string, CSSStyleDeclaration][] = [['', styleOf(el)]];
    for (const pseudo of ['::before', '::after']) {
      const style = getComputedStyle(el, pseudo);
      if (style.content !== 'none' && style.content !== 'normal' && style.opacity !== '0')
        parts.push([pseudo, style]);
    }
    for (const [pseudo, style] of parts)
      for (const { width, color, kind } of rings(style)) {
        if (width < 0.9 || width > 3.1) continue;
        const own = rgba(color);
        if (alike(own, allowed.border, under) || near(own, under)) continue;
        if (near(own, rgba(style.backgroundColor))) continue;
        if (alike(own, solidUnder(el), under)) continue;
        if (isFocused(el) && allowed.focus.some((one) => near(own, one))) continue;
        if (isField(el) && allowed.field.some((one) => near(own, one))) continue;
        if (isChoice(el) && allowed.choice.some((one) => near(own, one))) continue;
        if (isHandle(el) && near(own, [255, 255, 255, 255])) continue;
        if (spins(style)) continue;
        if (isStatus(el) && allowed.status.some((one) => near(own, one))) continue;
        found.push({
          check: 'stray-outline',
          at: selector(el) + pseudo,
          detail: `${px(width)} ${kind} in rgba(${own.slice(0, 3).join(', ')}, ${(own[3] / 255).toFixed(2)}), the border token is rgba(${allowed.border.slice(0, 3).join(', ')}, ${(allowed.border[3] / 255).toFixed(2)})`
        });
        break;
      }
  }

  const layerOf = (el: Element) => {
    for (let up: Element | null = el; up && up !== root; up = up.parentElement) {
      if (up.matches(LAYER)) return up;
      const { position } = styleOf(up);
      if (/^(fixed|sticky)$/.test(position)) return up;
      if (position === 'absolute' && up.matches('[data-material]')) return up;
    }
    return null;
  };
  const faded = (el: Element) => {
    for (let up: Element | null = el; up && up !== root; up = up.parentElement)
      if (styleOf(up).maskImage !== 'none') return true;
    return false;
  };
  const parts = inks
    .filter(
      ({ el, kind, text }) =>
        (kind === 'control' || (kind === 'text' && text)) &&
        !el.closest('[aria-hidden="true"], pre') &&
        !(
          kind === 'control' &&
          !el.textContent?.trim() &&
          !el.querySelector('svg, img') &&
          el.matches('a, button') &&
          styleOf(el).position === 'absolute'
        )
    )
    .sort((a, b) => a.box.top - b.box.top);
  for (let i = 0; i < parts.length; i++) {
    const a = parts[i];
    for (let j = i + 1; j < parts.length && parts[j].box.top < a.box.bottom - 1.5; j++) {
      const b = parts[j];
      const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
      const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
      if (x <= 1.5 || y <= 1.5) continue;
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const within = (one: Box, two: Box) =>
        one.left >= two.left - 1 &&
        one.right <= two.right + 1 &&
        one.top >= two.top - 1 &&
        one.bottom <= two.bottom + 1;
      const covers = (one: Ink, two: Ink) =>
        one.kind === 'control' &&
        within(two.box, one.box) &&
        (two.kind === 'control' || !one.el.textContent?.trim());
      if (covers(a, b) || covers(b, a)) continue;
      const label =
        a.el.closest('label') !== null && a.el.closest('label') === b.el.closest('label');
      const field = [a.el, b.el].some((el) => el.matches('input, textarea, select'));
      if ((label || field) && (within(a.box, b.box) || within(b.box, a.box))) continue;
      if (layerOf(a.el) !== layerOf(b.el)) continue;
      if (faded(a.el) || faded(b.el)) continue;
      add(
        'overlap',
        a.el,
        `${words(a.text || a.el.textContent || '')} overlaps ${selector(b.el)} ${words(b.text || b.el.textContent || '')} by ${px(x)} by ${px(y)}`
      );
    }
  }

  const depth = new Map<Element, { top: number; bottom: number }>();
  for (const { el, box, kind } of inks)
    for (
      let up: Element | null = kind === 'text' ? el : el.parentElement;
      up && up !== root;
      up = up.parentElement
    ) {
      const at = depth.get(up);
      if (!at) depth.set(up, { top: box.top, bottom: box.bottom });
      else {
        at.top = Math.min(at.top, box.top);
        at.bottom = Math.max(at.bottom, box.bottom);
      }
    }
  const spare = (el: Element) => {
    const ink = depth.get(el);
    if (!ink) return null;
    const style = styleOf(el);
    const box = el.getBoundingClientRect();
    return {
      below: box.bottom - parseFloat(style.paddingBottom) - ink.bottom,
      above: ink.top - box.top - parseFloat(style.paddingTop)
    };
  };
  const centred = (el: Element) => {
    const { bottom } = el.getBoundingClientRect();
    let region: Element | undefined = el;
    for (let step = 0; step < 4 && region; step++) {
      region = [...region.children]
        .reverse()
        .find((child) => depth.has(child) && bottom - child.getBoundingClientRect().bottom <= 24);
      if (!region) return false;
      const ink = depth.get(region)!;
      const box = region.getBoundingClientRect();
      const [above, below] = [ink.top - box.top, box.bottom - ink.bottom];
      if (below > 8 && Math.abs(above - below) <= 4) return true;
    }
    return false;
  };
  const isCard = (el: Element) => {
    const { width, height } = el.getBoundingClientRect();
    return (
      width >= 160 &&
      height >= 96 &&
      radiusOf(el) >= 16 &&
      !el.matches(CONTROL) &&
      !el.matches('[data-screen], [data-stage], img, canvas') &&
      !el.closest('pre')
    );
  };
  const plotIn = (el: Element) =>
    [...el.querySelectorAll('svg, canvas, [class*="chart"], [class*="plot"]')].find((mark) => {
      const { width, height } = mark.getBoundingClientRect();
      return width >= 120 && height >= 40 && visible(mark);
    });
  const stretchedBy = (el: Element) => {
    const box = el.getBoundingClientRect();
    let stretched = false;
    for (
      let cell: Element = el, step = 0;
      cell.parentElement && step < 3 && !stretched;
      cell = cell.parentElement, step++
    ) {
      const { display, flexDirection } = styleOf(cell.parentElement);
      const row = /grid/.test(display) || (/flex/.test(display) && flexDirection.startsWith('row'));
      const own = cell.getBoundingClientRect();
      if (own.bottom - box.bottom > 2) break;
      if (!row) continue;
      stretched = [...cell.parentElement.children].some((beside) => {
        if (beside === cell) return false;
        const at = beside.getBoundingClientRect();
        const ink = depth.get(beside);
        return (
          (Math.abs(at.top - own.top) <= 2 || at.top >= own.top + 24) &&
          Math.abs(at.bottom - own.bottom) <= 2 &&
          !!ink &&
          at.bottom - ink.bottom < box.bottom - (depth.get(el)?.bottom ?? 0) - 8
        );
      });
    }
    return stretched;
  };
  for (const el of painted) {
    if (!isCard(el)) continue;
    const gap = spare(el);
    if (!gap || gap.below < 24 || Math.abs(gap.below - gap.above) <= 4) continue;
    if (centred(el)) continue;
    const box = el.getBoundingClientRect();
    const stretched = stretchedBy(el);
    const plot = plotIn(el);
    if (stretched && !plot) continue;
    add(
      'dead-space',
      el,
      stretched
        ? `${selector(plot!)} stays ${px(plot!.getBoundingClientRect().height)} high and leaves ${px(gap.below)} empty in a stretched ${px(box.height)} card`
        : `${px(gap.below)} empty below the last child of a ${px(box.height)} card`
    );
  }

  found.push(
    ...window.guard.doubled(
      all.filter((el) => el instanceof HTMLElement),
      styleOf
    )
  );

  const contents = new Map<Element, Box>();
  const widen = (known: Map<Element, Box>, up: Element, { left, top, right, bottom }: Box) => {
    const at = known.get(up);
    if (!at) known.set(up, { left, top, right, bottom });
    else {
      at.left = Math.min(at.left, left);
      at.right = Math.max(at.right, right);
      at.top = Math.min(at.top, top);
      at.bottom = Math.max(at.bottom, bottom);
    }
  };
  const covers = (box: Box, up: Element) => {
    const at = up.getBoundingClientRect();
    return (
      box.left <= at.left + 2 &&
      box.right >= at.right - 2 &&
      (box.top <= at.top + 2 || box.bottom >= at.bottom - 2)
    );
  };
  const rowsIn = (card: Element) => {
    const held = new Map<Element, Box>();
    for (const el of card.querySelectorAll(CONTROL))
      if (visible(el) && !el.parentElement!.closest(CONTROL))
        widen(held, card, el.getBoundingClientRect());
    return held.get(card);
  };
  for (const { el, box, kind, scrolls, rolls } of inks) {
    if (kind === 'control' && !isPainted.has(el)) continue;
    if (kind === 'shape' && (el.textContent?.trim() || box.right - box.left <= 2)) continue;
    for (
      let up: Element | null = kind === 'text' ? el : el.parentElement;
      up && up !== root;
      up = up.parentElement
    ) {
      if ((scrolls || rolls) && /auto|scroll/.test(styleOf(up).overflowY + styleOf(up).overflowX))
        break;
      if (kind !== 'text' && covers(box, up)) continue;
      widen(contents, up, box);
    }
  }
  for (const bar of root.querySelectorAll('[role="progressbar"], [role="meter"]')) {
    if (!visible(bar)) continue;
    const box = bar.getBoundingClientRect();
    for (let up = bar.parentElement; up && up !== root; up = up.parentElement)
      if (contents.has(up)) widen(contents, up, box);
  }
  const lineBox = (el: Element, box: Box): Box => {
    if (styleOf(el).display !== 'inline') return box;
    const slack = (parseFloat(styleOf(el).lineHeight) - (box.bottom - box.top)) / 2 || 0;
    const { left, top, right, bottom } = box;
    return slack > 0 ? { left, right, top: top - slack, bottom: bottom + slack } : box;
  };
  const inSlot = (el: Element, card: Element): Box => {
    let box: Box = el.getBoundingClientRect();
    for (let up = el.parentElement; up && up !== card; up = up.parentElement) {
      const at = up.getBoundingClientRect();
      if (at.width > SLOT || at.height > SLOT || up.matches(CONTROL)) break;
      box = at;
    }
    return box;
  };
  const laidIn = (card: Element) => {
    const frame = card.getBoundingClientRect();
    const held = new Map<Element, Box>();
    const walk = (up: Element) => {
      for (const el of up.children) {
        const style = styleOf(el);
        if (
          style.display === 'none' ||
          (style.position === 'absolute' && el.getBoundingClientRect().height <= 8) ||
          (style.position === 'absolute' &&
            (style.visibility === 'hidden' || style.opacity === '0')) ||
          el.matches(LAYER)
        )
          continue;
        if (style.position === 'fixed' || el.matches('.sr-only')) continue;
        const at = el.getBoundingClientRect();
        const thin = at.width <= 2 || at.height <= 2;
        const wide = at.width > frame.width * 0.8 && at.height > frame.height * 0.8;
        const words = [...el.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim()
        );
        if ((thin && clips(el)) || at.top >= frame.bottom) continue;
        const own = el.matches('[role="progressbar"], [role="meter"], .empty')
          ? at
          : el.matches('svg, img, canvas, video')
            ? inSlot(el, card)
            : el.matches('[data-bone]') && up.getBoundingClientRect().height <= 32
              ? up.getBoundingClientRect()
              : words
                ? lineBox(el, at)
                : el.matches(CONTROL) && (at.width <= frame.width * 0.8 || at.height <= 48)
                  ? at
                  : isPainted.has(el) && !wide
                    ? at
                    : null;
        const bleeds =
          at.left < frame.left - 2 || at.right > frame.right + 2 || at.top < frame.top - 2;
        if (own && bleeds && el.matches('img, canvas, video, [aria-hidden="true"]')) continue;
        if (own && !thin) widen(held, card, own);
        else if (/auto|scroll/.test(style.overflowX + style.overflowY))
          widen(
            held,
            card,
            el.scrollHeight > el.clientHeight + 1 && up !== card ? up.getBoundingClientRect() : at
          );
        else if (!el.matches('svg')) walk(el);
      }
    };
    walk(card);
    return held.get(card);
  };
  for (const el of painted) {
    const box = el.getBoundingClientRect();
    if (box.width < 160 || box.height < 56 || radiusOf(el) < 12) continue;
    if (
      el.matches(CONTROL) ||
      el.matches('[data-screen], [data-stage], [data-specimen], pre, img, canvas')
    )
      continue;
    if (el.closest('[data-asymmetric]') || fullyRound(el)) continue;
    const ink = contents.get(el);
    if (!ink) continue;
    const style = styleOf(el);
    const from = (inner: Box) => ({
      top: inner.top - box.top,
      bottom: box.bottom - inner.bottom,
      left: inner.left - box.left,
      right: box.right - inner.right
    });
    const gaps = from(ink);
    const set = from(laidIn(el) ?? ink);
    const uneven = (a: 'top' | 'left', b: 'bottom' | 'right') =>
      add('uneven-padding', el, `${px(gaps[a])} at the ${a} and ${px(gaps[b])} at the ${b}`);
    const title = el.querySelector('h1, h2, h3, [role="heading"]');
    const titled = title ? from(lineBox(title, title.getBoundingClientRect())).top : -1;
    const past = (...sides: number[]) => sides.some((gap) => gap < -4);
    const even = (a: 'top' | 'left', b: 'bottom' | 'right') =>
      [
        [gaps[a], gaps[b]],
        [set[a], set[b]],
        [gaps[a], set[b]],
        [set[a], gaps[b]]
      ].some(([one, other]) => Math.abs(one - other) <= 4) ||
      (a === 'top' && titled >= set.top && Math.abs(titled - set.bottom) <= 4);
    const inset = ({ left, right, bottom }: Box) =>
      Math.max(left, right, bottom) - Math.min(left, right, bottom) <= 2;
    const rows = rowsIn(el);
    const tray = (set.bottom < gaps.top && inset(set)) || (!!rows && inset(from(rows)));
    if (
      !tray &&
      !even('top', 'bottom') &&
      !past(gaps.top, gaps.bottom) &&
      !centred(el) &&
      !(gaps.bottom > gaps.top && stretchedBy(el))
    )
      uneven('top', 'bottom');
    const ragged = gaps.right > gaps.left && gaps.right > parseFloat(style.paddingRight) + 4;
    if (!even('left', 'right') && !past(gaps.left, gaps.right) && !ragged) uneven('left', 'right');
  }

  if (screen) {
    const stage = document.querySelector('[data-screen]');
    const frame = stage?.querySelector('main') ?? stage;
    const nav = [...(frame?.querySelectorAll('nav, [role="tablist"]') ?? [])].find(
      (el) => visible(el) && el.querySelectorAll('a, button').length > 1 && !el.closest('header')
    );
    const heading =
      nav &&
      [...frame!.querySelectorAll('h1, h2, h3, [role="heading"]')].find(
        (el) =>
          visible(el) &&
          !nav.contains(el) &&
          !el.closest('.empty') &&
          nav.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
      );
    const top = heading?.getBoundingClientRect().top ?? 0;
    const started = inks.some(
      ({ el, box, text }) =>
        !!nav &&
        !!text &&
        box.top < 600 &&
        !nav.contains(el) &&
        nav.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    if (heading && top > 600 && !started)
      add(
        'below-fold',
        heading,
        `${words(heading.textContent!)} starts at ${px(top)}, below 600px`
      );
  }

  const wide = document.documentElement.clientWidth;
  for (const { el, box, kind, scrolls, text } of inks) {
    if (kind === 'shape' || scrolls || el.closest('[aria-hidden="true"]:not(svg)')) continue;
    if (kind === 'mark' && box.right - box.left > wide - 16) continue;
    if (kind === 'control' && box.right - box.left > wide - 16) continue;
    if (kind === 'control' && !isPainted.has(el)) continue;
    const side = Math.min(box.left, wide - box.right);
    const label = words(text || el.getAttribute('aria-label') || el.textContent || '');
    if (side < 7.5)
      add(
        'edge-inset',
        el,
        `${label} is ${px(side)} from the ${box.left < wide - box.right ? 'left' : 'right'} edge of the viewport`
      );
    if (box.top < -1)
      add('edge-inset', el, `${label} is cut ${px(-box.top)} by the top of the viewport`);
  }
  return found;
}
