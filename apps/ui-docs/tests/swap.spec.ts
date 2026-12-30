import { expect, test, type Locator, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

type Seen = { moved: string[]; faded: number; past: string[] };

const stageOf = (page: Page) => page.locator('.sheet--stage').first();

async function watch(root: Locator, act: () => Promise<unknown>, time = 1200): Promise<Seen> {
  await root.evaluate((root) => {
    const moved = new Set<string>();
    const faded = new Set<Element>();
    const past = new Set<string>();
    const sizes = new Map<Animation, { from: number; to: number }>();
    const pressed = 'button, a, label, [role="tab"], [role="radio"]';
    const says = (el: Element) =>
      !!el.textContent?.trim() || !!el.closest('svg') || !!el.querySelector('svg');
    let frame = 0;
    const read = () => {
      for (const animation of root.getAnimations({ subtree: true })) {
        const { effect } = animation;
        if (!(effect instanceof KeyframeEffect) || !effect.target) continue;
        if (effect.getTiming().iterations === Infinity) continue;
        const { target } = effect;
        const frames = effect.getKeyframes();
        const names = Object.keys(frames[0] ?? {});
        if (names.includes('opacity')) faded.add(target);
        const name = `${target.tagName} ${target.getAttribute('class')}`;
        if (says(target) && !target.matches(pressed))
          for (const move of ['transform', 'translate', 'scale', 'rotate'])
            if (new Set(frames.map((frame) => frame[move] ?? 'none')).size > 1)
              moved.add(`${name} ${move}`);
        const side = names.find((one) => one === 'width' || one === 'height');
        if (!side) continue;
        const [from, to] = [frames[0], frames.at(-1)!].map((one) => parseFloat(String(one[side])));
        const size = sizes.get(animation) ?? { from, to };
        sizes.set(animation, size);
        const now = parseFloat(getComputedStyle(target)[side as 'width' | 'height']);
        if (now < Math.min(size.from, size.to) - 0.5 || now > Math.max(size.from, size.to) + 0.5)
          past.add(`${name} ${side}`);
      }
      frame = requestAnimationFrame(read);
    };
    read();
    Object.assign(window, {
      e2eSwap: () => {
        cancelAnimationFrame(frame);
        return { moved: [...moved], faded: faded.size, past: [...past] };
      }
    });
  });
  await act();
  await root.page().waitForTimeout(time);
  return root.page().evaluate(() => (window as unknown as { e2eSwap: () => Seen }).e2eSwap());
}

function inPlace({ moved, faded, past }: Seen) {
  expect(faded).toBeGreaterThan(0);
  expect(moved).toEqual([]);
  expect(past).toEqual([]);
}

for (const path of [
  'shell/swap',
  'content/status-badge',
  'metrics/metric',
  'activity/loading-bar',
  'metrics/ring',
  'metrics/capacity-list'
])
  test(`${path.replace('/', ' ')} changes its words in place, without a bounce`, async ({
    page
  }) => {
    await gotoDocs(page, `/components/${path}`);
    const replay = page.getByRole('button', { name: 'Replay motion' }).first();
    await expect(replay).toBeVisible();
    inPlace(await watch(stageOf(page), () => replay.click(), 1400));
  });

for (const [play, end, result, moved] of [
  ['Play a deploy', 6000, 'Storefront deployed', ['DIV lift scale']],
  ['Play a failure', 3600, 'Storefront failed', ['DIV lift translate']]
] as const)
  test(`${play}: the island changes its words in place`, async ({ page }) => {
    await gotoDocs(page, '/components/activity/live-island');
    const island = page.locator('.island:not(.island--inline)');
    await page.getByRole('button', { name: play, exact: true }).click();
    await expect(island).toContainText('Queued');
    await page.waitForTimeout(900);
    const seen = await watch(island, async () => {
      await expect(island).toContainText('Building');
      await expect(island).toContainText(result, { timeout: end });
    });
    const shaken = seen.moved.map((name) => name.replace(/ svelte-\w+/, ''));
    expect(shaken).toEqual(moved);
    inPlace({ ...seen, moved: [] });
  });

test('tab content changes in place', async ({ page }) => {
  await gotoDocs(page, '/screens/project');
  const tabs = page.getByRole('tablist', { name: 'Project sections' });
  const body = page.locator('.swap').first();
  await expect(body).toBeVisible();
  const seen = await watch(body, () => tabs.getByRole('tab', { name: 'Members' }).click());
  await expect(tabs.getByRole('tab', { name: 'Members' })).toHaveAttribute('aria-selected', 'true');
  inPlace(seen);
});

for (const [path, field, option, role] of [
  ['forms/select', '.value', 'Frankfurt', 'combobox'],
  ['pickers/search-picker', '.trigger', 'receipts', 'combobox'],
  ['pickers/multi-select', '.trigger', 'receipts', 'combobox'],
  ['pickers/combobox', '.field', 'Ansel Okafor', 'combobox']
] as const)
  test(`${path.replace('/', ' ')}: a chosen option replaces the old one in place`, async ({
    page
  }) => {
    await gotoDocs(page, `/components/${path}`);
    const stage = stageOf(page);
    await stage.getByRole(role).or(stage.locator('button')).first().click();
    const pick = page.getByRole('option', { name: option }).first();
    await expect(pick).toBeVisible();
    await page.waitForTimeout(400);
    const seen = await watch(stage.locator(field).first(), () => pick.click(), 700);
    if (path === 'pickers/combobox') {
      await expect(stage.getByRole(role)).toHaveValue(option);
      expect(seen).toMatchObject({ moved: [], past: [] });
    } else inPlace(seen);
  });

test('Preview and Code change places without a jump', async ({ page }) => {
  await gotoDocs(page, '/components/shell/swap');
  const box = page.locator('.frame-box').first();
  const view = box.locator('> .view');
  const kept = await view.evaluateHandle((el) => [...el.children]);
  for (const name of [/^Show code/, /^Show preview/, /^Show code/]) {
    inPlace(await watch(view, () => box.getByRole('button', { name }).click(), 700));
    expect(
      await view.evaluate(
        (el, kept) =>
          el.children.length === kept.length && kept.every((one, i) => one === el.children[i]),
        kept
      )
    ).toBe(true);
  }
  await expect(box.locator('.layer.source')).toBeVisible();
  await expect(box.locator('.sheet')).toBeHidden();
});
