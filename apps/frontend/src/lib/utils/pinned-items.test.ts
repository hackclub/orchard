import test from 'node:test';
import assert from 'node:assert/strict';
import {
	PINS_VERSION,
	PINS_VERSION_KEY,
	changePins,
	pruneStalePins,
	readPins,
	stalePinIds,
	withoutPins,
	type PinStorage,
	type PinnedItem
} from './pinned-items';

const pin = (item: Partial<PinnedItem> & Pick<PinnedItem, 'id' | 'type'>): PinnedItem => ({
	name: item.id,
	href: `/orchard-demo/deployments/${item.id}`,
	...item
});

const ids = (items: PinnedItem[]) => items.map((i) => i.id);

test('pins for deployments that still exist are kept', () => {
	const items = [pin({ id: 'dep-1', type: 'deployment' })];
	assert.deepEqual(ids(pruneStalePins(items, 'orchard-demo', ['dep-1'], [])), ['dep-1']);
});

test('a pin for a deleted deployment is dropped', () => {
	const items = [
		pin({ id: 'dep-1', type: 'deployment' }),
		pin({ id: 'dep-2', type: 'deployment' })
	];
	assert.deepEqual(ids(pruneStalePins(items, 'orchard-demo', ['dep-1'], [])), ['dep-1']);
});

test('a pin for a deleted project is dropped', () => {
	const items = [
		pin({ id: 'proj-1', type: 'project', href: '/orchard-demo/projects/one' }),
		pin({ id: 'proj-2', type: 'project', href: '/orchard-demo/projects/two' })
	];
	assert.deepEqual(ids(pruneStalePins(items, 'orchard-demo', [], ['proj-1'])), ['proj-1']);
});

test('pins belonging to another organization are left alone', () => {
	const items = [
		pin({ id: 'dep-1', type: 'deployment', href: '/other-org/deployments/dep-1' }),
		pin({ id: 'proj-1', type: 'project', href: '/other-org/projects/one' })
	];
	assert.deepEqual(ids(pruneStalePins(items, 'orchard-demo', [], [])), ['dep-1', 'proj-1']);
});

test('a pin with a type the sidebar does not know is left alone', () => {
	const items = [
		pin({ id: 'odd-1', type: 'widget' as PinnedItem['type'], href: '/orchard-demo/widgets/odd-1' })
	];
	assert.deepEqual(ids(pruneStalePins(items, 'orchard-demo', [], [])), ['odd-1']);
});

test('without an organization slug nothing is pruned', () => {
	const items = [pin({ id: 'dep-1', type: 'deployment' })];
	assert.deepEqual(ids(pruneStalePins(items, '', [], [])), ['dep-1']);
});

function memoryStorage(): PinStorage {
	const data = new Map<string, string>([[PINS_VERSION_KEY, String(PINS_VERSION)]]);
	return {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => {
			data.set(key, value);
		},
		removeItem: (key) => {
			data.delete(key);
		}
	};
}

test('pruning in one tab keeps a pin another tab added since', () => {
	const storage = memoryStorage();
	changePins(storage, (items) => [...items, pin({ id: 'dep-1', type: 'deployment' })]);
	const olderTab = readPins(storage);
	changePins(storage, (items) => [...items, pin({ id: 'dep-2', type: 'deployment' })]);

	const stale = stalePinIds(olderTab, 'orchard-demo', [], []);
	const after = changePins(storage, (items) => withoutPins(items, stale));

	assert.deepEqual(ids(after), ['dep-2']);
	assert.deepEqual(ids(readPins(storage)), ['dep-2']);
});

test('pinning in one tab keeps pins another tab added', () => {
	const storage = memoryStorage();
	changePins(storage, (items) => [...items, pin({ id: 'dep-1', type: 'deployment' })]);
	changePins(storage, (items) => [...items, pin({ id: 'dep-2', type: 'deployment' })]);
	assert.deepEqual(ids(readPins(storage)), ['dep-1', 'dep-2']);
});

test('nothing is written when no pin is stale', () => {
	const storage = memoryStorage();
	changePins(storage, () => [pin({ id: 'dep-1', type: 'deployment' })]);
	let writes = 0;
	const counting: PinStorage = {
		...storage,
		setItem: (key, value) => {
			writes += 1;
			storage.setItem(key, value);
		}
	};
	changePins(counting, (items) => withoutPins(items, new Set()));
	assert.equal(writes, 0);
});

test('pins saved by an older version are cleared once', () => {
	const storage = memoryStorage();
	storage.setItem(PINS_VERSION_KEY, '1');
	storage.setItem('pinned-sidebar-items', JSON.stringify([pin({ id: 'x', type: 'deployment' })]));
	assert.deepEqual(readPins(storage), []);
	assert.equal(storage.getItem(PINS_VERSION_KEY), String(PINS_VERSION));
});
