<script lang="ts">
	import { Globe } from '@lucide/svelte';
	import { Button, Dialog } from '@orchardlabs/ui';
	import { ModalIntro } from '$lib/components/ui';
	import DnsSetup from './DnsSetup.svelte';
	import type { DnsCheck } from './network';

	let {
		open = $bindable(false),
		host,
		onCheckDns = undefined
	}: {
		open: boolean;
		host: string;
		onCheckDns?: (domain: string) => Promise<DnsCheck>;
	} = $props();

	const uid = $props.id();
</script>

<Dialog bind:open size="md" closable={false} dismissable labelledby="{uid}-title">
	<div class="body">
		<ModalIntro
			id="{uid}-title"
			icon={Globe}
			tone="info"
			solid
			title="Set up DNS"
			description={host}
		/>
		<DnsSetup {host} watch={open} {onCheckDns} />
	</div>
	{#snippet footer()}
		<Button variant="primary" onclick={() => (open = false)}>Done</Button>
	{/snippet}
</Dialog>

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-group);
	}
</style>
