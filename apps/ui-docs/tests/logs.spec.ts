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
    const row = rows.find((el) => el.querySelector('.level')?.textContent)!;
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
      bar: {
        height: bar.getBoundingClientRect().height,
        padding: style(bar).padding,
        position: style(bar).position
      },
      material: [style(bar).backgroundColor, style(bar).backdropFilter],
      edge: getComputedStyle(box, '::after').boxShadow.replace(/^.*\) /, ''),
      row: [style(row).minHeight, style(row).paddingLeft],
      heights: [...new Set(controls.map((el) => el.getBoundingClientRect().height))].sort(
        (a, b) => a - b
      ),
      tops: [...new Set(controls.map((el) => at(el).y))].sort((a, b) => a - b),
      radii: [
        ...new Set(
          controls.map((el) => {
            const half = el.getBoundingClientRect().height / 2;
            const corner = style(el).borderTopLeftRadius;
            return Math.min(half, parseFloat(corner) * (corner.endsWith('%') ? half / 50 : 1));
          })
        )
      ].sort((a, b) => a - b),
      right,
      time: at(row.querySelector('.time')!).x,
      level: [
        at(row.querySelector('.level')!).x,
        style(row.querySelector('.level')!).backgroundColor
      ],
      afterLevel: at([...row.querySelectorAll('.level ~ *')].find((el) => el.checkVisibility())!).x,
      text: font(row.querySelector('.text')!),
      stamp: font(row.querySelector('.time')!),
      word: font(row.querySelector('.level')!)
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
    const dark = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
    const weight = dark ? ['430', '530'] : ['450', '550'];
    expect(first.heights).toEqual([24, 28, 32]);
    expect(first.tops).toEqual([8, 10, 12]);
    expect(first.radii).toEqual([12, 14, 16]);
    expect(first.bar).toEqual({ height: 48, padding: '8px', position: 'relative' });
    expect(first.material).toEqual(['rgba(0, 0, 0, 0)', 'none']);
    expect(first.edge).toBe('none');
    expect(first.row).toEqual(['18px', '14px']);
    expect(first.level).toEqual([14, 'rgba(0, 0, 0, 0)']);
    expect(first.time).toBeGreaterThan(first.level[0] as number);
    expect(first.text).toMatch(new RegExp(`^"JetBrains Mono".* 12px 18px ${weight[0]}$`));
    expect(first.stamp).toBe(first.text);
    expect(first.word).toMatch(new RegExp(`^"JetBrains Mono".* 12px 18px ${weight[1]}$`));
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
          const rows = Math.round(height / 18);
          return Array.from({ length: rows }, (_, i) => top + i * 18).filter(
            (line) => line < edge - 0.5 && line + 18 > edge + 0.5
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
    const seen = () =>
      copy.evaluate((el) => {
        let opacity = 1;
        for (let at: Element | null = el; at; at = at.parentElement)
          opacity *= Number(getComputedStyle(at).opacity);
        return opacity;
      });
    await page.mouse.move(0, 0);
    await expect(copy).toBeAttached();
    await expect.poll(seen, name).toBe(0);
    await code.hover();
    await expect.poll(seen, name).toBe(1);
    await page.mouse.move(0, 0);
    await expect.poll(seen, name).toBe(0);
    await copy.focus();
    await expect.poll(seen, name).toBe(1);
    await copy.blur();
  }
  const code = example(page, 'Scrolls sideways').locator('.code');
  await code.hover();
  const off = await code.evaluate((box) => {
    const outer = box.getBoundingClientRect();
    const button = box.querySelector('button.copy')!.getBoundingClientRect();
    return {
      top: button.top - outer.top,
      right: outer.right - button.right,
      size: [button.width, button.height]
    };
  });
  expect(off).toEqual({ top: 4, right: 4, size: [28, 28] });
});

