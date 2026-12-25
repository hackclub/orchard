<script lang="ts">
	import type { Snippet } from 'svelte';
	import Tabs from '@orchardlabs/ui/components/navigation/Tabs.svelte';
	import type { TabItem } from '@orchardlabs/ui/contracts';

	type TabDef = { id: string; label: string; icon?: unknown };

	let {
		tabs,
		value = $bindable(''),
		tab = undefined
	}: {
		tabs: TabDef[];
		value?: string;
		tab?: Snippet<[TabDef, boolean]>;
	} = $props();
</script>

<Tabs
	tabs={tabs as TabItem[]}
	bind:value={() => value || tabs[0]?.id || '', (next) => (value = next)}
	variant="toolbar"
	{tab}
/>
