import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import { arrive, depart, reflow } from '@orchardlabs/ui/motion';

const FILTER_QUIET = 200;
const STILL: TransitionConfig = { duration: 0 };

export function rowMotion(filter: () => string = () => '') {
	let last = -Infinity;
	let previous = untrack(filter);
	$effect.pre(() => {
		const next = filter();
		if (next === previous) return;
		previous = next;
		last = performance.now();
	});
	const still = () => !!untrack(filter) || performance.now() - last < FILTER_QUIET;
	return {
		still,
		arrive: (node: HTMLElement) => (still() ? STILL : arrive(node)),
		depart: (node: HTMLElement) => (still() ? STILL : depart(node)()),
		reflow: (list: HTMLElement) => {
			$effect(() => {
				if (filter()) return;
				return untrack(() => reflow()(list));
			});
		}
	};
}
