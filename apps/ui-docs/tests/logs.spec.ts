import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothThemes,
  bothWidths,
  everyMode,
  expectNoOverflow,
  gotoDocs,
  test
} from '../e2e/helpers';

const FAMILY = ['Console', 'Log viewer', 'Step logs'];

const surface = (page: Page, name: string) =>
  page.locator('main').getByRole('region', { name, exact: true }).locator('.surface');

const example = (page: Page, label: string) =>
  page
    .locator('main')
    .locator('figure')
    .filter({ has: page.getByText(label, { exact: true }) })
    .first();

const gapToEnd = (log: Locator) =>
  log.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);

function anatomy(log: Locator) {
  return log.evaluate((box) => {
    const from = box.getBoundingClientRect();
    const round = (value: number) => Math.round(value * 100) / 100;
    const at = (el: Element) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return { x: round(left - from.left), y: round(top - from.top), width, height };
    };
    const style = (el: Element) => getComputedStyle(el);
    const bar = box.querySelector('.bar')!;
    const rows = [...box.querySelectorAll('[data-index]')];
    const row = rows.find((el) => el.querySelector('.badge'))!;
    const controls = [
      ...bar.querySelectorAll('.search > .field, .tools .button, .search .button')
    ].filter((el) => el.checkVisibility());
    const right = [...bar.querySelectorAll('.tools .button')]
      .slice(-2)
      .map((el) => round(from.right - el.getBoundingClientRect().right));
    const font = (el: Element) => {
      const { fontFamily, fontSize, lineHeight, fontWeight } = style(el);
      return [fontFamily, fontSize, lineHeight, fontWeight].join(' ');
    };
    return {
      width: from.width,
      radius: style(box).borderTopLeftRadius,
      ground: style(box).backgroundColor,
      bar: { height: bar.getBoundingClientRect().height, padding: style(bar).padding },
      material: [style(bar).backgroundColor, style(bar).backdropFilter],
      heights: [...new Set(controls.map((el) => el.getBoundingClientRect().height))],
      tops: [...new Set(controls.map((el) => at(el).y))],
      radii: [
        ...new Set(
          controls.map((el) => {
            const half = el.getBoundingClientRect().height / 2;
            const corner = style(el).borderTopLeftRadius;
            return Math.min(half, parseFloat(corner) * (corner.endsWith('%') ? half / 50 : 1));
          })
        )
      ],
      right,
      time: at(row.querySelector('.time')!).x,
      level: [at(row.querySelector('.level')!).x, at(row.querySelector('.badge')!).width],
      afterLevel: at([...row.querySelectorAll('.level ~ *')].find((el) => el.checkVisibility())!).x,
      text: font(row.querySelector('.text')!),
      stamp: font(row.querySelector('.time')!),
      badge: font(row.querySelector('.badge')!)
    };
  });
}

test(
  'every log on the overview has the same bar, columns and type',
  everyMode,
  async ({ warmPage: page }, info) => {
    await gotoDocs(page, '/logs');
    await expectNoOverflow(page);
    const [first, ...others] = await Promise.all(
      FAMILY.map((name) => anatomy(surface(page, name)))
    );
    expect(first.heights).toEqual([28]);
    expect(first.tops).toEqual([12]);
    expect(first.radii).toEqual([14, 12.64]);
    expect(first.bar.height).toBe(52);
    for (const [i, other] of others.entries()) expect(other, FAMILY[i + 1]).toEqual(first);
    await info.attach('logs', {
      body: await page.locator('main').screenshot(),
      contentType: 'image/png'
    });
  }
);

