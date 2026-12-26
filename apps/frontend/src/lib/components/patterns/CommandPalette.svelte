<script lang="ts" module>
	import type { PaletteAction, PaletteItem } from './command-palette';
	export type { PaletteAction, PaletteItem };

	const loaded = new Set<string>();
</script>

<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { ArrowLeftRight, Box, Calculator, Database, FolderKanban, Timer } from 'lucide-svelte';
	import { CommandPalette, type CommandGroup } from '@orchardlabs/ui';
	import { goto } from '$app/navigation';
	import { toasts } from '$lib/stores';
	import { calculate } from './palette/calc';
	import { convert } from './palette/units';
	import { copyText } from './palette/copy';
	import { pressed } from './palette/pressed';

	let {
		open = $bindable(false),
		origin = undefined,
		items,
		actions = [],
		onSelect = undefined,
		placeholder = 'Search apps and actions'
	}: {
		open?: boolean;
		origin?: () => Element | null | undefined;
		items: PaletteItem[];
		actions?: PaletteAction[];
		onSelect?: (item: PaletteItem) => void;
		placeholder?: string;
	} = $props();

	const RECENT_KEY = 'orchard-palette-recent';
	const RECENT_COUNT = 3;
	const SEARCH_LIMIT = 6;
	const ANSWER = 'answer';
	const KIND_ICON = {
		project: FolderKanban,
		deployment: Box,
		database: Database,
		job: Timer
	};

	let query = $state('');
	let recent = $state<string[]>([]);
	let visit = false;
	const broken = new SvelteSet<string>();

	const typed = $derived(query.trim());
	const scoped = $derived(/^[>#]/.test(typed));
	const shown = $derived(
		typed
			? items.map((item) => (item.icon && broken.has(item.icon) ? { ...item, icon: null } : item))
			: []
	);

	const answer = $derived.by(() => {
		if (!typed || scoped) return null;
		const sum = calculate(typed);
		if (sum)
			return {
				title: 'Calculator',
				label: `${typed} = ${sum.formatted}`,
				icon: Calculator,
				copy: sum.copy
			};
		const unit = convert(typed);
		if (unit)
			return {
				title: unit.dimension,
				label: `${typed} = ${unit.to.text}`,
				icon: ArrowLeftRight,
				copy: unit.copy
			};
		return null;
	});

	const recentItems = $derived.by(() => {
		const byId = new Map(items.map((item) => [item.id, item]));
		const picked = recent.map((id) => byId.get(id)).filter((item) => item !== undefined);
		const rest = items.filter((item) => item.kind !== 'project' && !picked.includes(item));
		return [...picked, ...rest].slice(0, RECENT_COUNT);
	});

	const groups = $derived.by<CommandGroup[]>(() => {
		if (answer) {
			const { title, label, icon } = answer;
			return [{ label: title, items: [{ id: ANSWER, label, icon, hint: 'Copy the result' }] }];
		}
		if (typed || recentItems.length === 0) return [];
		return [
			{
				label: 'Recent',
				items: recentItems.map((item) => ({
					id: item.id,
					label: item.label,
					hint: item.sublabel ?? item.project,
					icon: KIND_ICON[item.kind]
				}))
			}
		];
	});

	function choose(item: PaletteItem) {
		recent = [item.id, ...recent.filter((id) => id !== item.id)].slice(0, 8);
		try {
			localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
		} catch {
			recent = [...recent];
		}
		if (visit && item.url) window.open(item.url, '_blank', 'noopener');
		else if (onSelect) onSelect(item);
		else goto(item.href);
	}

	async function copyAnswer(text: string) {
		const ok = await copyText(text);
		toasts.add(
			ok
				? { title: `Copied ${text}`, color: 'success' }
				: { title: 'Could not copy the result', color: 'error' }
		);
	}

	function run(id: string) {
		if (id === ANSWER) {
			if (answer) copyAnswer(answer.copy);
			return;
		}
		const item = items.find((candidate) => candidate.id === id);
		if (item) choose(item);
	}

	function onkeydown(e: KeyboardEvent) {
		const mod = e.metaKey || e.ctrlKey;
		if (e.code === 'KeyK' && mod && !e.altKey && !e.shiftKey && !e.repeat) {
			e.preventDefault();
			e.stopImmediatePropagation();
			open = !open;
			return;
		}
		if (!open) return;
		visit = mod && e.key === 'Enter';
		if (answer && mod && e.code === 'KeyC' && e.target instanceof HTMLInputElement) {
			if (e.target.selectionStart !== e.target.selectionEnd) return;
			e.preventDefault();
			copyAnswer(answer.copy);
			return;
		}
		if (!mod && !e.altKey) return;
		const hit = actions.find((action) => action.shortcut && pressed(action.shortcut, e));
		if (!hit) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		open = false;
		hit.run();
	}

	$effect(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
			if (Array.isArray(saved)) recent = saved.filter((id) => typeof id === 'string');
		} catch {
			recent = [];
		}
	});

	$effect(() => {
		if (!open) return;
		for (const { icon } of items) {
			if (!icon || loaded.has(icon)) continue;
			loaded.add(icon);
			const image = new Image();
			image.onerror = () => {
				loaded.delete(icon);
				broken.add(icon);
			};
			image.src = icon;
		}
	});
</script>

<svelte:window
	onkeydowncapture={onkeydown}
	onclickcapture={(e) => (visit = e.metaKey || e.ctrlKey)}
/>

<CommandPalette
	bind:open
	bind:query
	items={shown}
	{actions}
	{groups}
	{origin}
	{placeholder}
	shortcut={null}
	limit={typed && !scoped ? SEARCH_LIMIT : Infinity}
	onSelect={choose}
	oncommand={run}
/>
