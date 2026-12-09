export interface PinnedItem {
	id: string;
	name: string;
	type: 'project' | 'deployment';
	href: string;
}

export function pruneStalePins(
	items: PinnedItem[],
	orgSlug: string,
	deploymentIds: Iterable<string>,
	projectIds: Iterable<string>
): PinnedItem[] {
	if (!orgSlug) return items;
	const deployments = new Set(deploymentIds);
	const projects = new Set(projectIds);
	const prefix = `/${orgSlug}/`;
	return items.filter((item) => {
		if (!item.href.startsWith(prefix)) return true;
		if (item.type === 'deployment') return deployments.has(item.id);
		if (item.type === 'project') return projects.has(item.id);
		return true;
	});
}

export interface PinStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
	removeItem(key: string): void;
}

export const PINS_KEY = 'pinned-sidebar-items';
export const PINS_VERSION_KEY = 'pinned-sidebar-version';
export const PINS_VERSION = 2;

export function readPins(storage: PinStorage): PinnedItem[] {
	try {
		if (storage.getItem(PINS_VERSION_KEY) !== String(PINS_VERSION)) {
			storage.removeItem(PINS_KEY);
			storage.setItem(PINS_VERSION_KEY, String(PINS_VERSION));
			return [];
		}
		const parsed = JSON.parse(storage.getItem(PINS_KEY) ?? '[]');
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

export function writePins(storage: PinStorage, items: PinnedItem[]) {
	try {
		storage.setItem(PINS_KEY, JSON.stringify(items));
		storage.setItem(PINS_VERSION_KEY, String(PINS_VERSION));
	} catch {
		return;
	}
}

export function changePins(
	storage: PinStorage,
	change: (items: PinnedItem[]) => PinnedItem[]
): PinnedItem[] {
	const current = readPins(storage);
	const updated = change(current);
	if (updated !== current) writePins(storage, updated);
	return updated;
}

export function stalePinIds(
	items: PinnedItem[],
	orgSlug: string,
	deploymentIds: Iterable<string>,
	projectIds: Iterable<string>
): Set<string> {
	const kept = new Set(pruneStalePins(items, orgSlug, deploymentIds, projectIds).map((i) => i.id));
	return new Set(items.filter((i) => !kept.has(i.id)).map((i) => i.id));
}

export function withoutPins(items: PinnedItem[], ids: Set<string>): PinnedItem[] {
	if (!items.some((i) => ids.has(i.id))) return items;
	return items.filter((i) => !ids.has(i.id));
}
