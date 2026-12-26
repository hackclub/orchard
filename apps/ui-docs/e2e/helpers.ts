import { expect, type Locator, type Page } from '@playwright/test';

export const SCHEME_KEY = 'ui-docs:scheme';
export const ACCENT_KEY = 'ui-docs:accent';
export const REFINED_KEY = 'ui-docs:refined';

export type Scope = Page | Locator;

const INTERACTIVE = [
  'a[href]',
  'button',
  'input:not([type=hidden])',
  'select',
  'textarea',
  'summary',
  '[tabindex]',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role=button]',
  '[role=link]',
  '[role=tab]',
  '[role=menuitem]',
  '[role=menuitemcheckbox]',
  '[role=menuitemradio]',
  '[role=option]',
  '[role=switch]',
  '[role=checkbox]',
  '[role=radio]',
  '[role=combobox]',
  '[role=slider]'
].join(',');

function isPage(scope: Scope): scope is Page {
  return 'goto' in scope;
}

function inScope<R>(
  page: Page,
  scope: Scope | undefined,
  fn: (root: Element, arg: string) => R,
  arg: string
): Promise<R> {
  const locator = !scope || isPage(scope) ? page.locator(':root') : scope;
  return locator.evaluate(fn, arg);
}

function pageOf(scope: Scope | undefined, fallback: Page): Page {
  if (!scope) return fallback;
  return isPage(scope) ? scope : scope.page();
}

export async function setScheme(page: Page, scheme: 'light' | 'dark') {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
    SCHEME_KEY,
    scheme
  ] as [string, string]);
  if (page.url() !== 'about:blank') {
    await page.evaluate(
      ([key, value]) => {
        localStorage.setItem(key, value);
        document.documentElement.classList.toggle('dark', value === 'dark');
        document.documentElement.style.colorScheme = value;
      },
      [SCHEME_KEY, scheme] as [string, string]
    );
  }
}

export async function useRefined(page: Page) {
  await page.addInitScript((key) => localStorage.setItem(key, 'true'), REFINED_KEY);
}

export async function gotoDocs(page: Page, path = '/') {
  await page.goto(path);
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
}

export async function expectAllFocusable(page: Page, scope?: Scope) {
  const target = pageOf(scope, page);
  const total = await inScope(
    target,
    scope,
    (root, selector) => {
      const doc = root.ownerDocument;
      doc
        .querySelectorAll('[data-e2e-focus]')
        .forEach((el) => el.removeAttribute('data-e2e-focus'));
      const radios = new Set<string>();
      const found: Element[] = [];
      const candidates = [
        ...(root.matches(selector) ? [root] : []),
        ...root.querySelectorAll(selector)
      ];
      for (const el of candidates) {
        const html = el as HTMLElement;
        if (html.getAttribute('tabindex') !== null && Number(html.getAttribute('tabindex')) < 0)
          continue;
        if ((el as HTMLButtonElement).disabled) continue;
        if (el.closest('[inert]')) continue;
        const style = getComputedStyle(html);
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        const rect = html.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        if (el instanceof HTMLInputElement && el.type === 'radio' && el.name) {
          const checked = candidates.find(
            (other) =>
              other instanceof HTMLInputElement &&
              other.type === 'radio' &&
              other.name === el.name &&
              other.form === el.form &&
              other.checked &&
              !other.disabled
          );
          if (checked && checked !== el) continue;
          const key = `${el.form ? 'f' : ''}${el.name}`;
          if (radios.has(key)) continue;
          radios.add(key);
        }
        found.push(el);
      }
      found.forEach((el, i) => {
        el.setAttribute('data-e2e-focus', String(i));
        el.setAttribute('data-e2e-shadow', getComputedStyle(el).boxShadow);
      });
      return found.length;
    },
    INTERACTIVE
  );
  expect(total, 'no focusable controls found in scope').toBeGreaterThan(0);

  const first = target.locator('[data-e2e-focus="0"]');
  await first.focus();
  await target.keyboard.press('Shift+Tab');
  await target.keyboard.press('Tab');

  const visited = new Map<number, string>();
  for (let i = 0; i < total * 2 + 10 && visited.size < total; i++) {
    const info = await target.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.getAttribute('data-e2e-focus');
      if (!el || tag === null || tag === undefined) return null;
      const style = getComputedStyle(el);
      const outline =
        style.outlineStyle !== 'none' &&
        parseFloat(style.outlineWidth) > 0 &&
        style.outlineStyle !== 'hidden';
      const shadow =
        style.boxShadow !== 'none' && style.boxShadow !== el.getAttribute('data-e2e-shadow');
      const label =
        el.getAttribute('aria-label') ||
        el.getAttribute('title') ||
        el.textContent?.trim().slice(0, 40) ||
        '';
      return {
        index: Number(tag),
        indicator: outline || shadow,
        name: `<${el.tagName.toLowerCase()}> ${label}`
      };
    });
    if (info && !visited.has(info.index)) {
      visited.set(info.index, info.indicator ? '' : `${info.name}: no visible focus indicator`);
    }
    await target.keyboard.press('Tab');
  }

  const offenders: string[] = [];
  const names = await target.evaluate(() =>
    [...document.querySelectorAll('[data-e2e-focus]')].map((el) => {
      const label =
        el.getAttribute('aria-label') ||
        el.getAttribute('title') ||
        el.textContent?.trim().slice(0, 40) ||
        '';
      return `<${el.tagName.toLowerCase()}> ${label}`;
    })
  );
  for (let i = 0; i < total; i++) {
    if (!visited.has(i)) offenders.push(`${names[i]}: not reachable with Tab`);
    else if (visited.get(i)) offenders.push(visited.get(i)!);
  }
  expect(offenders, `focus problems:\n${offenders.join('\n')}`).toEqual([]);
}

