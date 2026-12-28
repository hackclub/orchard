<script lang="ts">
	import type { Snippet } from 'svelte';
	import { presence } from '$lib/utils/transitions';

	let {
		still,
		row = false,
		children
	}: { still?: () => boolean; row?: boolean; children: Snippet } = $props();

	const enabled = () => !still?.();
</script>

<div
	class="reveal"
	data-settings-group={row || undefined}
	in:presence={{ enabled: enabled() }}
	out:presence={{ enabled: enabled() }}
>
	{@render children()}
</div>

<style>
	.reveal {
		display: flow-root;
		min-width: 0;
	}
</style>