test('every log opens over the window and goes back to its place', async ({ page }) => {
  await gotoDocs(page, '/logs');
  const size = page.viewportSize()!;
  for (const name of FAMILY) {
    const log = surface(page, name);
    const before = await log.evaluate((el) => el.offsetHeight);
    await log.getByRole('button', { name: /^Expand/ }).click();
    await expect.poll(() => log.evaluate((el) => el.offsetHeight)).toBe(size.height);
    await expect(log.getByRole('button', { name: /^Collapse/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect.poll(() => log.evaluate((el) => el.offsetHeight)).toBe(before);
  }
});

test('one Escape closes a log while a tooltip is open', async ({ page }) => {
  await gotoDocs(page, '/logs');
  const log = surface(page, 'Log viewer');
  await log.getByRole('button', { name: /^Expand/ }).click();
  await log.getByRole('button', { name: 'Wrap lines' }).hover();
  await expect(log.locator('[role=tooltip][data-open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(log.getByRole('button', { name: /^Expand/ })).toBeVisible();
});

test('Escape closes an open menu before the log', async ({ page }) => {
  await gotoDocs(page, '/logs');
  const log = surface(page, 'Log viewer');
  await log.getByRole('button', { name: /^Expand/ }).click();
  await log.getByRole('button', { name: /^Filter/ }).click();
  await expect(log.getByRole('menu').or(log.getByRole('dialog'))).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(log.getByRole('menu').or(log.getByRole('dialog'))).toBeHidden();
  await expect(log.getByRole('button', { name: /^Collapse/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(log.getByRole('button', { name: /^Expand/ })).toBeVisible();
});

test('Escape closes the log before the dialog it is in', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  await page.getByRole('button', { name: 'Show request logs' }).click();
  const dialog = page.getByRole('dialog', { name: 'Request logs' });
  await dialog.getByRole('button', { name: 'Expand logs' }).click();
  const collapse = dialog.getByRole('button', { name: 'Collapse logs' });
  await expect(collapse).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('button', { name: 'Expand logs' })).toBeVisible();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('Escape closes a log with no matching lines', async ({ page }) => {
  await gotoDocs(page, '/logs');
  const log = surface(page, 'Log viewer');
  await log.getByRole('button', { name: /^Expand/ }).click();
  await log.getByRole('textbox', { name: 'Filter logs' }).fill('nothing here');
  await log.getByRole('button', { name: 'Clear search' }).focus();
  await page.keyboard.press('Escape');
  await expect(log.getByRole('button', { name: /^Expand/ })).toBeVisible();
});

test('no line is cut by the bar when a log opens at its end', everyMode, async ({ page }) => {
  await gotoDocs(page, '/logs');
  for (const name of FAMILY) {
    const log = surface(page, name);
    await expect.poll(() => gapToEnd(log.getByRole('log'))).toBeLessThan(2);
    const cut = () =>
      log.evaluate((box) => {
        const edge = box.querySelector('.bar')!.getBoundingClientRect().bottom;
        return [...box.querySelectorAll('[data-index] [data-text]')].flatMap((el) => {
          const { top, height } = el.closest('[data-index]')!.getBoundingClientRect();
          const rows = Math.round(height / 20);
          return Array.from({ length: rows }, (_, i) => top + i * 20).filter(
            (line) => line < edge - 0.5 && line + 20 > edge + 0.5
          );
        });
      });
    await expect.poll(cut, { message: name }).toEqual([]);
  }
});

test('the paused pill and the selected lines never overlap', everyMode, async ({ page }) => {
  await gotoDocs(page, '/screens/logs');
  await page.getByRole('button', { name: 'Pause logs' }).click();
  const log = page.locator('.surface').filter({ has: page.getByRole('log') });
  const pill = log.getByRole('status').filter({ hasText: 'Resume' });
  await expect(pill).toBeVisible();
  await log.locator('[data-gutter]:visible').nth(3).click();
  const picked = log.getByRole('toolbar', { name: 'Selected lines' });
  await expect(picked).toBeVisible();
  const apart = async () => {
    const [a, b] = [(await picked.boundingBox())!, (await pill.boundingBox())!];
    return a.y + a.height <= b.y || b.y + b.height <= a.y;
  };
  await expect.poll(apart).toBe(true);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await picked.getByRole('button', { name: 'Copy' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).not.toBe('');
});

test('actions that do not fit are in the More menu', bothWidths, async ({ page }) => {
  await gotoDocs(page, '/logs');
  for (const name of FAMILY) {
    const log = surface(page, name);
    const download = log.getByRole('button', { name: 'Download', exact: true });
    const more = log.getByRole('button', { name: 'More', exact: true });
    if (page.viewportSize()!.width > 768) {
      await expect(download).toBeVisible();
      await expect(more).toHaveCount(0);
      continue;
    }
    await expect(download).toHaveCount(0);
    await more.click();
    await expect(page.getByRole('menuitem', { name: 'Download' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: 'Download' })).toHaveCount(0);
  }
});

test('icons and labels in the More menu line up, wrapped or not', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/logs');
  const more = surface(page, 'Console').getByRole('button', { name: 'More', exact: true });
  const wrap = page.getByRole('menuitemcheckbox', { name: 'Wrap lines' });
  for (const checked of ['true', 'false']) {
    await more.click();
    await expect(wrap).toHaveAttribute('aria-checked', checked);
    const lefts = await page.getByRole('menu', { name: 'More' }).evaluate((menu) => {
      const left = (part: string) =>
        [...menu.querySelectorAll(part)].map((el) => el.getBoundingClientRect().left);
      return { icons: left('.icon'), labels: left('.label') };
    });
    expect(lefts.labels.length).toBeGreaterThan(3);
    expect(new Set(lefts.icons).size, `icons, ${checked}`).toBe(1);
    expect(new Set(lefts.labels).size, `labels, ${checked}`).toBe(1);
    await wrap.click();
    await expect(wrap).toHaveCount(0);
  }
});

test('a code block with no title shows its copy button', bothThemes, async ({ page }) => {
  await gotoDocs(page, '/components/data/code-block');
  for (const name of ['No title', 'Wrapped', 'Scrolls sideways']) {
    const code = example(page, name).locator('.code');
    const copy = code.getByRole('button', { name: 'Copy code' });
    await page.mouse.move(0, 0);
    await expect(copy).toBeVisible();
    const seen = await copy.evaluate((el) => {
      let opacity = 1;
      for (let at: Element | null = el; at; at = at.parentElement)
        opacity *= Number(getComputedStyle(at).opacity);
      return opacity;
    });
    expect(seen, name).toBe(1);
  }
  const off = await example(page, 'Scrolls sideways')
    .locator('.code')
    .evaluate((code) => {
      const middle = (el: Element) => {
        const { top, height } = el.getBoundingClientRect();
        return top + height / 2;
      };
      return middle(code) - middle(code.querySelector('button')!);
    });
  expect(Math.abs(off)).toBeLessThan(0.6);
});

test('the edge under the bar shows once lines go below it', async ({ page }) => {
  await gotoDocs(page, '/logs');
  for (const name of FAMILY) {
    const log = surface(page, name);
    const edge = () =>
      log.locator('.bar').evaluate((el) => getComputedStyle(el, '::after').opacity);
    await expect.poll(edge).toBe('1');
    await log.getByRole('log').evaluate((el) => el.scrollTo({ top: 0 }));
    await expect.poll(edge).toBe('0');
  }
});

test('marks sit where their lines are and have their color', async ({ page }) => {
  await gotoDocs(page, '/logs');
  const log = surface(page, 'Step logs');
  const lines = log.getByRole('log');
  const found = await log.locator('.tick').evaluateAll((ticks) =>
    ticks.map((el) => ({
      line: Number((el as HTMLElement).dataset.line),
      error: el.classList.contains('tick--error'),
      top: parseFloat((el as HTMLElement).style.top)
    }))
  );
  expect(found.length).toBeGreaterThan(2);
  const track = await log.locator('.rail').evaluate((el) => el.clientHeight);
  for (const mark of found) {
    const at = await lines.evaluate(async (el, index) => {
      for (let top = 0; top <= el.scrollHeight; top += 100) {
        el.scrollTo({ top });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const row = el.querySelector<HTMLElement>(`[data-index="${index}"]`);
        if (!row) continue;
        const bar = parseFloat(getComputedStyle(el).getPropertyValue('scroll-padding-top'));
        const box = row.getBoundingClientRect();
        const y = box.top + box.height / 2 - el.getBoundingClientRect().top + el.scrollTop - bar;
        return { level: row.dataset.level, share: y / (el.scrollHeight - bar) };
      }
      return null;
    }, mark.line);
    expect(at!.level).toBe(mark.error ? 'error' : 'warn');
    expect(Math.abs(mark.top + 1.5 - at!.share * track)).toBeLessThanOrEqual(4);
  }
});

test('a log that fits has no marks', async ({ page }) => {
  await gotoDocs(page, '/logs');
  const log = surface(page, 'Log viewer');
  await expect(log.locator('.tick')).not.toHaveCount(0);
  await log.getByRole('textbox', { name: 'Filter logs' }).fill('payment failed');
  await expect(log.locator('[data-level="error"]')).toHaveCount(2);
  await expect(log.locator('.tick')).toHaveCount(0);
});

test(
  'long lines wrap between words, under the first word',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, '/logs');
    const log = surface(page, 'Log viewer');
    await log.getByRole('log').evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    await expect.poll(() => gapToEnd(log.getByRole('log'))).toBeLessThan(2);
    const broken = await log.locator('.text').evaluateAll((texts) =>
      texts.flatMap((el) =>
        ['30 s', '1021:14', '10.42.3.17:443', '29 ms'].flatMap((unit) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const out: string[] = [];
          while (walker.nextNode()) {
            const at = walker.currentNode.textContent!.indexOf(unit);
            if (at < 0) continue;
            const range = document.createRange();
            range.setStart(walker.currentNode, at);
            range.setEnd(walker.currentNode, at + unit.length);
            if (new Set([...range.getClientRects()].map(({ top }) => top)).size > 1) out.push(unit);
          }
          return out;
        })
      )
    );
    expect(broken).toEqual([]);
  }
);

test('code says when a line goes on past the edge', bothWidths, async ({ page }) => {
  await gotoDocs(page, '/components/data/code-block');
  const long = example(page, 'Scrolls sideways');
  const region = long.getByRole('region');
  const fade = (side: string) =>
    long.locator(`.fade--${side}`).evaluate((el) => Number(getComputedStyle(el).opacity));
  await expect.poll(() => fade('right')).toBe(1);
  expect(await fade('left')).toBe(0);
  await region.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
  await expect.poll(() => fade('right')).toBe(0);
  await expect.poll(() => fade('left')).toBe(1);
  const short = example(page, 'No title');
  await expect(short.locator('.fade--on')).toHaveCount(0);
});

test('a diff wraps, and its numbers and signs stay out of the text', async ({ page }) => {
  await gotoDocs(page, '/components/data/code-block');
  const diff = example(page, 'Diff');
  const region = diff.getByRole('region', { name: 'orders.ts' });
  const text = await region.locator('code').evaluate((el) => (el as HTMLElement).innerText);
  expect(text).toContain('if (!total) return;');
  expect(text).not.toMatch(/^\s*\d+\s*$|^[-+]/m);
  await expect(diff.locator('.line--added')).toHaveCount(2);
  await expect(diff.locator('.line--removed')).toHaveCount(1);
  const over = () => region.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await over()).toBeGreaterThan(0);
  const wrap = diff.getByRole('button', { name: 'Wrap lines' });
  await wrap.click();
  await expect(wrap).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(over).toBe(0);
});

test('a code title starts on the same line as the code', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/data/code-block');
  const block = example(page, 'Title and language').locator('.code');
  const left = await block.evaluate((box) => {
    const range = document.createRange();
    range.selectNodeContents(box.querySelector('.source')!);
    const glyph = box.querySelector('.icon svg')!.getBoundingClientRect();
    const middle = (el: Element) => {
      const { top, height } = el.getBoundingClientRect();
      return top + height / 2;
    };
    return {
      ink: glyph.left + glyph.width / 12 - range.getBoundingClientRect().left,
      icon: middle(box.querySelector('.icon')!) - middle(box.querySelector('.name')!),
      copy: middle(box.querySelector('.head button')!) - middle(box.querySelector('.name')!)
    };
  });
  expect(Math.abs(left.ink)).toBeLessThanOrEqual(1);
  expect(Math.abs(left.icon)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(left.copy)).toBeLessThanOrEqual(0.5);
});

test('times inside a message are drawn, and copied as printed', async ({ page }) => {
  await gotoDocs(page, '/components/jobs/step-logs');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const log = example(page, 'Times in UTC, 256 colors').locator('.surface');
  await expect(log.locator('[data-text]').last()).toHaveText(/^next build at .*06:00:00 UTC$/);
  const copy = log.getByRole('button', { name: 'Copy lines shown' });
  if (await copy.isVisible()) await copy.click();
  else {
    await log.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Copy lines shown' }).click();
  }
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/\n2026-01-15T00:00:03\.500Z next build at 2026-01-15T06:00:00Z$/);
});

test('one notice shows while a console switches between two logs', async ({ page }) => {
  await gotoDocs(page, '/components/data/console');
  const panel = example(page, 'A tab that rang').locator('.surface');
  const notice = panel.getByText('Restarted twice');
  const filter = panel.getByRole('textbox');
  await expect(notice).toHaveCount(1);
  for (const tab of ['Killed', 'Logs', 'Killed']) {
    await panel.getByRole('tab', { name: tab }).click();
    await expect(panel.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(400);
    await expect(notice).toHaveCount(1);
    await expect(filter).toHaveCount(1);
  }
  await panel.getByRole('tab', { name: 'psql' }).click();
  await expect(notice).toHaveCount(0);
  await expect(filter).toHaveCount(0);
});
