import type { Page } from '@playwright/test';
import type { Region } from './compare.ts';

export function read(): Region[] {
	const WIDE = 96;
	const TALL = 32;
	const SAME = 2;
	const LONGEST = 40;
	const HIDDEN = 1;
	const SECTIONS = ['section', 'article', 'form', 'fieldset'];

	type Found = {
		el: Element;
		role: string;
		rect: DOMRect;
		parent: Found | null;
		children: Found[];
		plain?: string;
	};

	const opacity = (color: string) => {
		if (color === 'transparent') return 0;
		const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
		if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
		const fourth = /^rgba\((?:[^,]+,){3}\s*([\d.]+)\s*\)$/.exec(color);
		return fourth ? Number(fourth[1]) : 1;
	};

	const painted = (el: Element) => {
		const style = getComputedStyle(el);
		if (opacity(style.backgroundColor) > 0 || style.backgroundImage !== 'none') return true;
		if (style.boxShadow !== 'none') return true;
		return (['Top', 'Right', 'Bottom', 'Left'] as const).some(
			(edge) =>
				parseFloat(style[`border${edge}Width`]) > 0 &&
				!['none', 'hidden'].includes(style[`border${edge}Style`]) &&
				opacity(style[`border${edge}Color`]) > 0
		);
	};

	const roleOf = (el: Element, rect: DOMRect) => {
		const tag = el.localName;
		const role = el.getAttribute('role');
		if (role === 'banner' || tag === 'header') return 'header';
		if (role === 'navigation' || tag === 'nav') return 'navigation';
		if (role === 'complementary' || tag === 'aside') return 'sidebar';
		if (role === 'main' || tag === 'main') return 'main';
		if (role === 'tablist') return 'tabs';
		if (role === 'dialog' || role === 'alertdialog' || tag === 'dialog') return 'dialog';
		if (role === 'heading' || /^h[1-6]$/.test(tag)) return 'heading';
		const box =
			rect.width >= WIDE &&
			rect.height >= TALL &&
			(rect.width < innerWidth || rect.height < innerHeight) &&
			painted(el);
		if (box) return 'box';
		return role === 'region' || SECTIONS.includes(tag) ? 'section' : null;
	};

	type Edges = { left: number; top: number; right: number; bottom: number };
	const EVERYWHERE = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
	const clips = new Map<Element, Edges>();
	const clipOf = (el: Element): Edges => {
		const known = clips.get(el);
		if (known) return known;
		const holder = el.parentElement;
		let clip: Edges = EVERYWHERE;
		if (holder && holder !== document.documentElement) {
			clip = clipOf(holder);
			const style = getComputedStyle(holder);
			const rect = holder.getBoundingClientRect();
			const cut = (value: string) => value === 'hidden' || value === 'clip';
			if (cut(style.overflowX))
				clip = {
					...clip,
					left: Math.max(clip.left, rect.left),
					right: Math.min(clip.right, rect.right)
				};
			if (cut(style.overflowY))
				clip = {
					...clip,
					top: Math.max(clip.top, rect.top),
					bottom: Math.min(clip.bottom, rect.bottom)
				};
		}
		clips.set(el, clip);
		return clip;
	};
	const cutAway = (el: Element, rect: DOMRect) => {
		const clip = clipOf(el);
		return (
			Math.min(rect.right, clip.right) - Math.max(rect.left, clip.left) <= 0 ||
			Math.min(rect.bottom, clip.bottom) - Math.max(rect.top, clip.top) <= 0
		);
	};

	const seen = (el: Element) =>
		el.checkVisibility({ visibilityProperty: true, opacityProperty: true });

	const clean = (text: string | null | undefined) =>
		(text ?? '').replace(/\s+/g, ' ').trim().slice(0, LONGEST).trim();

	const firstText = (el: Element) => {
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const text = clean(walker.currentNode.nodeValue);
			const holder = walker.currentNode.parentElement;
			if (!text || !holder || !seen(holder)) continue;
			const rect = holder.getBoundingClientRect();
			if (rect.width <= HIDDEN || rect.height <= HIDDEN) continue;
			return text;
		}
		return '';
	};

	const labelOf = (el: Element, role: string) => {
		if (role === 'main') return '';
		if (role === 'heading') return firstText(el);
		const heading = [...el.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].find(seen);
		const field = el as HTMLInputElement;
		return (
			(heading && firstText(heading)) ||
			firstText(el) ||
			clean(field.labels?.[0]?.textContent) ||
			clean(el.getAttribute('aria-label')) ||
			clean(el.getAttribute('placeholder')) ||
			clean(el.getAttribute('title'))
		);
	};

	const found = new Map<Element, Found>();
	const roots: Found[] = [];
	for (const el of document.body.querySelectorAll('*')) {
		if (el.closest('svg') || !seen(el)) continue;
		const rect = el.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0 || rect.right <= 0 || rect.bottom <= 0) continue;
		if (cutAway(el, rect)) continue;
		const role = roleOf(el, rect);
		if (!role) continue;
		let up = el.parentElement;
		while (up && !found.has(up)) up = up.parentElement;
		const parent = up ? found.get(up)! : null;
		const region: Found = { el, role, rect, parent, children: [] };
		found.set(el, region);
		(parent ? parent.children : roots).push(region);
	}

	const same = (a: DOMRect, b: DOMRect) =>
		(['left', 'top', 'right', 'bottom'] as const).every(
			(edge) => Math.abs(a[edge] - b[edge]) <= SAME
		);

	const settle = (list: Found[]): Found[] =>
		list.flatMap((region) => {
			region.children = settle(region.children);
			const twin = region.children.find(
				(child) => same(child.rect, region.rect) && (child.role === 'box' || region.role === 'box')
			);
			if (!twin) return [region];
			const others = region.children.filter((child) => child !== twin);
			if (twin.role === 'box') {
				region.children = region.children.flatMap((child) =>
					child === twin ? twin.children : [child]
				);
				return settle([region]);
			}
			twin.children = [...twin.children, ...others];
			return settle([twin]);
		});

	const reading = (list: Found[]) => {
		const left = list.toSorted((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
		const rows: Found[][] = [];
		while (left.length) {
			const first = left.shift()!;
			const row = [first];
			for (const other of [...left]) {
				const overlap =
					Math.min(first.rect.bottom, other.rect.bottom) - Math.max(first.rect.top, other.rect.top);
				if (overlap * 2 <= Math.min(first.rect.height, other.rect.height)) continue;
				row.push(other);
				left.splice(left.indexOf(other), 1);
			}
			rows.push(row.sort((a, b) => a.rect.left - b.rect.left || a.rect.top - b.rect.top));
		}
		return rows.flat();
	};

	const round = (value: number) => Math.round(value * 100) / 100;
	const plains = new Map<string, number>();
	const label = (list: Found[]) => {
		for (const region of list) {
			const text = labelOf(region.el, region.role);
			region.plain = text ? `${region.role} ${text}` : region.role;
			plains.set(region.plain, (plains.get(region.plain) ?? 0) + 1);
			region.children = reading(region.children);
			label(region.children);
		}
	};
	const names = new Map<string, number>();
	const out: Region[] = [];
	const write = (list: Found[], parent: string | null) => {
		list.forEach((region, order) => {
			const plain = region.plain!;
			const placed = plains.get(plain)! > 1 && parent ? `${plain} in ${parent}` : plain;
			const count = (names.get(placed) ?? 0) + 1;
			names.set(placed, count);
			const name = count > 1 ? `${placed} #${count}` : placed;
			const { left, top, width, height } = region.rect;
			out.push({
				name,
				role: region.role,
				box: { x: round(left), y: round(top), width: round(width), height: round(height) },
				parent,
				order
			});
			write(region.children, name);
		});
	};
	const top = reading(settle(roots));
	label(top);
	write(top, null);
	return out;
}

export const measure = (page: Page) => page.evaluate(read);