test('the bar draws no edge, with lines below it or not', async ({ page }) => {
  await gotoDocs(page, '/logs');
  for (const name of FAMILY) {
    const log = surface(page, name);
    const edge = () =>
      log.locator('.bar').evaluate((el) => {
        const { borderBottomWidth, boxShadow } = getComputedStyle(el);
        return [getComputedStyle(el, '::after').content, borderBottomWidth, boxShadow].join();
      });
    await expect.poll(edge).toBe('none,0px,none');
    await log.getByRole('log').evaluate((el) => el.scrollTo({ top: 0 }));
    await expect.poll(edge).toBe('none,0px,none');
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
  const over = () => region.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await over()).toBeGreaterThan(0);
  await expect(long.locator('.fade, .veil')).toHaveCount(0);
  expect(await region.evaluate((el) => getComputedStyle(el).overflowX)).toBe('auto');
  await region.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBe(await over());
  await region.focus();
  await expect(region).toBeFocused();
  const short = example(page, 'No title');
  await expect(short.locator('.fade, .veil')).toHaveCount(0);
  expect(await short.getByRole('region').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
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
    const name = document.createRange();
    name.selectNodeContents(box.querySelector('.name')!);
    const middle = (el: Element) => {
      const { top, height } = el.getBoundingClientRect();
      return top + height / 2;
    };
    return {
      ink: name.getBoundingClientRect().left - range.getBoundingClientRect().left,
      icon:
        box.querySelectorAll('.head svg').length - box.querySelectorAll('.head button svg').length,
      copy: middle(box.querySelector('.head button')!) - middle(box.querySelector('.name')!)
    };
  });
  expect(Math.abs(left.ink)).toBeLessThanOrEqual(1);
  expect(left.icon).toBe(0);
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

test('the log viewer has its own type, colours, bar and depth', bothThemes, async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const dark = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const box = page
    .locator('main figure')
    .filter({ has: page.locator('figcaption', { hasText: /^Filters$/ }) })
    .locator('.surface');
  await expect(box.locator('.chip')).toHaveCount(3);
  const seen = await box.evaluate((el) => {
    const style = (part: string, pseudo?: string) =>
      getComputedStyle(part ? el.querySelector(part)! : el, pseudo);
    const alpha = (color: string) => Number(/\/ ([\d.]+)\)$/.exec(color)?.[1] ?? 1);
    const high = (part: string) => el.querySelector(part)!.getBoundingClientRect().height;
    return {
      frame: [style('').borderTopLeftRadius, style('', '::after').boxShadow.replace(/^.*\) /, '')],
      bar: [high('.bar .row'), style('.bar').padding, style('.bar').backdropFilter],
      field: [
        high('.field'),
        style('.field').padding,
        style('.field').borderTopLeftRadius,
        alpha(style('.field').backgroundColor),
        style('.field').fontSize,
        style('.query').fontSize
      ],
      count: [style('.count').backgroundColor, style('.count').fontSize, style('.count').color],
      filters: [high('.filters .button'), style('.tools').gap],
      pressed: alpha(style('.toggle .button[aria-pressed="true"]').backgroundColor),
      chip: [
        high('.chip'),
        style('.chip').borderTopLeftRadius,
        alpha(style('.chip').backgroundColor),
        style('.chip').fontWeight
      ],
      line: [high('.line[data-level="warn"]'), style('.line').lineHeight, style('.line').fontSize],
      tints: [
        alpha(style('.line[data-level="warn"]').backgroundColor),
        alpha(style('.line[data-level="error"]').backgroundColor)
      ],
      levels: [
        style('.line[data-level="warn"] .level').color,
        style('.line[data-level="error"] .level').color,
        style('.level').width,
        style('.level').fontWeight
      ],
      time: style('.time').color,
      source: style('.source').color === style('.time').color
    };
  });
  expect(seen).toEqual({
    frame: ['18.96px', 'none'],
    bar: [32, '8px', 'none'],
    field: [32, '0px 4px 0px 12px', '999px', 0.04, '12px', '13px'],
    count: ['rgba(0, 0, 0, 0)', '12px', dark ? 'rgb(158, 158, 159)' : 'rgb(99, 98, 97)'],
    filters: [24, '4px'],
    pressed: 1,
    chip: [22, '999px', 0.14, dark ? '530' : '550'],
    line: [18, '18px', '12px'],
    tints: [0.06, 0.07],
    levels: dark
      ? ['rgb(224, 182, 116)', 'rgb(236, 169, 173)', '21.5938px', '530']
      : ['rgb(144, 81, 17)', 'rgb(173, 44, 57)', '21.5938px', '550'],
    time: dark ? 'rgb(158, 158, 159)' : 'rgb(99, 98, 97)',
    source: false
  });
  const plain = example(page, '10,000 lines').locator('.surface');
  const info = plain.locator('.line[data-level="info"] .level').first();
  await expect(info).toHaveCSS('color', dark ? 'rgb(163, 192, 230)' : 'rgb(30, 98, 176)');
  await expect(plain.locator('.tick').first()).toHaveCSS('width', '8px');
  await expect(plain.locator('.tick').first()).toHaveCSS('border-radius', '2px');
  await plain.locator('[data-gutter]:visible').nth(3).click();
  const picked = plain.getByRole('toolbar', { name: 'Selected lines' });
  await expect(picked).toBeVisible();
  await expect(picked).toHaveCSS('border-radius', '999px');
  await expect(picked).toHaveCSS('backdrop-filter', 'none');
  await expect(picked).toHaveCSS('font-size', '13px');
  const tint = await plain
    .locator('.line--selected')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(tint).toMatch(/\/ 0\.1\)$/);
});

