<script lang="ts" generics="T extends string">
	import Tabs from '@orchardlabs/ui/components/navigation/Tabs.svelte';
	import type { Icon } from './types';

	type Tab = { id: T; label: string; icon?: Icon; count?: number; href?: string };

	let {
		tabs,
		value = $bindable(),
		label = 'Sections',
		onchange = undefined
	}: {
		tabs: readonly Tab[];
		value: T;
		label?: string;
		onchange?: (value: T) => void;
	} = $props();
</script>

<Tabs {tabs} bind:value variant="pill" class="capsule" {label} {onchange} />
