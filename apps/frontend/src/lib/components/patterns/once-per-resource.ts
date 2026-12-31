export const oncePerResource = <T extends { href: string }>(apps: T[]): T[] => {
	const seen = new Set<string>();
	return apps.filter((app) => !seen.has(app.href) && seen.add(app.href));
};
