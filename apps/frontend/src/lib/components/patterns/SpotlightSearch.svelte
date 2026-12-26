<script lang="ts" module>
	import type { StatusMeta } from '@orchardlabs/ui';

	export type SpotlightItem = {
		id: string;
		label: string;
		sublabel?: string;
		kind: 'project' | 'deployment' | 'database' | 'job';
		icon?: string | null;
		status?: StatusMeta;
		href: string;
	};
</script>

<script lang="ts">
	import { Search } from 'lucide-svelte';
	import { Button, CommandPalette } from '@orchardlabs/ui';
	import { goto } from '$app/navigation';

	let {
		items,
		placeholder = 'Search apps',
		shortcut = '/',
		onSelect = undefined,
		width = '16rem'
	}: {
		items: SpotlightItem[];
		placeholder?: string;
		shortcut?: string;
		onSelect?: (item: SpotlightItem) => void;
		width?: string;
	} = $props();

	let open = $state(false);
	let slot = $state<HTMLElement>();

	function choose(item: SpotlightItem) {
		if (onSelect) onSelect(item);
		else goto(item.href);
	}
</script>

<span class="slot" style:--slot-w={width} bind:this={slot}>
	<Button icon={Search} {shortcut} aria-haspopup="dialog" onclick={() => (open = true)}>
		{placeholder}
	</Button>
</span>

<CommandPalette
	bind:open
	{items}
	{placeholder}
	{shortcut}
	label={placeholder}
	origin={() => slot}
	onSelect={choose}
/>

<style>
	.slot {
		display: inline-flex;
		width: min(var(--slot-w), 100%);
	}
	.slot > :global(.button) {
		width: 100%;
	}
	.slot :global(.label) {
		flex: 1;
		color: var(--text-muted);
		text-align: start;
	}
</style>