export async function expectFocusTrap(
  page: Page,
  { opener, dialog }: { opener: Locator; dialog: Locator }
) {
  await opener.click();
  await expect(dialog).toBeVisible();

  const inside = () => dialog.evaluate((el) => el.contains(document.activeElement));
  await expect.poll(inside, { message: 'focus moves into the dialog' }).toBe(true);

  const count = await dialog.evaluate(
    (el, selector) =>
      [...el.querySelectorAll(selector)].filter((node) => {
        const html = node as HTMLElement;
        const tabindex = html.getAttribute('tabindex');
        return (
          !(tabindex !== null && Number(tabindex) < 0) &&
          !(node as HTMLButtonElement).disabled &&
          html.getClientRects().length > 0
        );
      }).length,
    INTERACTIVE
  );

  for (let i = 0; i < count + 2; i++) {
    await page.keyboard.press('Tab');
    expect(await inside(), `focus left the dialog on Tab ${i + 1}`).toBe(true);
  }
  for (let i = 0; i < count + 2; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await inside(), `focus left the dialog on Shift+Tab ${i + 1}`).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
}

export async function expectNoOverflow(page: Page, scope?: Scope) {
  const target = pageOf(scope, page);
  const document = await target.evaluate(() => ({
    scrollWidth: window.document.documentElement.scrollWidth,
    clientWidth: window.document.documentElement.clientWidth
  }));
  expect(document.scrollWidth, 'document scrolls horizontally').toBeLessThanOrEqual(
    document.clientWidth
  );

  const offenders = await inScope(
    target,
    scope,
    (root) => {
      const out: string[] = [];
      const width = window.innerWidth;
      const describe = (el: Element) => {
        const id = el.id ? `#${el.id}` : '';
        const cls =
          typeof el.className === 'string' && el.className
            ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
            : '';
        return `<${el.tagName.toLowerCase()}${id}${cls}> ${el.textContent?.trim().slice(0, 30) ?? ''}`;
      };
      const scrolls = (el: Element) => {
        const style = getComputedStyle(el);
        return /(auto|scroll)/.test(style.overflowX);
      };
      const all = [root, ...root.querySelectorAll('*')];
      for (const el of all) {
        if (el.closest('[data-allow-clip]')) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 1 && rect.height <= 1) continue;
        let scrollParent = false;
        for (let p = el.parentElement; p && p !== root.parentElement; p = p.parentElement) {
          if (scrolls(p)) {
            scrollParent = true;
            break;
          }
        }
        if (
          !scrollParent &&
          !(el instanceof SVGElement && !el.closest('svg')) &&
          rect.right > width + 1
        ) {
          out.push(
            `${describe(el)}: extends past the right edge (${Math.round(rect.right)} > ${width})`
          );
        }
        const clips = /(hidden|clip)/.test(style.overflowX);
        const html = el as HTMLElement;
        if (clips && html.scrollWidth > html.clientWidth + 1) {
          out.push(`${describe(el)}: content clipped (${html.scrollWidth} > ${html.clientWidth})`);
        }
      }
      return out;
    },
    ''
  );
  expect(offenders, `overflow problems:\n${offenders.join('\n')}`).toEqual([]);
}
