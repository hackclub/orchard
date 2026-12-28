import { shared } from '@orchardlabs/ui/motion';

export type SharedPart = 'icon' | 'name';

export function partKey(part: SharedPart, href: string) {
	const path = href.split(/[?#]/)[0].replace(/\/+$/, '');
	return `${part}:${path}`;
}

export const sharedPart = (part: SharedPart, href: string) => shared(partKey(part, href));

export function carriesTitle(href: string) {
	return (lead: HTMLElement) => {
		const title = lead.closest('[role="listitem"]')?.querySelector<HTMLElement>('.title');
		return title ? sharedPart('name', href)(title) : undefined;
	};
}

export function carries(href: string, parts: Partial<Record<SharedPart, string>>) {
	return (host: HTMLElement) => {
		const stops = (Object.entries(parts) as [SharedPart, string][]).flatMap(([part, selector]) => {
			const el = host.querySelector<HTMLElement>(selector);
			return el ? [sharedPart(part, href)(el)] : [];
		});
		return () => stops.forEach((stop) => stop());
	};
}

const HEADER_WAIT = 240;

export function whenReady(
	ready: () => boolean,
	watch: (check: () => void) => () => void,
	limit = HEADER_WAIT
) {
	if (ready()) return Promise.resolve(true);
	return new Promise<boolean>((resolve) => {
		const ends: (() => void)[] = [];
		const finish = (found: boolean) => {
			for (const end of ends) end();
			resolve(found);
		};
		const timer = setTimeout(() => finish(false), limit);
		ends.push(() => clearTimeout(timer));
		ends.push(
			watch(() => {
				if (ready()) finish(true);
			})
		);
	});
}

export function afterHeader(complete: Promise<unknown>, path: string) {
	const shown = (part: SharedPart) =>
		!!document.querySelector(`[data-shared="${CSS.escape(partKey(part, path))}"]`);
	if (!shown('icon') && !shown('name')) return complete;
	return complete.then(() =>
		whenReady(
			() => shown('name'),
			(check) => {
				const observer = new MutationObserver(check);
				observer.observe(document.body, {
					subtree: true,
					childList: true,
					attributes: true,
					attributeFilter: ['data-shared']
				});
				return () => observer.disconnect();
			}
		)
	);
}
