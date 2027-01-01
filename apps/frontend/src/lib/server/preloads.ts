export interface PreloadAsset {
	type: 'font' | 'css' | 'js' | 'asset';
	path: string;
}

export function collectPreloads() {
	const modules = new Set<string>();
	return {
		preload({ type, path }: PreloadAsset): boolean {
			if (type === 'js') modules.add(path);
			return false;
		},
		tags(): string {
			return Array.from(
				modules,
				(path) => `<link rel="modulepreload" href="${encodeURI(path).replace(/&/g, '&amp;')}">`
			).join('');
		}
	};
}
