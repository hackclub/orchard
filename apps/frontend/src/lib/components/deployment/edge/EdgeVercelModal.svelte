<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { Alert, Button, Dialog, DnsRecord } from '@orchardlabs/ui';
	import { EdgeProviderMark, ModalIntro, Stack } from '$lib/components/ui';
	import type { EdgeDomain } from './edge-api';
	import { vercelNeedsDns } from './edge-health';

	let { open = $bindable(false), domain }: { open: boolean; domain: EdgeDomain | null } = $props();

	const uid = $props.id();

	const records = $derived(domain?.vercel?.records ?? []);
	const dns = $derived(!!domain && vercelNeedsDns(domain) && records.length > 0);
	const title = $derived(
		!domain || domain.provider !== 'vercel'
			? 'Vercel'
			: domain.applyError
				? "Couldn't set up Vercel"
				: domain.appliedProvider !== 'vercel'
					? 'Setting up Vercel'
					: dns
						? 'Add these records'
						: 'Live on Vercel'
	);
</script>

{#snippet mark()}<EdgeProviderMark provider="vercel" size={20} />{/snippet}

<Dialog bind:open size={dns ? 'lg' : 'sm'} closable={false} dismissable labelledby="{uid}-title">
	<Stack gap="lg">
		<ModalIntro
			id="{uid}-title"
			{mark}
			tone="neutral"
			{title}
			description={dns && domain?.vercel?.where === 'hackclub-dns'
				? 'Add them in hackclub/dns.'
				: domain?.host}
		/>
		{#if domain?.applyError}
			<Reveal>
				<Alert tone="error">{domain.applyError}</Alert>
			</Reveal>
		{:else if dns}
			<DnsRecord {records} label="Records for {domain?.host}" />
		{/if}
	</Stack>
	{#snippet footer()}
		<Button variant="primary" onclick={() => (open = false)}>Done</Button>
	{/snippet}
</Dialog>
