import { writable, get } from 'svelte/store';
import { browser } from '$app/environment';
import {
	PINS_KEY,
	changePins,
	readPins,
	stalePinIds,
	withoutPins,
	type PinnedItem
} from '$lib/utils/pinned-items';

export type { PinnedItem };

const store = writable<PinnedItem[]>(browser ? readPins(localStorage) : []);

function change(update: (items: PinnedItem[]) => PinnedItem[]) {
	if (!browser) {
		store.update(update);
		return;
	}
	store.set(changePins(localStorage, update));
}

if (browser) {
	window.addEventListener('storage', (event) => {
		if (event.storageArea !== localStorage) return;
		if (event.key !== null && event.key !== PINS_KEY) return;
		store.set(readPins(localStorage));
	});
}

export const pinnedItems = {
	subscribe: store.subscribe,

	pin(item: PinnedItem) {
		change((items) => (items.some((i) => i.id === item.id) ? items : [...items, item]));
	},

	unpin(id: string) {
		change((items) => withoutPins(items, new Set([id])));
	},

	toggle(item: PinnedItem) {
		if (get(store).some((i) => i.id === item.id)) {
			this.unpin(item.id);
		} else {
			this.pin(item);
		}
	},

	pruneStale(orgSlug: string, deploymentIds: Iterable<string>, projectIds: Iterable<string>) {
		const stale = stalePinIds(get(store), orgSlug, deploymentIds, projectIds);
		if (stale.size === 0) return;
		change((items) => withoutPins(items, stale));
	},

	isPinned(id: string): boolean {
		return get(store).some((i) => i.id === id);
	}
};
