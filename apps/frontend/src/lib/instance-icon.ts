export const DEFAULT_ICON_COLOR = '#bf3747';

export const ICON_COLORS = [
	{ value: DEFAULT_ICON_COLOR, label: 'Orchard red' },
	{ value: '#d9570b', label: 'Orange' },
	{ value: '#b7830a', label: 'Amber' },
	{ value: '#2b8a3e', label: 'Green' },
	{ value: '#0c8599', label: 'Teal' },
	{ value: '#1c6fd6', label: 'Blue' },
	{ value: '#7048e8', label: 'Violet' },
	{ value: '#c2388b', label: 'Pink' },
	{ value: '#495057', label: 'Gray' }
].map((color) => ({ ...color, fill: color.value }));

export function versionedIconUrl(href: string, color: string): string {
	return `${href.split('?')[0]}?c=${color.replace('#', '')}`;
}

export function applyInstanceIcon(color: string): void {
	for (const link of document.querySelectorAll<HTMLLinkElement>('link[data-instance-icon]')) {
		const href = link.getAttribute('href') ?? '';
		const next = versionedIconUrl(href, color);
		if (next !== href) link.setAttribute('href', next);
	}
}
