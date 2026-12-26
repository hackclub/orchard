<script lang="ts">
	import type { Component } from 'svelte';
	import Tabs from '@orchardlabs/ui/components/navigation/Tabs.svelte';

	type TabDef = { id: string; label: string; badge?: string | number; icon?: Component };

	let {
		tabs,
		value = $bindable(''),
		variant = 'underline',
		label = 'Sections',
		icons = false
	}: {
		tabs: TabDef[];
		value?: string;
		variant?: 'underline' | 'toolbar';
		label?: string;
		icons?: boolean;
	} = $props();
</script>

<Tabs {tabs} bind:value variant={variant === 'toolbar' ? 'card' : 'accent'} {label} {icons} />
