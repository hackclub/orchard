<script lang="ts">
	import { Button, Dialog, DnsRecord } from '@orchardlabs/ui';
	import { EdgeProviderMark, ModalIntro, Stack } from '$lib/components/ui';
	import type { EdgeDomain } from './edge-api';

	let {
		open = $bindable(false),
		domain
	}: {
		open: boolean;
		domain: EdgeDomain | null;
	} = $props();

	const uid = $props.id();

	const hint = $derived(domain?.records.toCloudflare ?? null);
	const where = $derived(
		hint?.where === 'hackclub-dns'
			? 'Add it in hackclub/dns.'
			: hint?.where === 'instance-admin'
				? 'Ask your instance admin to add it.'
				: undefined
	);
</script>

{#snippet mark()}<EdgeProviderMark provider="cloudflare" size={22} />{/snippet}

<Dialog
	bind:open
	size={typeof hint?.proxied === 'boolean' ? 'xl' : 'lg'}
	closable={false}
	dismissable
	labelledby="{uid}-title"
>
	<Stack gap="lg">
		<ModalIntro
			id="{uid}-title"
			{mark}
			tone="neutral"
			title="Add this record"
			description={where}
		/>
		{#if hint}
			<DnsRecord
				records={[{ type: hint.type, name: hint.name, value: hint.value, proxied: hint.proxied }]}
				label="Record for {hint.name}"
			/>
		{/if}
	</Stack>
	{#snippet footer()}
		<Button variant="primary" onclick={() => (open = false)}>Done</Button>
	{/snippet}
</Dialog>
