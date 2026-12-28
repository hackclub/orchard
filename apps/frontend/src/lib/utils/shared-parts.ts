import { shared } from '@orchardlabs/ui/motion';

export type SharedPart = 'icon' | 'name';

export function partKey(part: SharedPart, href: string) {
	const path = href.split(/[?#]/)[0].replace(/\/+$/, '');
	return `${part}:${path}`;
}

export const sharedPart = (part: SharedPart, href: string) => shared(partKey(part, href));

export function carries(href: string, parts: Partial<Record<SharedPart, string>>) {
	return (host: HTMLElement) => {
		const stops = (Object.entries(parts) as [SharedPart, string][]).flatMap(([part, selector]) => {
			const el = host.querySelector<HTMLElement>(selector);
			return el ? [sharedPart(part, href)(el)] : [];
		});
		return () => stops.forEach((stop) => stop());
	};
}
