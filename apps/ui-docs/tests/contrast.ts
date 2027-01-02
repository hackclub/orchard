import type { Page } from '@playwright/test';

export type Low = { at: string; ratio: number; need: number; ink: string; ground: string };

const BARE = `*, *::before, *::after {
  transition: none !important; animation: none !important; caret-color: transparent !important;
  -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important;
}
::placeholder { color: transparent !important; }
svg:not([data-large]) { visibility: hidden !important; }
.dot > .core { background: transparent !important; }`;

const CHOICE = 'input[type="checkbox"], .opt > .dot, .card-head > .dot, [role="switch"]';
const DIMMED =
  '.button:disabled, .ui-textbox:disabled, .ui-textbox[data-disabled], .trigger:disabled, .select:disabled, .select:disabled + .chev, .seg--disabled, .seg .opt:disabled, .seg .opt[aria-disabled="true"], .row--disabled';
const INVALID =
  '[aria-invalid="true"]:not([role="switch"], [role="radiogroup"], [type="checkbox"])';

export async function lowContrast(page: Page): Promise<Low[]> {
  await page.evaluate(
    async ([choice, invalid, dimmed]) => {
      const high =
        document.documentElement.classList.contains('contrast-high') ||
        matchMedia('(prefers-contrast: more)').matches;
      const exact = (el: Element) => !high && el.closest('[data-pinned]') !== null;
      const brief = () =>
        document
          .getAnimations()
          .filter((one) => Number(one.effect!.getComputedTiming().endTime) < 2000);
      for (let round = 0; round < 5; round++) {
        await Promise.allSettled(brief().map((one) => one.finished));
        await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
        if (!brief().length) break;
      }
      type Mark = { at: string; ink: number[]; box: number[]; need: number; edge?: boolean };
      const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
      const known = new Map<string, number[]>();
      const read = (color: string) => {
        let found = known.get(color);
        if (!found) {
          pen.clearRect(0, 0, 1, 1);
          pen.fillStyle = color;
          pen.fillRect(0, 0, 1, 1);
          const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
          found = [r, g, b, a / 255];
          known.set(color, found);
        }
        return found;
      };
      const faded = (el: Element | null) => {
        let opacity = 1;
        for (let up = el; up; up = up.parentElement)
          opacity *= Number(getComputedStyle(up).opacity);
        return opacity;
      };
      const nameOf = (el: Element) => {
        const parts: string[] = [];
        for (let up: Element | null = el; up && parts.length < 4; up = up.parentElement) {
          const [kind] = [...up.classList].filter((name) => !name.startsWith('s-'));
          parts.unshift(up.localName + (kind ? `.${kind}` : ''));
        }
        return `${parts.join(' > ')} "${(el.textContent ?? '').trim().slice(0, 24)}"`;
      };
      const shown = (el: Element) =>
        !exact(el) &&
        !el.closest('[inert], [aria-hidden="true"]:not(svg):not(svg *), [data-decorative]') &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const cut = (el: Element, box: DOMRect) => {
        const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
        const reach = Math.max(box.width, box.height) <= 12 ? box.height / 2 : 0;
        for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
          if (getComputedStyle(up).overflow === 'visible') continue;
          const at = up.getBoundingClientRect();
          if (x < at.left + reach || x > at.right - reach) return true;
          if (y < at.top + reach || y > at.bottom - reach) return true;
        }
        return false;
      };
      const covered = (el: Element, box: DOMRect) => {
        const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
        const pinned = (top: Element) => {
          for (let up: Element | null = top; up && !up.contains(el); up = up.parentElement)
            if (/^(sticky|fixed|absolute)$/.test(getComputedStyle(up).position)) return true;
          return false;
        };
        const over = document.elementsFromPoint(x, y);
        const at = over.indexOf(el);
        if (over.length === 0)
          return [...document.querySelectorAll('.toolbar')].some((bar) => {
            const on = bar.getBoundingClientRect();
            const within = x >= on.left && x <= on.right && y >= on.top && y <= on.bottom;
            return within && !bar.contains(el) && pinned(bar);
          });
        return over
          .slice(0, Math.max(at, 0))
          .some((one) => !el.contains(one) && one.closest('.toolbar') && pinned(one));
      };
      document.querySelectorAll('svg').forEach((svg) => {
        if (svg.getBoundingClientRect().width > 32) svg.setAttribute('data-large', '');
      });
      const marks: Mark[] = [];
      const inside = (el: Element, box: DOMRect) => {
        if (getComputedStyle(el).overflowX === 'visible') return box;
        const at = el.getBoundingClientRect();
        const left = Math.max(box.left, at.left);
        return new DOMRect(left, box.top, Math.min(box.right, at.right) - left, box.height);
      };
      const fading = (el: Element, box: DOMRect) => {
        for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
          if (getComputedStyle(up).maskImage === 'none') continue;
          const at = up.getBoundingClientRect();
          if (box.left < at.left + 32 || box.right > at.right - 32)
            return up.scrollWidth > up.clientWidth;
        }
        return false;
      };
      const add = (el: Element, color: string, box: DOMRect, need: number) => {
        if (box.width < 2 || box.height < 2 || cut(el, box) || fading(el, box) || covered(el, box))
          return;
        if (!high && el.closest(dimmed)) return;
        const [r, g, b, a] = read(color);
        marks.push({
          at: nameOf(el),
          ink: [r, g, b, a * faded(el)],
          box: [box.left + scrollX, box.top + scrollY, box.width, box.height],
          need
        });
      };
      const walk = document.createTreeWalker(
        document.querySelector('main, [data-page]')!,
        NodeFilter.SHOW_TEXT
      );
      while (walk.nextNode()) {
        const node = walk.currentNode as Text;
        const el = node.parentElement;
        if (!el || !node.data.trim() || /^(SCRIPT|STYLE|OPTION)$/.test(el.tagName)) continue;
        if (el.closest('svg, .sr-only, .visually-hidden') || !shown(el)) continue;
        if (el.closest('.icon-tile')?.querySelector('img')?.naturalWidth) continue;
        if (el.clientWidth === 1 && el.clientHeight === 1) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const style = getComputedStyle(el);
        if (style.webkitTextFillColor === 'rgba(0, 0, 0, 0)') continue;
        add(el, style.color, inside(el, range.getBoundingClientRect()), 4.5);
      }
      for (const svg of document.querySelectorAll('main svg, [data-page] svg')) {
        const box = svg.getBoundingClientRect();
        if (box.width > 32 || box.width < 8 || !svg.closest('button, a, [role], .ui-badge, .badge'))
          continue;
        const style = getComputedStyle(svg);
        if (!shown(svg) || style.stroke === 'none') continue;
        add(svg, style.stroke, box, 3);
      }
      const live = (el: Element) =>
        !exact(el) &&
        !el.closest('[inert], [data-decorative]') &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      for (const core of document.querySelectorAll('main .dot > .core, [data-page] .dot > .core')) {
        const dot = core.parentElement!;
        const beside =
          dot.closest('figure, li, tr, a, button, .row, .head, .sb') ?? dot.parentElement!;
        if (
          !live(core) ||
          (dot.matches('.dot--warning, .dot--progress') && beside.textContent?.trim())
        )
          continue;
        add(core, getComputedStyle(core).backgroundColor, core.getBoundingClientRect(), 3);
      }
      const bound = (el: Element) => {
        const box = el.getBoundingClientRect();
        if (box.width < 8 || box.height < 8 || cut(el, box)) return;
        const place = [box.left + scrollX, box.top + scrollY, box.width, box.height];
        marks.push({ at: `edge of ${nameOf(el)}`, ink: [], box: place, need: 3, edge: true });
      };
      const plain = (el: Element) => {
        const { boxShadow, borderTopWidth } = getComputedStyle(el);
        return boxShadow === 'none' && parseFloat(borderTopWidth) === 0;
      };
      const main = document.querySelector('main, [data-page]')!;
      for (const el of main.querySelectorAll(choice))
        if (
          live(el) &&
          (high || !el.matches('[role="switch"]:not([aria-checked="true"])')) &&
          !el.closest('label, .switch')?.querySelector(':disabled') &&
          !el.matches(':disabled')
        )
          bound(el);
      for (const el of main.querySelectorAll(invalid)) {
        if (!live(el) || el.matches(':disabled')) continue;
        const cells = el.closest('.code')?.querySelectorAll('.cell');
        if (cells?.length) {
          cells.forEach(bound);
          continue;
        }
        let drawn: Element | null = el;
        for (let i = 0; i < 4 && drawn && plain(drawn); i++) drawn = drawn.parentElement;
        bound(drawn && !plain(drawn) ? drawn : el);
      }
      (window as unknown as { marks: Mark[] }).marks = marks;
    },
    [CHOICE, INVALID, DIMMED] as const
  );
  const style = await page.addStyleTag({ content: BARE });
  const shot = await page.screenshot({ fullPage: true, scale: 'css' });
  await style.evaluate((el: Element) => el.remove());

  return page.evaluate(async (png) => {
    type Mark = { at: string; ink: number[]; box: number[]; need: number; edge?: boolean };
    const { marks } = window as unknown as { marks: Mark[] };
    const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d', {
      willReadFrequently: true
    })!;
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, image.width, image.height);
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const hex = (rgb: number[]) =>
      `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
    const low: { at: string; ratio: number; need: number; ink: string; ground: string }[] = [];
    const pixel = (x: number, y: number) => {
      const at = (Math.round(y) * image.width + Math.round(x)) * 4;
      return [...data.subarray(at, at + 3)];
    };
    const between = (one: number[], two: number[]) => {
      const [a, b] = [light(one), light(two)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    for (const { at, ink, box, need, edge } of marks) {
      const [left, top, width, height] = box;
      if (edge) {
        const [x, y] = [left + width / 2, top + height / 2];
        const sides = [
          (by: number) => pixel(left + by, y),
          (by: number) => pixel(x, top + by),
          (by: number) => pixel(left + width - 1 - by, y),
          (by: number) => pixel(x, top + height - 1 - by)
        ].map((side) => {
          const ground = side(-4);
          return [-1, 0, 1, 2]
            .map((by) => ({
              ratio: between(side(by), ground),
              ink: hex(side(by)),
              ground: hex(ground)
            }))
            .sort((a, b) => b.ratio - a.ratio)[0];
        });
        const [worst] = sides.sort((a, b) => a.ratio - b.ratio);
        if (worst.ratio < need - 0.05)
          low.push({
            at: `${at} at ${box.map(Math.round).join(' ')}`,
            need,
            ...worst,
            ratio: Math.round(worst.ratio * 100) / 100
          });
        continue;
      }
      const found = [0.15, 0.5, 0.85]
        .map((step) => {
          const x = Math.round(left + width * step);
          const y = Math.round(top + height / 2);
          if (x < 0 || y < 0 || x >= image.width || y >= image.height) return null;
          const ground = [
            ...data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)
          ];
          const drawn = ground.map((value, i) => ink[i] * ink[3] + value * (1 - ink[3]));
          return { ratio: between(drawn, ground), ink: hex(drawn), ground: hex(ground) };
        })
        .filter((sample) => sample !== null)
        .sort((a, b) => a.ratio - b.ratio);
      const [worst] = found;
      if (worst && worst.ratio < need - 0.05)
        low.push({
          at: `${at} at ${box.map(Math.round).join(' ')}`,
          need,
          ...worst,
          ratio: Math.round(worst.ratio * 100) / 100
        });
    }
    return low;
  }, shot.toString('base64'));
}

export async function force(page: Page, selector: string, states: string[]) {
  const link = await page.context().newCDPSession(page);
  await link.send('DOM.enable');
  await link.send('CSS.enable');
  const { root } = await link.send('DOM.getDocument', { depth: 0 });
  const { nodeIds } = await link.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
  for (const nodeId of nodeIds)
    await link.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: states });
  return { count: nodeIds.length, release: () => link.detach() };
}

export async function faintRings(page: Page, seen: Set<string>): Promise<string[]> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const picks = await page.evaluate(
    (known) => {
      const kinds = new Set(known);
      const main = document.querySelector('main, [data-page]')!;
      const fresh: string[] = [];
      main
        .querySelectorAll<HTMLElement>(
          'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex="0"]'
        )
        .forEach((el, i) => {
          const box = el.getBoundingClientRect();
          if (
            box.width < 4 ||
            box.height < 4 ||
            el.matches(':disabled, .show-focus') ||
            el.closest('[inert]')
          )
            return;
          if (el.matches('.bar > .field, .search > .field')) return;
          if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
          let ground = '';
          for (let up = el.parentElement; up && !ground; up = up.parentElement) {
            const { backgroundColor, backgroundImage } = getComputedStyle(up);
            if (backgroundImage !== 'none') ground = 'image';
            else if (!/^rgba\(.*, 0\)$|transparent/.test(backgroundColor)) ground = backgroundColor;
          }
          const names = (at: Element | null) =>
            [...(at?.classList ?? [])].filter((name) => !name.startsWith('s-')).join('.');
          const kind = `${el.localName}.${names(el)} in ${names(el.parentElement)} on ${ground}`;
          if (kinds.has(kind)) return;
          kinds.add(kind);
          fresh.push(kind);
          el.dataset.ringed = String(i);
        });
      return fresh;
    },
    [...seen]
  );
  picks.forEach((kind) => seen.add(kind));
  const low: string[] = [];
  const { width, height } = page.viewportSize()!;
  await page.keyboard.press('Shift');
  const still = await page.addStyleTag({
    content:
      '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important }'
  });
  for (const [i, target] of (await page.locator('[data-ringed]').elementHandles()).entries()) {
    const box = await target.evaluate((el) => {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      const own = el.getBoundingClientRect();
      const { left, top, width, height } = (
        el.closest('.card, .stepper') ?? el
      ).getBoundingClientRect();
      return { left, top, width, height, need: Math.min(120, own.width + own.height) };
    });
    const x = Math.max(0, Math.floor(box.left - 8));
    const y = Math.max(0, Math.floor(box.top - 8));
    const clip = {
      x,
      y,
      width: Math.min(width, Math.ceil(box.left + box.width + 8)) - x,
      height: Math.min(height, Math.ceil(box.top + box.height + 8)) - y
    };
    if (clip.width < 8 || clip.height < 8) continue;
    const take = async () => (await page.screenshot({ clip, scale: 'css' })).toString('base64');
    const before = await take();
    await target.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    await page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      await frame();
      await frame();
      const brief = document
        .getAnimations()
        .filter(({ effect }) => Number(effect!.getComputedTiming().endTime) < 1000);
      await Promise.allSettled(brief.map((one) => one.finished));
    });
    const after = await take();
    await target.evaluate((el) => (el as HTMLElement).blur());
    const strong = await page.evaluate(
      async (shots) => {
        const [a, b] = await Promise.all(
          shots.map(async (png) => {
            const image = await createImageBitmap(
              new Blob([Uint8Array.from(atob(png), (char) => char.charCodeAt(0))])
            );
            const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
            pen.drawImage(image, 0, 0);
            return pen.getImageData(0, 0, image.width, image.height).data;
          })
        );
        const light = (data: Uint8ClampedArray, at: number) =>
          [0.2126, 0.7152, 0.0722].reduce((sum, part, i) => {
            const value = data[at + i] / 255;
            return (
              sum + part * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
            );
          }, 0);
        let count = 0;
        for (let at = 0; at < a.length; at += 4) {
          const [one, two] = [light(a, at) + 0.05, light(b, at) + 0.05];
          if (Math.max(one, two) / Math.min(one, two) >= 2.95) count++;
        }
        return count;
      },
      [before, after]
    );
    if (strong < box.need) low.push(`${picks[i]}: ${strong} px of ${Math.round(box.need)} at 3:1`);
  }
  await still.evaluate((el: Element) => el.remove());
  return low;
}
