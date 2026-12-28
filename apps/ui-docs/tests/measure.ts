import { expect, type Page } from '@playwright/test';

export function small(page: Page, selector: string) {
  return page.locator(`main ${selector}`).evaluateAll(async (all) => {
    const wait = (ms: number) => new Promise((next) => setTimeout(next, ms));
    const extent = (el: Element) => {
      const box = el.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const reach = (dx: number, dy: number) => {
        let far = 0;
        while (far < 60) {
          const hit = document.elementFromPoint(x + dx * (far + 0.5), y + dy * (far + 0.5));
          if (!hit || !el.contains(hit)) break;
          far += 0.5;
        }
        return far;
      };
      return [reach(-1, 0) + reach(1, 0), reach(0, -1) + reach(0, 1)];
    };
    const under: string[] = [];
    for (const el of all) {
      if (!el.getClientRects().length || el.closest('[inert]')) continue;
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      let size = extent(el);
      for (let i = 0; i < 10 && Math.min(...size) < 43; i++) {
        await wait(50);
        size = extent(el);
      }
      if (Math.min(...size) < 43) under.push(`${el.textContent?.trim()} ${size.join('x')}`);
    }
    return under;
  });
}

export async function cutTitles(page: Page, selector: string) {
  const titles = await page.locator(`main ${selector}`).evaluateAll((all) =>
    all.map((el) => {
      const head = el.querySelector<HTMLElement>('.head')!;
      const end = el.querySelector<HTMLElement>('.end');
      const box = el.getBoundingClientRect();
      return {
        cut: head.scrollWidth > head.clientWidth,
        head: head.clientWidth,
        ends: !end || end.getBoundingClientRect().right <= box.right + 1,
        whole: el.textContent?.trim() === (el.getAttribute('aria-label') ?? el.textContent?.trim())
      };
    })
  );
  for (const title of titles) expect(title).toMatchObject({ ends: true, whole: true });
  for (const title of titles.filter((one) => one.cut)) expect(title.head).toBeGreaterThan(16);
  return titles.filter((one) => one.cut).length;
}
