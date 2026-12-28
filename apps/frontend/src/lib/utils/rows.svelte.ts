import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import { arrive, depart, motionLevel, reflow, springTiming } from '@orchardlabs/ui/motion';
import { ARRIVE, tempo } from '$lib/design/springs';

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
		depart: (node: HTMLElement) => (still() ? STILL : depart(node)),
		reflow: (list: HTMLElement) => {
			$effect(() => {
				if (filter()) return;
				return untrack(() => reflow()(list));
			});
		}
	};
}

export function growRows(list: HTMLElement) {
	let running: Animation | undefined;
	const natural = () => {
		const effect = running?.effect as KeyframeEffect | undefined;
		if (effect) effect.target = null;
		const height = list.offsetHeight;
		if (effect) effect.target = list;
		return height;
	};
	let last = list.offsetHeight;
	const sized = new ResizeObserver(() => {
		if (!running) last = list.offsetHeight;
	});
	const changed = new MutationObserver((records) => {
		if (!records.some(({ target }) => target === list || target.parentElement === list)) return;
		const from = running ? list.offsetHeight : last;
		const to = natural();
		if (to === last) return;
		last = to;
		running?.cancel();
		running = undefined;
		delete list.dataset.resizing;
		if (motionLevel() !== 'full') return;
		list.dataset.resizing = getComputedStyle(list).display.includes('grid') ? 'grid' : '';
		const closing = to < from;
		const mine = list.animate(
			{ height: [`${from}px`, `${to}px`] },
			{
				...springTiming(closing ? 'settle' : 'glide', { distance: Math.abs(to - from) }),
				delay: closing ? ARRIVE.lag * tempo() : 0,
				fill: 'backwards'
			}
		);
		running = mine;
		mine.onfinish = () => {
			running = undefined;
			delete list.dataset.resizing;
			last = list.offsetHeight;
		};
	});
	sized.observe(list);
	changed.observe(list, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ['data-leaving']
	});
	return () => {
		sized.disconnect();
		changed.disconnect();
		running?.cancel();
	};
}