test('a loading log says so beside a spinner', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const box = example(page, 'Loading').locator('.surface');
  const status = box.getByRole('status');
  await expect(status).toHaveText('Loading logs');
  await expect(status.locator('.spinner')).toHaveCount(1);
  await expect(status).toHaveCSS('font-size', '12px');
});

test('nothing in a log viewer is cut off on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/components/data/log-viewer');
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(wide).toBe(0);
  const out = await page.locator('main .surface').evaluateAll((boxes) =>
    boxes.flatMap((box) => {
      const frame = box.getBoundingClientRect();
      return [...box.querySelectorAll('.bar .field, .bar .button, .bar .chip, .bar .caption')]
        .filter((el) => el.checkVisibility())
        .filter((el) => {
          const at = el.getBoundingClientRect();
          return at.left < frame.left - 0.5 || at.right > frame.right + 0.5;
        })
        .map((el) => el.className);
    })
  );
  expect(out).toEqual([]);
  const long = example(page, 'Very long line, wrapped').getByRole('log');
  expect(await long.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  const flat = example(page, 'Very long line, not wrapped').getByRole('log');
  expect(await flat.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0);
});

test(
  'the line a mark leads to is filled red, on errors and warnings',
  bothThemes,
  async ({ page }) => {
    await gotoDocs(page, '/components/data/log-viewer');
    const log = example(page, '10,000 lines').locator('.surface');
    const fills: string[] = [];
    for (const level of ['error', 'warn']) {
      const tick = log
        .locator(level === 'error' ? '.tick--error' : '.tick:not(.tick--error)')
        .first();
      await tick.click();
      const line = log.locator('.line--current');
      await expect(line).toHaveCount(1);
      await expect(line).toHaveAttribute('data-level', level);
      await line.hover();
      const seen = await line.evaluate((el) => {
        const { backgroundColor, boxShadow } = getComputedStyle(el);
        return { alpha: Number(/\/ ([\d.]+)\)$/.exec(backgroundColor)?.[1] ?? 1), boxShadow };
      });
      expect(seen).toEqual({ alpha: 0.16, boxShadow: 'none' });
      fills.push(await line.evaluate((el) => getComputedStyle(el).backgroundColor));
    }
    expect(fills[0]).toBe(fills[1]);
    const red = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('span'));
      probe.style.backgroundColor = 'color-mix(in oklab, var(--red-7) 16%, transparent)';
      const ink = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return ink;
    });
    expect(fills[0]).toBe(red);
  }
);

