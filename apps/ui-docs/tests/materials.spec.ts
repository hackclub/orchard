import { expect, type Page } from '@playwright/test';
import { bothThemes, everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const BLUR = { thin: 12, regular: 20, thick: 32, chrome: 24 };
const names = Object.keys(BLUR) as (keyof typeof BLUR)[];

function surfaces(page: Page) {
  return page.locator('main [data-material]').evaluateAll((all) => {
    const context = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true
    })!;
    const paint = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    const probe = document.createElement('i');
    document.body.append(probe);
    const token = (name: string) => {
      probe.style.color = `var(${name})`;
      return paint(getComputedStyle(probe).color);
    };
    const [raised, card, strong] = ['--bg-raised', '--bg-surface', '--border-strong'].map(token);
    probe.remove();
    return all.map((el) => {
      const style = getComputedStyle(el);
      const fill = paint(style.backgroundColor);
      return {
        name: (el as HTMLElement).dataset.material!,
        filter: style.backdropFilter,
        alpha: fill[3] / 255,
        raised: fill.join() === raised.join(),
        card: fill.join() === card.join(),
        strong: paint(style.borderBottomColor).join() === strong.join()
      };
    });
  });
}

async function emulate(page: Page, name: string, value: string) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
  expect(await page.evaluate((query) => matchMedia(query).matches, `(${name}: ${value})`)).toBe(
    true
  );
}

const solid = (dark: boolean) =>
  names.map((name) => {
    const card = !dark || name === 'thick' || name === 'chrome';
    return { name, filter: 'none', alpha: 1, raised: !dark || !card, card, strong: true };
  });

test('each material blurs what is under it', bothThemes, async ({ page, colorScheme }) => {
  const saturation = colorScheme === 'dark' ? 1.5 : 1.8;
  await gotoDocs(page, '/materials');
  const found = await surfaces(page);
  expect(found.map(({ name }) => name)).toEqual(names);
  for (const { name, filter, alpha } of found) {
    expect(filter, name).toBe(`blur(${BLUR[name as keyof typeof BLUR]}px) saturate(${saturation})`);
    expect(alpha, name).toBeGreaterThan(0.5);
    expect(alpha, name).toBeLessThan(1);
  }
});

for (const [name, value, scheme] of [
  ['prefers-reduced-transparency', 'reduce', 'light'],
  ['prefers-reduced-transparency', 'reduce', 'dark'],
  ['prefers-contrast', 'more', 'light'],
  ['prefers-contrast', 'more', 'dark']
]) {
  test(`materials are solid with ${name}: ${value}, ${scheme}`, async ({ page }) => {
    await gotoDocs(page, '/materials');
    await page.evaluate(
      (dark) => document.documentElement.classList.toggle('dark', dark),
      scheme === 'dark'
    );
    await emulate(page, name, value);
    expect(await surfaces(page)).toEqual(solid(scheme === 'dark'));
  });
}

for (const name of ['reduce-transparency', 'contrast-high']) {
  test(`materials are solid with html.${name}`, bothThemes, async ({ page }) => {
    await gotoDocs(page, '/materials');
    await page.evaluate((added) => document.documentElement.classList.add(added), name);
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    expect(await surfaces(page)).toEqual(solid(isDark));
  });
}

test('materials are solid in forced colors', async ({ page }) => {
  await gotoDocs(page, '/materials');
  await page.emulateMedia({ forcedColors: 'active' });
  for (const { name, filter, alpha } of await surfaces(page)) {
    expect({ name, filter, alpha }).toEqual({ name, filter: 'none', alpha: 1 });
  }
});

test('content scrolls under each material', everyMode, async ({ page }) => {
  await gotoDocs(page, '/materials');
  await expectNoOverflow(page);
  for (const name of names) {
    const stage = page.getByRole('region', { name: `${name} over content` });
    const surface = stage.locator('[data-material]');
    await stage.scrollIntoViewIfNeeded();
    const before = (await surface.boundingBox())!;
    await surface.hover();
    await page.mouse.wheel(0, 120);
    await expect.poll(() => stage.evaluate((el) => el.scrollTop)).toBeGreaterThan(60);
    const after = (await surface.boundingBox())!;
    expect(Math.round(after.x), name).toBe(Math.round(before.x));
  }
});

test('the sidebar links to materials', async ({ page }) => {
  await gotoDocs(page, '/');
  await page.getByRole('link', { name: 'Materials', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Materials' })).toBeVisible();
});
