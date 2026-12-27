<script lang="ts">
	import EdgeRecordModal from './EdgeRecordModal.svelte';
	import EdgeSwitchModal from './EdgeSwitchModal.svelte';
	import EdgeVercelModal from './EdgeVercelModal.svelte';
	import type { EdgeNetwork } from './edge-network.svelte';

	let { edge }: { edge: EdgeNetwork } = $props();

	const switching = $derived(edge.domain(edge.switchId));
</script>

{#if edge.data}
	<EdgeRecordModal bind:open={edge.recordOpen} domain={edge.domain(edge.recordId)} />
	<EdgeSwitchModal
		bind:open={edge.switchOpen}
		domain={switching}
		to={edge.switchTo}
		saving={!!switching && edge.busyId === switching.ingressId}
		onStart={() => edge.startSwitch()}
		onCancel={() => edge.cancelSwitch()}
		onSkip={() => edge.skipCheck()}
	/>
	<EdgeVercelModal bind:open={edge.vercelOpen} domain={edge.domain(edge.vercelId)} />
{/if}