test('active filters sit inside the filter field and the bar stays one row', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const log = page
    .locator('main figure')
    .filter({ has: page.locator('figcaption', { hasText: /^\s*Filters\s*$/ }) })
    .locator('.surface');
  await log.scrollIntoViewIfNeeded();
  const field = log.locator('.field');
  const chips = field.getByRole('button', { name: /^Remove filter / });
  const below = log.locator('.bar > .chips').getByRole('button', { name: /^Remove filter / });
  await expect(below).toHaveCount(3);
  await expect(chips).toHaveCount(0);
  expect(
    await log
      .locator('.bar > .chips .chip-label')
      .evaluateAll((all) => all.every((el) => el.scrollWidth <= el.clientWidth))
  ).toBe(true);
  await below.filter({ hasText: ' to ' }).click();
  await expect(chips).toHaveCount(2);
  await expect(below).toHaveCount(0);
  const bar = log.locator('.bar');
  const tall = () => bar.evaluate((el) => el.getBoundingClientRect().height);
  expect(await tall()).toBe(48);
  const inside = await field.evaluate((box) => {
    const from = box.getBoundingClientRect();
    const glyph = box.querySelector('.glyph')!.getBoundingClientRect();
    const input = box.querySelector('input.query')!.getBoundingClientRect();
    return [...box.querySelectorAll('.chip')].map((chip) => {
      const at = chip.getBoundingClientRect();
      return (
        at.left >= glyph.right &&
        at.right <= input.left &&
        at.top >= from.top &&
        at.bottom <= from.bottom &&
        at.width <= 192.5
      );
    });
  });
  expect(inside).toEqual([true, true]);
  await expect(field.locator('input.query')).toHaveAttribute('placeholder', 'Filter');
  await chips.last().click();
  await expect(chips).toHaveCount(1);
  await expect(field.locator('input.query')).toBeFocused();
  expect(await tall()).toBe(48);
});

test('the filter panel has preset rows and a range that is always there', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const log = example(page, 'Milliseconds, a caption and exports').locator('.surface');
  await log.getByRole('button', { name: 'Filters' }).click();
  const panel = page.getByRole('dialog', { name: 'Filters' });
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => (el as HTMLElement).offsetWidth)).toBe(288);
  await expect(panel.getByRole('combobox')).toHaveCount(0);
  const time = panel.getByRole('group', { name: 'Time range' });
  await expect(time.getByRole('button')).toHaveText([
    'Any time',
    'Last 5 minutes',
    'Last 15 minutes',
    'Last hour',
    'Last 24 hours'
  ]);
  await expect(time.getByRole('button', { name: 'Any time' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(panel.getByLabel('From')).toBeVisible();
  await expect(panel.getByLabel('To')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
  await time.getByRole('button', { name: 'Last hour' }).click();
  await expect(time.getByRole('button', { name: 'Last hour' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await panel.getByLabel('From').fill('2020-01-01T00:00');
  await expect(time.locator('[aria-pressed="true"]')).toHaveCount(0);
  const clear = panel.getByRole('button', { name: 'Clear filters' });
  await expect(clear).toHaveClass(/button--ghost/);
  await expect(clear).toHaveClass(/button--sm/);
  await clear.click();
  await expect(panel).toBeHidden();
});

test('the selected lines bar sits under the end of the selection', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const log = example(page, '10,000 lines').locator('.surface');
  const picked = log.getByRole('toolbar', { name: 'Selected lines' });
  const under = async (row: Locator) => {
    const [bar, line] = [(await picked.boundingBox())!, (await row.boundingBox())!];
    return Math.round(bar.y - line.y - line.height);
  };
  await log.scrollIntoViewIfNeeded();
  const frame = (await log.getByRole('log').boundingBox())!;
  const shown = async (nth: number) => {
    const tops = await log
      .locator('.line')
      .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top));
    const first = tops.findIndex((top) => top >= frame.y + 8);
    return log.locator('.line').nth(first + nth);
  };
  const [from, to] = [await shown(2), await shown(5)];
  const gutter = async (row: Locator, shift = false) => {
    const at = (await row.locator('[data-gutter]').first().boundingBox())!;
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    if (shift) await page.keyboard.up('Shift');
  };
  await gutter(from);
  await expect(picked).toBeVisible();
  await expect(from).toHaveClass(/line--selected/);
  await expect.poll(() => under(from)).toBe(8);
  await gutter(to, true);
  await expect(picked).toContainText('4 lines');
  await expect.poll(() => under(to)).toBe(8);
  const bar = (await picked.boundingBox())!;
  expect(bar.x).toBeGreaterThanOrEqual(frame.x);
  expect(bar.x + bar.width).toBeLessThanOrEqual(frame.x + frame.width);
  await log.getByRole('log').evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect(picked).toBeVisible();
  await expect
    .poll(async () => {
      const at = (await picked.boundingBox())!;
      return at.y >= frame.y && at.y + at.height <= frame.y + frame.height;
    })
    .toBe(true);
});

test('only the mark nearest the pointer grows', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const log = example(page, '10,000 lines').locator('.surface');
  const ticks = log.locator('.tick');
  await expect(ticks).not.toHaveCount(0);
  const grown = () =>
    ticks.evaluateAll(
      (all) => all.filter((el) => getComputedStyle(el).transform !== 'none').length
    );
  expect(await grown()).toBe(0);
  await ticks.nth(1).scrollIntoViewIfNeeded();
  const at = (await ticks.nth(1).boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await expect.poll(grown).toBe(1);
  await expect(ticks.nth(1)).toHaveClass(/tick--near/);
  await expect
    .poll(() => ticks.nth(1).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).d))
    .toBeCloseTo(1.6, 1);
  expect(await ticks.nth(1).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)).toBe(
    1
  );
  await page.mouse.move(0, 0);
  await expect.poll(grown).toBe(0);
});

