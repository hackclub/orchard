import { expect, test } from '@playwright/test';

const SIZES = [32, 48, 96];
const APPLE = [1.52866483, 1.08849323, 0.86840689, 0.63149399, 0.074911, 0.37282392, 0.16905899];

function applePath(size: number) {
  const [a, b, c, d, e, f, g] = APPLE.map((k) => k * size * 0.2237);
  const corners = [
    (x: number, y: number) => `${x} ${y}`,
    (x: number, y: number) => `${y} ${size - x}`,
    (x: number, y: number) => `${size - x} ${size - y}`,
    (x: number, y: number) => `${size - y} ${x}`
  ];
  const drawn = corners.map(
    (at, i) =>
      `${i ? 'L' : 'M'}${at(a, 0)}C${at(b, 0)} ${at(c, 0)} ${at(d, e)}` +
      `C${at(f, g)} ${at(g, f)} ${at(e, d)}C${at(0, c)} ${at(0, b)} ${at(0, a)}`
  );
  return `${drawn.join('')}Z`;
}

test('an icon is the shape of an app icon, in every browser', async ({ page }) => {
  await page.goto('/corners');
  const wrong = await page.evaluate(
    async (shapes) => {
      const url = getComputedStyle(document.documentElement)
        .getPropertyValue('--squircle')
        .match(/url\(["']?(.*?)["']?\)/s)![1];
      const image = new Image();
      image.src = url.replaceAll('\\', '');
      await image.decode();
      const filled = (size: number, paint: (context: CanvasRenderingContext2D) => void) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size * 4;
        const context = canvas.getContext('2d')!;
        context.scale(4, 4);
        paint(context);
        return context.getImageData(0, 0, size * 4, size * 4).data;
      };
      return shapes.map(({ size, path }) => {
        const ours = filled(size, (context) => context.drawImage(image, 0, 0, size, size));
        const apple = filled(size, (context) => context.fill(new Path2D(path)));
        let off = 0;
        for (let i = 3; i < ours.length; i += 4) off += Math.abs(ours[i] - apple[i]) / 255;
        return off / (ours.length / 4);
      });
    },
    SIZES.map((size) => ({ size, path: applePath(size) }))
  );
  for (const share of wrong) expect(share).toBeLessThan(0.01);
});

test('every icon on the page is cut by that shape, in every browser', async ({ page }) => {
  await page.goto('/components/shell/icon-tile');
  const cut = () =>
    page
      .locator('main *')
      .evaluateAll(
        (all) => all.filter((el) => getComputedStyle(el).maskImage.includes('svg')).length
      );
  await expect.poll(cut).toBeGreaterThan(3);
});

test('cards and controls keep their radius with or without soft corners', async ({ page }) => {
  await page.goto('/components/content/card');
  const found = await page.evaluate(() => {
    const soft = CSS.supports('corner-shape', 'superellipse(2)');
    const card = document.querySelector('main [data-surface="card"]')!;
    const button = [...document.querySelectorAll<HTMLElement>('main button')].find(
      (el) => el.offsetHeight > 20 && el.innerText.trim()
    )!;
    const px = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius);
    return {
      soft,
      scale: Number(getComputedStyle(card).getPropertyValue('--corner-scale')),
      card: px(card),
      round: px(button) >= button.offsetHeight / 2 - 0.5
    };
  });
  expect(found.scale).toBe(found.soft ? 1.58 : 1);
  expect(found.card).toBeCloseTo(12 * found.scale, 1);
  expect(found.round).toBe(true);
});
