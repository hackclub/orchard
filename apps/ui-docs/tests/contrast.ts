import type { Page } from '@playwright/test';

export type Low = { at: string; ratio: number; need: number; ink: string; ground: string };

const BARE = `*, *::before, *::after {
  transition: none !important; animation: none !important; caret-color: transparent !important;
  -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important;
}
::placeholder { color: transparent !important; }
[data-mark-icon] { visibility: hidden !important; }`;

export async function lowContrast(page: Page): Promise<Low[]> {
  await page.evaluate(async () => {
    const brief = () =>
      document
        .getAnimations()
        .filter((one) => Number(one.effect!.getComputedTiming().endTime) < 2000);
    for (let round = 0; round < 5; round++) {
      await Promise.allSettled(brief().map((one) => one.finished));
      await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
      if (!brief().length) break;
    }
    type Mark = { at: string; ink: number[]; box: number[]; need: number };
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
      for (let up = el; up; up = up.parentElement) opacity *= Number(getComputedStyle(up).opacity);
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
      !el.closest('[inert], [aria-hidden="true"]:not(svg):not(svg *), [data-decorative]') &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const cut = (el: Element, box: DOMRect) => {
      const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
      for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
        if (getComputedStyle(up).overflow === 'visible') continue;
        const at = up.getBoundingClientRect();
        if (x < at.left || x > at.right || y < at.top || y > at.bottom) return true;
      }
      return false;
    };
    document.querySelectorAll('svg').forEach((svg) => {
      if (svg.getBoundingClientRect().width <= 32) svg.setAttribute('data-mark-icon', '');
    });
    const marks: Mark[] = [];
    const inside = (el: Element, box: DOMRect) => {
      if (getComputedStyle(el).overflowX === 'visible') return box;
      const at = el.getBoundingClientRect();
      const left = Math.max(box.left, at.left);
      return new DOMRect(left, box.top, Math.min(box.right, at.right) - left, box.height);
    };
    const add = (el: Element, color: string, box: DOMRect, need: number) => {
      if (box.width < 2 || box.height < 2 || cut(el, box)) return;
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
    (window as unknown as { marks: Mark[] }).marks = marks;
  });
  const style = await page.addStyleTag({ content: BARE });
  const shot = await page.screenshot({ fullPage: true, scale: 'css' });
  await style.evaluate((el: Element) => el.remove());

  return page.evaluate(async (png) => {
    type Mark = { at: string; ink: number[]; box: number[]; need: number };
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
    for (const { at, ink, box, need } of marks) {
      const [left, top, width, height] = box;
      const found = [0.15, 0.5, 0.85]
        .map((step) => {
          const x = Math.round(left + width * step);
          const y = Math.round(top + height / 2);
          if (x < 0 || y < 0 || x >= image.width || y >= image.height) return null;
          const ground = [
            ...data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)
          ];
          const drawn = ground.map((value, i) => ink[i] * ink[3] + value * (1 - ink[3]));
          const [a, b] = [light(drawn), light(ground)];
          const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          return { ratio, ink: hex(drawn), ground: hex(ground) };
        })
        .filter((sample) => sample !== null)
        .sort((a, b) => a.ratio - b.ratio);
      const worst = found[Math.floor(found.length / 2)];
      if (worst && worst.ratio < need - 0.05)
        low.push({ at, need, ...worst, ratio: Math.round(worst.ratio * 100) / 100 });
    }
    return low;
  }, shot.toString('base64'));
}