test('filters that do not fit the field whole move to a row below it', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const log = example(page, 'Milliseconds, a caption and exports').locator('.surface');
  await log.scrollIntoViewIfNeeded();
  const field = log.locator('.field');
  await log.getByRole('button', { name: 'Filters' }).click();
  const panel = page.getByRole('dialog', { name: 'Filters' });
  await panel.getByLabel('From').fill('2020-01-01T00:00');
  await panel.getByLabel('To').fill('2040-01-01T00:00');
  await page.keyboard.press('Escape');
  const chips = log.getByRole('button', { name: /^Remove filter / });
  await expect(chips).toHaveCount(1);
  await expect(field.getByRole('button', { name: /^Remove filter / })).toHaveCount(0);
  const whole = () =>
    log
      .locator('.chips .chip-label')
      .evaluateAll((all) => all.every((el) => el.scrollWidth <= el.clientWidth));
  expect(await whole()).toBe(true);
  const [chip, box] = [(await chips.first().boundingBox())!, (await field.boundingBox())!];
  expect(chip.y).toBeGreaterThanOrEqual(box.y + box.height);
});

test('the clear filters row eases in and out of the open panel', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const log = example(page, 'Milliseconds, a caption and exports').locator('.surface');
  await log.scrollIntoViewIfNeeded();
  await log.getByRole('button', { name: 'Filters' }).click();
  const panel = page.getByRole('dialog', { name: 'Filters' });
  await expect(panel).toBeVisible();
  const rest = await panel.evaluate((el) => (el as HTMLElement).offsetHeight);
  await panel.getByRole('button', { name: 'Last hour' }).click();
  const foot = panel.locator('.foot');
  const first = await foot.evaluate((el) => ({
    moving: el.getAnimations().length,
    tall: (el as HTMLElement).getBoundingClientRect().height
  }));
  expect(first.moving).toBeGreaterThan(0);
  await expect.poll(() => foot.evaluate((el) => el.getAnimations().length)).toBe(0);
  const full = await foot.evaluate((el) => el.getBoundingClientRect().height);
  expect(first.tall).toBeLessThan(full);
  await panel.getByRole('button', { name: 'Any time' }).click();
  await expect(foot).toHaveCount(0);
  const after = await panel.evaluate((el) => (el as HTMLElement).offsetHeight);
  expect(Math.abs(after - rest)).toBeLessThanOrEqual(2);
  expect(after).toBeLessThan(rest + full);
});
