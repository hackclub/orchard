import type { Page } from '@playwright/test';

export function nativeControls(page: Page) {
	return page.evaluate(() => {
		const seen = (el: Element) => {
			const { width, height } = el.getBoundingClientRect();
			return (
				width > 2 &&
				height > 2 &&
				el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
			);
		};
		const name = (el: Element) => el.outerHTML.slice(0, 120);
		const drawn = [
			...document.querySelectorAll('button, input, select, textarea, progress, meter')
		].filter((el) => {
			const { appearance } = getComputedStyle(el);
			return seen(el) && appearance !== 'none' && appearance !== 'textfield';
		});
		const popups = [...document.querySelectorAll('input[type=color], details')].filter(seen);
		const titles = [...document.querySelectorAll('[title]:not(iframe)')];
		return [
			...drawn.map((el) => `drawn by the browser: ${name(el)}`),
			...popups.map((el) => `native popup: ${name(el)}`),
			...titles.map((el) => `title tooltip: ${name(el)}`)
		];
	});
}
